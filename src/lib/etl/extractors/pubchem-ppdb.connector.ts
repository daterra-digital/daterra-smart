import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fetchComResiliencia } from '../http-client.service.ts';

export interface PubChemPpdbProperty {
  readonly query_key: string;
  readonly cas_number: string | null;
  readonly molecular_formula?: string | null;
  readonly molecular_weight: number | null;
  readonly log_kow: number | null;
  readonly iupac_name?: string | null;
  readonly fonte: 'PUBCHEM_LIVE' | 'CACHE_LOCAL' | 'FALLBACK';
  readonly consultado_em: string;
}

export interface PubChemConnectorOptions {
  readonly cacheFilePath?: string;
  readonly rateLimitMs?: number;
  readonly enableLiveFetch?: boolean;
}

const DEFAULT_CACHE_PATH = resolve(process.cwd(), 'resources/ppp-sources/ppdb/pubchem-cache.json');
const CAS_RX = /\b\d{2,7}-\d{2}-\d\b/;

const PT_TO_EN_SA: Record<string, string> = {
  enxofre: 'sulfur', ditianao: 'dithianon', 'ditianão': 'dithianon', folpete: 'folpet', tebuconazol: 'tebuconazole',
  'oxicloreto de cobre': 'copper oxychloride', 'hidroxido de cobre': 'copper hydroxide', 'hidróxido de cobre': 'copper hydroxide',
  'sulfato de cobre': 'copper sulfate', azoxistrobina: 'azoxystrobin', mancozebe: 'mancozeb', captana: 'captan',
  deltametrina: 'deltamethrin', glifosato: 'glyphosate', acetamiprida: 'acetamiprid', acetamipride: 'acetamiprid',
  ciprodinil: 'cyprodinil', fludioxonil: 'fludioxonil', pirimetanil: 'pyrimethanil', boscalide: 'boscalid',
  abamectina: 'abamectin', cimoxanil: 'cymoxanil', dimetomorfe: 'dimethomorph', fluopiram: 'fluopyram',
  trifloxistrobina: 'trifloxystrobin', difenoconazol: 'difenoconazole', penconazol: 'penconazole', spinosade: 'spinosad',
  clorantraniliprol: 'chlorantraniliprole', esfenvalerato: 'esfenvalerate', fluaziname: 'fluazinam', ametoctradina: 'ametoctradin',
  hexitiazox: 'hexythiazox', aclonifena: 'aclonifen', 'pirimifos-metilo': 'pirimiphos-methyl', 'ácidos gordos': 'fatty acids',
  'ácidos gordos (na forma de sais de potássio)': 'potassium salts of fatty acids', 'butóxido de piperonilo': 'piperonyl butoxide',
  'fosfonatos de potássio': 'potassium phosphonates', metiram: 'metiram', zoxamida: 'zoxamide', fenhexamida: 'fenhexamid',
  iprodiona: 'iprodione', lambdacialotrina: 'lambda-cyhalothrin', 'lambda-cialotrina': 'lambda-cyhalothrin',
  pendimetalina: 'pendimethalin', terbutilazina: 'terbuthylazine', metribuzina: 'metribuzin', bentazona: 'bentazone',
  prossulfocarbe: 'prosulfocarb', piraclostrobina: 'pyraclostrobin', bupirimato: 'bupirimate', miclobutanil: 'myclobutanil',
  ciproconazol: 'cyproconazole', epoxiconazol: 'epoxiconazole', protioconazol: 'prothioconazole', metconazol: 'metconazole',
  flutriafol: 'flutriafol', tetraconazol: 'tetraconazole', azadiractina: 'azadirachtin', piretrinas: 'pyrethrins', 'óleo parafínico': 'paraffin oil',
};

export function normalizeSubstanceNameForPubChem(rawName: string): string {
  const clean = rawName.trim().toLowerCase();
  if (PT_TO_EN_SA[clean]) return PT_TO_EN_SA[clean];
  return clean.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ão$/i, 'on');
}

function loadCache(path: string): Record<string, PubChemPpdbProperty> {
  if (!existsSync(path)) return {};
  try {
    const raw = readFileSync(path, 'utf8').replace(/^\uFEFF/, '').trim();
    return raw ? (JSON.parse(raw) as Record<string, PubChemPpdbProperty>) : {};
  } catch { return {}; }
}

