import { LmrComunitarioSchema, type LmrComunitario } from '../../models/enriquecimento-cientifico.schema.ts';
import type { SubstanciaAtivaCore } from '../../models/identidade-core.schema.ts';
import { fetchComResiliencia } from '../http-client.service.ts';
import { normalizarSubstanciasAtivasUe, type RawEuActiveSubstanceRecord } from './eu-pesticides-active.extractor.ts';

export interface EuDgSanteOptions {
  readonly activeSubstancesUrl?: string;
  readonly mrlUrl?: string;
  readonly annexMap?: Readonly<Record<string, string>>;
  readonly enableLiveFetch?: boolean;
}

export interface EuDgSanteHarvestResult {
  readonly fonte_estado: 'REAL_EXTRAIDO' | 'INDISPONIVEL_SEM_FALLBACK_FICTICIO';
  readonly diagnostico: string;
  readonly substancias: SubstanciaAtivaCore[];
  readonly lmrs: LmrComunitario[];
  readonly quarentena: number;
}

const DEFAULT_ACTIVE_URL =
  'https://api.datalake.sante.service.ec.europa.eu/sante/pesticides/active-substances-download?format=json&api-version=v3.0';
const DEFAULT_MRL_URL =
  'https://api.datalake.sante.service.ec.europa.eu/sante/pesticides/pesticide-residues-mrls?format=json&api-version=v3.0';

function parseActiveJsonOrNdjson(text: string): RawEuActiveSubstanceRecord[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as unknown;
    return Array.isArray(parsed) ? (parsed as RawEuActiveSubstanceRecord[]) : [];
  }
  const rows: RawEuActiveSubstanceRecord[] = [];
  for (const line of trimmed.split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean || !clean.startsWith('{')) continue;
    try {
      rows.push(JSON.parse(clean) as RawEuActiveSubstanceRecord);
    } catch { /* ignore malformed ndjson line */ }
  }
  return rows;
}

/** Harvester para a base EU Pesticides DG SANTE v3.0 (NDJSON substâncias ativas + LMRs). */
export class EuDgSanteLiveHarvester {
  private readonly activeUrl: string;
  private readonly mrlUrl: string;
  private readonly annexMap: Readonly<Record<string, string>>;
  private readonly enableLiveFetch: boolean;

  constructor(options: EuDgSanteOptions = {}) {
    this.activeUrl = options.activeSubstancesUrl ?? DEFAULT_ACTIVE_URL;
    this.mrlUrl = options.mrlUrl ?? DEFAULT_MRL_URL;
    this.annexMap = options.annexMap ?? {};
    this.enableLiveFetch = options.enableLiveFetch ?? true;
  }

  public async recolher(): Promise<EuDgSanteHarvestResult> {
    if (!this.enableLiveFetch) {
      return { fonte_estado: 'INDISPONIVEL_SEM_FALLBACK_FICTICIO', diagnostico: 'Fetch desativado', substancias: [], lmrs: [], quarentena: 0 };
    }
    try {
      const headers = { Accept: 'application/json', 'User-Agent': 'DATERRA-Smart-ETL/1.0' };
      const [activeResp, mrlResp] = await Promise.all([
        fetchComResiliencia(this.activeUrl, { headers }, { maxRetries: 1, baseDelayMs: 300 }),
        fetchComResiliencia(this.mrlUrl, { headers }, { maxRetries: 1, baseDelayMs: 250 }).catch(() => null),
      ]);

      const rawActives = parseActiveJsonOrNdjson(await activeResp.text());
      const activeNorm = normalizarSubstanciasAtivasUe(rawActives);

      const mrlJson = mrlResp && mrlResp.ok ? ((await mrlResp.json().catch(() => [])) as unknown) : [];
      const rawMrls = Array.isArray(mrlJson) ? (mrlJson as Array<Record<string, unknown>>) : [];
      const lmrs: LmrComunitario[] = [];
      let mrlQuarentena = 0;

      for (const item of rawMrls) {
        const annexCode = String(item.annex1_code ?? item.product_code ?? '').trim();
        const eppoCode = this.annexMap[annexCode] ?? String(item.eppo_code ?? item.eppoCode ?? '').trim().toUpperCase();
        const parsed = LmrComunitarioSchema.safeParse({
          cas_number: item.cas_number ?? item.casNumber,
          eppo_code: eppoCode,
          lmr_mg_kg: Number(String(item.lmr_mg_kg ?? item.mrlValue ?? '').replace(/\*/g, '').replace(',', '.')),
          data_entrada_vigor: item.data_entrada_vigor ? new Date(String(item.data_entrada_vigor)) : new Date(),
        });
        if (parsed.success) lmrs.push(parsed.data);
        else mrlQuarentena += 1;
      }

      const ok = activeNorm.validos.length > 0 || lmrs.length > 0;
      return {
        fonte_estado: ok ? 'REAL_EXTRAIDO' : 'INDISPONIVEL_SEM_FALLBACK_FICTICIO',
        diagnostico: `${activeNorm.validos.length} substâncias UE v3.0, ${lmrs.length} LMRs`,
        substancias: activeNorm.validos,
        lmrs,
        quarentena: activeNorm.quarentena + mrlQuarentena,
      };
    } catch (err) {
      return {
        fonte_estado: 'INDISPONIVEL_SEM_FALLBACK_FICTICIO',
        diagnostico: err instanceof Error ? err.message : 'Endpoint DG SANTE inacessível',
        substancias: [],
        lmrs: [],
        quarentena: 0,
      };
    }
  }
}
