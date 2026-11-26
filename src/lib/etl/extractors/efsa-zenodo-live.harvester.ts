import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EcotoxicologiaEfsaSchema, type EcotoxicologiaEfsa } from '../../models/enriquecimento-cientifico.schema.ts';
import { fetchComResiliencia } from '../http-client.service.ts';
import { aggregateEfsaOpenFoodToxXlsx } from './efsa-zenodo-xlsx.parser.ts';

export interface EfsaZenodoOptions {
  readonly zenodoSearchUrl?: string;
  readonly cacheDir?: string;
  readonly enableLiveFetch?: boolean;
}

export interface EfsaZenodoHarvestResult {
  readonly fonte_estado: 'LIVE' | 'INDISPONIVEL';
  readonly dataset_versao: string | null;
  readonly dataset_url: string | null;
  readonly ecotoxicologia: EcotoxicologiaEfsa[];
  readonly nameToCas: ReadonlyMap<string, string>;
  readonly quarentena: number;
}

const DEFAULT_ZENODO_URL = 'https://zenodo.org/api/records/8120114';
const EFSA_UA = 'DATERRA-Smart-ETL/1.0 (+https://daterra.pt)';
const XLSX_TARGETS = {
  charBuf: 'SubstanceCharacterisation_KJ_2023.xlsx',
  refValBuf: 'ReferenceValues_KJ_2023.xlsx',
  refPtBuf: 'ReferencePoints_KJ_2023.xlsx',
} as const;

async function fetchOrReadCachedXlsx(url: string, fileName: string, cacheDir: string): Promise<Buffer | undefined> {
  const path = resolve(cacheDir, fileName);
  if (existsSync(path)) {
    try { return readFileSync(path); } catch { /* re-fetch */ }
  }
  const r = await fetchComResiliencia(url, { headers: { 'User-Agent': EFSA_UA } }, { maxRetries: 1, baseDelayMs: 300 });
  if (!r.ok) return undefined;
  const buf = Buffer.from(await r.arrayBuffer());
  try {
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(path, buf);
  } catch { /* read-only */ }
  return buf;
}

/** Harvester para OpenFoodTox EFSA via Zenodo (`8120114` ficheiros `.xlsx` ou payload JSON). */
export class EfsaZenodoLiveHarvester {
  private readonly zenodoSearchUrl: string;
  private readonly cacheDir: string;
  private readonly enableLiveFetch: boolean;

  constructor(options: EfsaZenodoOptions = {}) {
    this.zenodoSearchUrl = options.zenodoSearchUrl ?? DEFAULT_ZENODO_URL;
    this.cacheDir = options.cacheDir ?? resolve(process.cwd(), 'resources/ppp-sources/efsa');
    this.enableLiveFetch = options.enableLiveFetch ?? true;
  }

  public async recolher(): Promise<EfsaZenodoHarvestResult> {
    if (!this.enableLiveFetch) {
      return { fonte_estado: 'INDISPONIVEL', dataset_versao: null, dataset_url: null, ecotoxicologia: [], nameToCas: new Map(), quarentena: 0 };
    }
    try {
      const headers = { Accept: 'application/json', 'User-Agent': EFSA_UA };
      const resp = await fetchComResiliencia(this.zenodoSearchUrl, { headers }, { maxRetries: 2, baseDelayMs: 300 });
      const payload = (await resp.json()) as {
        id?: unknown;
        metadata?: { version?: unknown };
        files?: Array<{ key?: unknown; links?: { self?: unknown } }>;
        hits?: { hits?: Array<{ id?: unknown; metadata?: { version?: unknown }; files?: Array<{ key?: unknown; links?: { self?: unknown } }>; records?: Array<Record<string, unknown>> }> };
      };

      const record = payload?.hits?.hits?.[0] ?? payload;
      const version = String(record.metadata?.version ?? record.id ?? '6');
      const mockRecords = 'records' in record && Array.isArray(record.records) ? record.records : null;

      if (mockRecords) {
        const ecotoxicologia: EcotoxicologiaEfsa[] = [];
        let quarentena = 0;
        for (const row of mockRecords) {
          const parsed = EcotoxicologiaEfsaSchema.safeParse(row);
          if (parsed.success) ecotoxicologia.push(parsed.data);
          else quarentena += 1;
        }
        const jsonFile = record.files?.find((f) => String(f.key ?? '').toLowerCase().endsWith('.json'));
        return { fonte_estado: 'LIVE', dataset_versao: version, dataset_url: typeof jsonFile?.links?.self === 'string' ? jsonFile.links.self : null, ecotoxicologia, nameToCas: new Map(), quarentena };
      }

      const files = record.files ?? [];
      const findUrl = (key: string) => {
        const hit = files.find((f) => String(f.key ?? '') === key);
        return typeof hit?.links?.self === 'string' ? hit.links.self : `https://zenodo.org/api/records/8120114/files/${key}/content`;
      };

      const [charBuf, refValBuf, refPtBuf] = await Promise.all([
        fetchOrReadCachedXlsx(findUrl(XLSX_TARGETS.charBuf), XLSX_TARGETS.charBuf, this.cacheDir),
        fetchOrReadCachedXlsx(findUrl(XLSX_TARGETS.refValBuf), XLSX_TARGETS.refValBuf, this.cacheDir),
        fetchOrReadCachedXlsx(findUrl(XLSX_TARGETS.refPtBuf), XLSX_TARGETS.refPtBuf, this.cacheDir),
      ]);

      const agg = aggregateEfsaOpenFoodToxXlsx({ charBuf, refValBuf, refPtBuf });
      return {
        fonte_estado: agg.ecotoxicologia.length > 0 ? 'LIVE' : 'INDISPONIVEL',
        dataset_versao: `OpenFoodTox v${version} (Zenodo 8120114)`,
        dataset_url: this.zenodoSearchUrl,
        ecotoxicologia: agg.ecotoxicologia,
        nameToCas: agg.nameToCas,
        quarentena: agg.quarentena,
      };
    } catch {
      return { fonte_estado: 'INDISPONIVEL', dataset_versao: null, dataset_url: null, ecotoxicologia: [], nameToCas: new Map(), quarentena: 0 };
    }
  }
}