function saveCache(path: string, cache: Record<string, PubChemPpdbProperty>): void {
  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(cache, null, 2)}\n`, { encoding: 'utf8' });
  } catch { /* read-only */ }
}

const sleep = (ms: number): Promise<void> => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

/**
 * Conector PubChem PUG-REST / PPDB indexado por Nº CAS ou nome normalizado da substância ativa.
 */
export class PubChemPpdbConnector {
  private readonly cachePath: string;
  private readonly rateLimitMs: number;
  private readonly enableLiveFetch: boolean;

  constructor(options: PubChemConnectorOptions = {}) {
    this.cachePath = options.cacheFilePath ?? DEFAULT_CACHE_PATH;
    this.rateLimitMs = options.rateLimitMs ?? 250;
    this.enableLiveFetch = options.enableLiveFetch ?? true;
  }

  public async consultarPorChaves(keys: readonly string[]): Promise<Map<string, PubChemPpdbProperty>> {
    const cache = loadCache(this.cachePath);
    const result = new Map<string, PubChemPpdbProperty>();
    const unique = Array.from(new Set(keys.map((k) => k.trim()).filter(Boolean)));
    let dirty = false;

    for (let i = 0; i < unique.length; i += 1) {
      const key = unique[i];
      if (cache[key]) {
        result.set(key, { ...cache[key], fonte: 'CACHE_LOCAL' });
        continue;
      }
      if (!this.enableLiveFetch) {
        result.set(key, { query_key: key, cas_number: CAS_RX.test(key) ? key : null, molecular_weight: null, log_kow: null, fonte: 'FALLBACK', consultado_em: new Date().toISOString() });
        continue;
      }
      if (i > 0) await sleep(this.rateLimitMs);
      const fetched = await this.fetchSingle(key);
      result.set(key, fetched);
      if (fetched.fonte === 'PUBCHEM_LIVE') {
        cache[key] = fetched;
        dirty = true;
      }
    }

    if (dirty) saveCache(this.cachePath, cache);
    return result;
  }

  public async consultarPorCasList(casNumbers: readonly string[]): Promise<Map<string, PubChemPpdbProperty>> {
    return this.consultarPorChaves(casNumbers);
  }

  private async fetchSingle(rawKey: string): Promise<PubChemPpdbProperty> {
    const query = CAS_RX.test(rawKey) ? rawKey : normalizeSubstanceNameForPubChem(rawKey);
    const propUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(query)}/property/MolecularFormula,MolecularWeight,XLogP,IUPACName/JSON`;
    const synUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(query)}/synonyms/JSON`;
    try {
      const [propResp, synResp] = await Promise.all([
        fetchComResiliencia(propUrl, { headers: { Accept: 'application/json' } }, { maxRetries: 1, baseDelayMs: 250 }),
        fetchComResiliencia(synUrl, { headers: { Accept: 'application/json' } }, { maxRetries: 1, baseDelayMs: 250 }).catch(() => null),
      ]);
      const json = (await propResp.json()) as { PropertyTable?: { Properties?: Array<{ MolecularFormula?: unknown; MolecularWeight?: unknown; XLogP?: unknown; IUPACName?: unknown }> } };
      const prop = json?.PropertyTable?.Properties?.[0];
      const mw = prop?.MolecularWeight !== undefined ? Number(prop.MolecularWeight) : Number.NaN;
      const xlogp = prop?.XLogP !== undefined ? Number(prop.XLogP) : Number.NaN;

      let resolvedCas: string | null = CAS_RX.test(rawKey) ? rawKey : null;
      if (!resolvedCas && synResp) {
        const synJson = (await synResp.json()) as { InformationList?: { Information?: Array<{ Synonym?: string[] }> } };
        const syns = synJson?.InformationList?.Information?.[0]?.Synonym ?? [];
        const casFound = syns.find((s) => /^\d{2,7}-\d{2}-\d$/.test(s.trim()));
        if (casFound) resolvedCas = casFound.trim();
      }

      return {
        query_key: rawKey,
        cas_number: resolvedCas,
        molecular_formula: typeof prop?.MolecularFormula === 'string' ? prop.MolecularFormula : null,
        molecular_weight: Number.isFinite(mw) ? mw : null,
        log_kow: Number.isFinite(xlogp) ? xlogp : null,
        iupac_name: typeof prop?.IUPACName === 'string' ? prop.IUPACName : null,
        fonte: 'PUBCHEM_LIVE',
        consultado_em: new Date().toISOString(),
      };
    } catch {
      return { query_key: rawKey, cas_number: CAS_RX.test(rawKey) ? rawKey : null, molecular_weight: null, log_kow: null, fonte: 'FALLBACK', consultado_em: new Date().toISOString() };
    }
  }
}
