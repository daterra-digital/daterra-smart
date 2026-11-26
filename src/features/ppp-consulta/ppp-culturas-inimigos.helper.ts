import type { EstadoSifito } from '../../lib/models/identidade-core.schema.ts';
import { formatMetricRange, getCanonicoTaxonKey, type TaxonOption } from './ppp-cascade.helper.ts';
import {
  classificarGrupoCultura,
  CULTURAS_GRUPO_PAGE_SIZE,
  GRUPOS_CULTURAS_ORDEM,
  normalizarTextoCultura,
  type GrupoCulturaAgronomico,
} from './ppp-culturas-grupos.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed.ts';
import { formatConcentracaoCalda } from './ppp-terminologia-legivel.helper.ts';

export interface CombinacaoCulturaInimigo {
  readonly id: string; readonly culturaKey: string; readonly culturaLabel: string;
  readonly inimigoKey: string; readonly inimigoLabel: string;
  readonly doseAutorizada: string; readonly concentracao: string;
  readonly volumeCalda: string; readonly intervaloSeguranca: string;
  readonly estadoSifito?: EstadoSifito;
}

export interface CulturaComInimigos {
  readonly culturaKey: string; readonly culturaLabel: string;
  readonly grupo: GrupoCulturaAgronomico; readonly combinacoes: readonly CombinacaoCulturaInimigo[];
}

export interface GrupoCulturasInimigos { readonly grupo: GrupoCulturaAgronomico; readonly culturas: readonly CulturaComInimigos[]; }
export interface PaginacaoCulturasInimigosResult {
  readonly items: readonly CulturaComInimigos[]; readonly total: number;
  readonly page: number; readonly totalPages: number; readonly start: number; readonly end: number;
}

function formatIntervaloSeguranca(dias: number | null | undefined): string {
  if (dias === null || dias === undefined || Number.isNaN(dias)) return 'N/D';
  if (dias < 0) return 'N/A';
  return dias === 1 ? '1 dia' : `${dias} dias`;
}

function resolveTaxonLabel(eppo: string, map?: ReadonlyMap<string, TaxonOption>, pt?: string, sci?: string): string {
  return map?.get(eppo)?.label ?? (sci && pt ? `${pt} (${sci})` : (pt ?? sci ?? eppo));
}

function extrairDiferencialEpoca(p: PrescricaoFitofarmaceuticaSeed): string {
  const ep = (p.epoca_fenologica || p.estadios_bbch || '').trim();
  if (ep && ep !== '-' && ep !== 'N/D') return ep.length > 42 ? `${ep.slice(0, 39)}...` : ep;
  const gen = /\b(\d+\.?ª\s*gera[çc][aã]o|primavera|ver[aã]o|outono|inverno|p[oó]s-colheita|pr[eé]-emerg[eê]ncia|p[oó]s-emerg[eê]ncia)\b/i.exec(p.condicoes_especificas ?? '');
  return gen ? gen[1] : '';
}

