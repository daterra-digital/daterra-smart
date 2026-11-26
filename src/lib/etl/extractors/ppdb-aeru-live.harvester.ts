import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { ParametrosFisicoQuimicos } from '../../models/enriquecimento-cientifico.schema.ts';
import { fetchComResiliencia } from '../http-client.service.ts';
import { gerarCandidatosEn, normalizeLookupKey } from '../substance-pt-en-matcher.service.ts';
import { PubChemPpdbConnector } from './pubchem-ppdb.connector.ts';

export interface PpdbAeruOptions {
  readonly baseUrl?: string;
  readonly enableLiveFetch?: boolean;
  readonly pubchemCachePath?: string;
  readonly casToNameMap?: Readonly<Record<string, string>>;
}

export interface PpdbAeruParsedFields {
  readonly cas_number: string;
  readonly pka?: number;
  readonly log_kow?: number;
  readonly solubilidade_mg_l?: number;
  readonly dt50_solo_dias?: number;
  readonly koc?: number;
  readonly hidrolise_alcalina_alerta?: boolean;
  readonly resistencia_chuva_horas?: number;
  readonly adi?: number;
  readonly arfd?: number;
  readonly aoel?: number;
  readonly apis_ld50?: number;
}

const PPDB_ATOZ_URL = 'https://sitem.herts.ac.uk/aeru/ppdb/en/atoz.htm';
const PPDB_REPORT_PREFIX = 'https://sitem.herts.ac.uk/aeru/ppdb/en/Reports/';
const REPORTS_CACHE_PATH = resolve(process.cwd(), 'resources/ppp-sources/ppdb/reports-cache.json');

