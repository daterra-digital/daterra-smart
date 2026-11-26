import {
  EstadoAprovacaoUeSchema,
  SubstanciaAtivaCoreSchema,
  type EstadoAprovacaoUe,
  type SubstanciaAtivaCore,
} from '../../models/identidade-core.schema.ts';
import type { ResilienciaConfig } from '../http-client.service.ts';
import { BaseRestApiExtractor } from './rest-api.extractor.ts';

export interface RawEuActiveSubstanceRecord {
  readonly id_interno?: unknown;
  readonly substance_id?: unknown;
  readonly nome_comum_iso?: unknown;
  readonly substance_name?: unknown;
  readonly active_substance?: unknown;
  readonly name?: unknown;
  readonly cas_number?: unknown;
  readonly as_cas_number?: unknown;
  readonly casNumber?: unknown;
  readonly cas?: unknown;
  readonly estado_aprovacao_ue?: unknown;
  readonly approval_status?: unknown;
  readonly substance_status?: unknown;
  readonly status?: unknown;
  readonly candidate_for_substitution?: unknown;
}

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fnv1aHex(seed: string, salt: number): string {
  let hash = (0x811c9dc5 ^ salt) >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function buildDeterministicUuidV4(seed: string): string {
  const clean = seed.trim().toLowerCase() || 'daterra-substancia';
  const p1 = fnv1aHex(clean, 1);
  const p2 = fnv1aHex(clean, 2);
  const p3 = fnv1aHex(clean, 3);
  const p4 = fnv1aHex(clean, 4);
  const variant = ['8', '9', 'a', 'b'][parseInt(p3.slice(0, 1), 16) % 4];
  return `${p1}-${p2.slice(0, 4)}-4${p2.slice(5, 8)}-${variant}${p3.slice(1, 4)}-${p3.slice(4, 8)}${p4}`;
}

function resolveEstadoAprovacao(raw: RawEuActiveSubstanceRecord): EstadoAprovacaoUe | '' {
  if (raw.candidate_for_substitution === true || String(raw.candidate_for_substitution).toLowerCase() === 'true') {
    return 'CANDIDATA_SUBSTITUICAO';
  }
  const rawStatus = String(
    raw.estado_aprovacao_ue ?? raw.approval_status ?? raw.substance_status ?? raw.status ?? '',
  )
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  const direct = EstadoAprovacaoUeSchema.safeParse(rawStatus);
  if (direct.success) return direct.data;
  if (rawStatus === 'APPROVED' || rawStatus === 'IN_ANNEX_I') return 'APROVADA';
  if (rawStatus === 'NOT_APPROVED' || rawStatus === 'EXPIRED' || rawStatus === 'NON_RENEWED') return 'NAO_APROVADA';
  if (rawStatus === 'CANDIDATE_FOR_SUBSTITUTION' || rawStatus === 'CFS') return 'CANDIDATA_SUBSTITUICAO';
  return '';
}

export function normalizarSubstanciasAtivasUe(
  rawItems: readonly RawEuActiveSubstanceRecord[],
): { readonly validos: SubstanciaAtivaCore[]; readonly quarentena: number } {
  const validos: SubstanciaAtivaCore[] = [];
  let quarentena = 0;

  for (const item of rawItems) {
    const nome = String(
      item.nome_comum_iso ?? item.substance_name ?? item.active_substance ?? item.name ?? '',
    ).trim();
    const rawCas = item.cas_number ?? item.as_cas_number ?? item.casNumber ?? item.cas;
    const cas = typeof rawCas === 'string' && rawCas.trim().length > 0 ? rawCas.trim() : null;
    const rawId = typeof item.id_interno === 'string' ? item.id_interno.trim() : '';
    const idInterno = UUID_V4_REGEX.test(rawId)
      ? rawId.toLowerCase()
      : buildDeterministicUuidV4(`${cas ?? ''}|${nome}`);

    const parsed = SubstanciaAtivaCoreSchema.safeParse({
      id_interno: idInterno,
      nome_comum_iso: nome,
      cas_number: cas,
      estado_aprovacao_ue: resolveEstadoAprovacao(item),
    });

    if (parsed.success) {
      validos.push(parsed.data);
    } else {
      quarentena += 1;
    }
  }

  return { validos, quarentena };
}

/**
 * Extrator concreto para substâncias ativas da EU Pesticides Database.
 */
export class EuPesticidesActiveExtractor extends BaseRestApiExtractor<SubstanciaAtivaCore> {
  private lastQuarantinedCount = 0;
  private readonly resilienciaConfig?: ResilienciaConfig;
  private readonly endpointSuffix: string;

  constructor(resilienciaConfig?: ResilienciaConfig, endpointSuffix = '') {
    super('eu-pesticides-active-substances');
    this.resilienciaConfig = resilienciaConfig;
    this.endpointSuffix = endpointSuffix;
  }

  public getLastQuarantinedCount(): number {
    return this.lastQuarantinedCount;
  }

  public async extrairDados(): Promise<SubstanciaAtivaCore[]> {
    const response = await this.fetchData(this.endpointSuffix, undefined, this.resilienciaConfig);
    const payload = (await response.json()) as unknown;
    const rawItems = Array.isArray(payload) ? (payload as RawEuActiveSubstanceRecord[]) : [];
    const { validos, quarentena } = normalizarSubstanciasAtivasUe(rawItems);
    this.lastQuarantinedCount = quarentena;
    return validos;
  }
}