export function agruparCulturasInimigosProduto(
  prescricoes: readonly PrescricaoFitofarmaceuticaSeed[],
  culturasMap?: ReadonlyMap<string, TaxonOption>,
  inimigosMap?: ReadonlyMap<string, TaxonOption>,
): GrupoCulturasInimigos[] {
  const pairCounts = new Map<string, number>();
  for (const p of prescricoes) {
    const ck = getCanonicoTaxonKey(p.eppo_cultura, culturasMap, p.nome_cultura_sci);
    const ik = getCanonicoTaxonKey(p.eppo_inimigo, inimigosMap, p.nome_inimigo_sci);
    pairCounts.set(`${ck}|${ik}`, (pairCounts.get(`${ck}|${ik}`) ?? 0) + 1);
  }
  const cultMap = new Map<string, { label: string; grupo: GrupoCulturaAgronomico; combs: Map<string, CombinacaoCulturaInimigo> }>();
  for (const p of prescricoes) {
    const culturaKey = getCanonicoTaxonKey(p.eppo_cultura, culturasMap, p.nome_cultura_sci);
    const culturaLabel = resolveTaxonLabel(p.eppo_cultura, culturasMap, p.nome_cultura_pt, p.nome_cultura_sci);
    const inimigoKey = getCanonicoTaxonKey(p.eppo_inimigo, inimigosMap, p.nome_inimigo_sci);
    const baseInimigo = resolveTaxonLabel(p.eppo_inimigo, inimigosMap, p.nome_inimigo_pt, p.nome_inimigo_sci);
    const diffTag = (pairCounts.get(`${culturaKey}|${inimigoKey}`) ?? 1) > 1 ? extrairDiferencialEpoca(p) : '';
    const inimigoLabel = diffTag ? `${baseInimigo} · [${diffTag}]` : baseInimigo;
    const doseAutorizada = formatMetricRange(p.dose_solo_ga_min, p.dose_solo_ga_max, p.unidade_ga, 2);
    const concentracao = formatConcentracaoCalda(p.concentracao_min, p.concentracao_max, p.unidade_concentracao);
    const volumeCalda = formatMetricRange(p.volume_calda_min_l_ha, p.volume_calda_max_l_ha, p.unidade_volume_calda ?? 'L/ha', 0);
    const intervaloSeguranca = formatIntervaloSeguranca(p.intervalo_seguranca_dias);
    const combId = `${culturaKey}|${inimigoKey}|${diffTag}|${doseAutorizada}|${concentracao}|${volumeCalda}|${intervaloSeguranca}`;

    let entry = cultMap.get(culturaKey);
    if (!entry) {
      entry = { label: culturaLabel, grupo: classificarGrupoCultura(culturaLabel), combs: new Map() };
      cultMap.set(culturaKey, entry);
    }
    if (!entry.combs.has(combId)) {
      entry.combs.set(combId, {
        id: combId, culturaKey, culturaLabel: entry.label, inimigoKey, inimigoLabel,
        doseAutorizada, concentracao, volumeCalda, intervaloSeguranca, estadoSifito: p.estado_sifito,
      });
    }
  }

  const byGroup = new Map<GrupoCulturaAgronomico, CulturaComInimigos[]>();
  for (const [culturaKey, entry] of cultMap.entries()) {
    const combinacoes = Array.from(entry.combs.values()).sort((a, b) => a.inimigoLabel.localeCompare(b.inimigoLabel, 'pt-PT'));
    const list = byGroup.get(entry.grupo) ?? [];
    list.push({ culturaKey, culturaLabel: entry.label, grupo: entry.grupo, combinacoes });
    byGroup.set(entry.grupo, list);
  }
  return GRUPOS_CULTURAS_ORDEM.reduce<GrupoCulturasInimigos[]>((acc, grupo) => {
    const list = byGroup.get(grupo);
    if (list && list.length > 0) acc.push({ grupo, culturas: list.sort((a, b) => a.culturaLabel.localeCompare(b.culturaLabel, 'pt-PT')) });
    return acc;
  }, []);
}

export function filtrarCulturasInimigos(
  grupos: readonly GrupoCulturasInimigos[],
  grupoAtivo: GrupoCulturaAgronomico | null,
  query: string,
): CulturaComInimigos[] {
  const tokens = normalizarTextoCultura(query).split(' ').filter(Boolean);
  if (!grupoAtivo && tokens.length === 0) return [];
  const source = grupoAtivo ? (grupos.find((g) => g.grupo === grupoAtivo)?.culturas ?? []) : grupos.flatMap((g) => g.culturas);
  if (tokens.length === 0) return [...source];
  return source.reduce<CulturaComInimigos[]>((acc, cult) => {
    const cultNorm = normalizarTextoCultura(cult.culturaLabel);
    if (tokens.every((t) => cultNorm.includes(t))) { acc.push(cult); return acc; }
    const matched = cult.combinacoes.filter((c) => tokens.every((t) => `${cultNorm} ${normalizarTextoCultura(c.inimigoLabel)}`.includes(t)));
    if (matched.length > 0) acc.push({ ...cult, combinacoes: matched });
    return acc;
  }, []);
}

export function paginarCulturasInimigos(
  culturas: readonly CulturaComInimigos[],
  page: number,
  pageSize = CULTURAS_GRUPO_PAGE_SIZE,
): PaginacaoCulturasInimigosResult {
  const total = culturas.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const items = culturas.slice(startIdx, startIdx + pageSize);
  return { items, total, page: safePage, totalPages, start: total === 0 ? 0 : startIdx + 1, end: startIdx + items.length };
}