export function parsePpdbAtoZIndex(html: string): Map<string, string> {
  const index = new Map<string, string>();
  const linkRx = /href=["'](?:Reports\/)?(\d+\.htm)["'][^>]*>([^<]+)</gi;
  for (let m = linkRx.exec(html); m !== null; m = linkRx.exec(html)) {
    const file = m[1].trim();
    const name = m[2].replace(/\s+/g, ' ').trim().toLowerCase();
    if (name) index.set(name, `${PPDB_REPORT_PREFIX}${file}`);
  }
  return index;
}

function normalizePpdbHtml(html: string): string {
  const subs: Record<string, string> = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
  return html
    .replace(/<\/?(?:sub|sup|i|b|strong)[^>]*>/gi, '')
    .replace(/[₀-₉]/g, (c) => subs[c] ?? c);
}

function extractPpdbNumber(cleanHtml: string, labelRx: RegExp): number | undefined {
  const m = labelRx.exec(cleanHtml);
  if (!m) return undefined;
  const slice = cleanHtml.slice(m.index + m[0].length, m.index + m[0].length + 650);
  const tdMatch = /<td[^>]*class=["']data\d+["'][^>]*>\s*([^<]{1,60})/i.exec(slice);
  if (tdMatch) {
    const rawCell = tdMatch[1].replace(/^[<>]=?\s*/, '').trim();
    const n = /-?\d+(?:[.,]\d+)?/.exec(rawCell);
    if (n) {
      const val = Number(n[0].replace(',', '.'));
      if (Number.isFinite(val)) return val;
    }
    return undefined;
  }
  const inlineMatch = /^[^<]{0,40}?(-?\d+(?:[.,]\d+)?)/.exec(slice);
  if (!inlineMatch) return undefined;
  const val = Number(inlineMatch[1].replace(',', '.'));
  return Number.isFinite(val) ? val : undefined;
}

export function parsePpdbAeruHtml(html: string, casNumber: string): PpdbAeruParsedFields {
  const clean = normalizePpdbHtml(html);
  const hidrolise = /aqueous hydrolysis[^<]*unstable|alkaline hydrolysis[^<]*unstable|hidr[oó]lise alcalina[^<]*sens[ií]vel/i.test(clean);
  return {
    cas_number: casNumber,
    pka: extractPpdbNumber(clean, /Dissociation constant(?:\s*\(?pKa\)?)?|\bpKa\b/i),
    log_kow: extractPpdbNumber(clean, /\bLog\s*P\b/i),
    solubilidade_mg_l: extractPpdbNumber(clean, /Solubility\s*-?\s*In\s+water|Solubility\s+in\s+water/i),
    dt50_solo_dias: extractPpdbNumber(clean, /DT50\s*\(typical\)|Soil\s+degradation[^<]*DT50|\bDT50\b/i),
    koc: extractPpdbNumber(clean, /\bKfoc\b|\bKoc\b/i),
    hidrolise_alcalina_alerta: hidrolise || undefined,
    resistencia_chuva_horas: extractPpdbNumber(clean, /(?:Wash-off|Chuva|Lavagem)/i),
    adi: extractPpdbNumber(clean, /\bADI\s*-?\s*Acceptable Daily Intake/i),
    arfd: extractPpdbNumber(clean, /\bARfD\s*-?\s*Acute Reference Dose/i),
    aoel: extractPpdbNumber(clean, /\bAOEL\s*-?\s*Acceptable Operator Exposure/i),
    apis_ld50: extractPpdbNumber(clean, /Contact acute LD50/i),
  };
}

function loadReportsCache(): Record<string, PpdbAeruParsedFields> {
  if (!existsSync(REPORTS_CACHE_PATH)) return {};
  try { return JSON.parse(readFileSync(REPORTS_CACHE_PATH, 'utf8')) as Record<string, PpdbAeruParsedFields>; } catch { return {}; }
}

/** Harvester combinado PubChem PUG-REST + PPDB/AERU (`atoz.htm` -> `Reports/{id}.htm`). */
export class PpdbAeruLiveHarvester {
  private readonly enableLiveFetch: boolean;
  private readonly pubchem: PubChemPpdbConnector;
  private readonly casToNameMap: Readonly<Record<string, string>>;
  public readonly ecoFallbackPorCas = new Map<string, PpdbAeruParsedFields>();

  constructor(options: PpdbAeruOptions = {}) {
    this.enableLiveFetch = options.enableLiveFetch ?? true;
    this.casToNameMap = options.casToNameMap ?? {};
    this.pubchem = new PubChemPpdbConnector({ cacheFilePath: options.pubchemCachePath, enableLiveFetch: this.enableLiveFetch });
  }

  private async fetchAtoZMap(): Promise<Map<string, string>> {
    if (!this.enableLiveFetch) return new Map();
    try {
      const resp = await fetchComResiliencia(PPDB_ATOZ_URL, { headers: { Accept: 'text/html', 'User-Agent': 'DATERRA-Smart-ETL/1.0' } }, { maxRetries: 1, baseDelayMs: 250 });
      return parsePpdbAtoZIndex(await resp.text());
    } catch { return new Map(); }
  }

  public async enriquecerParametros(
    baseParams: readonly ParametrosFisicoQuimicos[],
  ): Promise<{ readonly fonte_estado: 'REAL_EXTRAIDO' | 'INDISPONIVEL_SEM_FALLBACK_FICTICIO'; readonly parametros: ParametrosFisicoQuimicos[] }> {
    const [pubchemMap, atozMap] = await Promise.all([
      this.pubchem.consultarPorCasList(baseParams.map((p) => p.cas_number)),
      this.fetchAtoZMap(),
    ]);
    const cache = loadReportsCache();
    let cacheDirty = false;
    let anyReal = false;
    const enriquecidos: ParametrosFisicoQuimicos[] = [];

    const normAtoz = new Map<string, string>();
    for (const [k, url] of atozMap.entries()) normAtoz.set(normalizeLookupKey(k), url);

    const resolveReportUrl = (rawName: string): string | undefined => {
      if (!rawName) return undefined;
      for (const cand of gerarCandidatosEn(rawName)) {
        const hit = atozMap.get(cand) ?? normAtoz.get(normalizeLookupKey(cand));
        if (hit) return hit;
      }
      return undefined;
    };

    const pendingFetches: Array<{ cas: string; url: string }> = [];
    for (const item of baseParams) {
      if (cache[item.cas_number] || !this.enableLiveFetch) continue;
      const url = resolveReportUrl(this.casToNameMap[item.cas_number] ?? '');
      if (url) pendingFetches.push({ cas: item.cas_number, url });
    }
    for (let i = 0; i < pendingFetches.length; i += 6) {
      await Promise.all(pendingFetches.slice(i, i + 6).map(async ({ cas, url }) => {
        try {
          const resp = await fetchComResiliencia(url, { headers: { Accept: 'text/html', 'User-Agent': 'DATERRA-Smart-ETL/1.0' } }, { maxRetries: 1, baseDelayMs: 150 });
          cache[cas] = parsePpdbAeruHtml(await resp.text(), cas);
          cacheDirty = true;
        } catch { /* keep without report */ }
      }));
    }

    for (const item of baseParams) {
      const aeru: PpdbAeruParsedFields = cache[item.cas_number] ?? { cas_number: item.cas_number };
      if (aeru.pka !== undefined || aeru.solubilidade_mg_l !== undefined || aeru.dt50_solo_dias !== undefined || aeru.koc !== undefined) anyReal = true;
      if (aeru.adi !== undefined || aeru.arfd !== undefined || aeru.aoel !== undefined || aeru.apis_ld50 !== undefined) {
        this.ecoFallbackPorCas.set(item.cas_number, aeru);
      }
      const pc = pubchemMap.get(item.cas_number);
      if (pc?.fonte === 'PUBCHEM_LIVE' || pc?.fonte === 'CACHE_LOCAL') anyReal = true;
      enriquecidos.push({
        ...item,
        pka: item.pka ?? aeru.pka,
        log_kow: item.log_kow ?? pc?.log_kow ?? aeru.log_kow,
        solubilidade_mg_l: item.solubilidade_mg_l || aeru.solubilidade_mg_l || 0,
        dt50_solo_dias: item.dt50_solo_dias || aeru.dt50_solo_dias || 0,
        koc: item.koc ?? aeru.koc,
        hidrolise_alcalina_alerta: item.hidrolise_alcalina_alerta ?? aeru.hidrolise_alcalina_alerta,
        resistencia_chuva_horas: item.resistencia_chuva_horas ?? aeru.resistencia_chuva_horas,
      });
    }

    if (cacheDirty) {
      try { mkdirSync(dirname(REPORTS_CACHE_PATH), { recursive: true }); writeFileSync(REPORTS_CACHE_PATH, `${JSON.stringify(cache, null, 2)}\n`, 'utf8'); } catch { /* noop */ }
    }
    return { fonte_estado: anyReal ? 'REAL_EXTRAIDO' : 'INDISPONIVEL_SEM_FALLBACK_FICTICIO', parametros: enriquecidos };
  }
}
