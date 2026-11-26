import type { DimensaoIdentidadeProduto, EstadoSifito } from '../../lib/models/identidade-core.schema.ts';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData';
import { classificarAlvoBiologico, isCategoriaCoerenteComTipo, type CategoriaAlvoBiologico } from './ppp-alvo-biologico.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import type { ProdutoListaItem } from './ppp-search.helper.ts';

export const ALL_OPTION_ID = 'ALL';
export type SifitoFiltroEstado = 'EM_VIGOR' | 'CANCELADAS_TODAS' | 'CANCELADA_VENDA_PERMITIDA' | 'CANCELADA_USO_PERMITIDO' | 'CANCELADA_INTERDITA';
export type TaxonOption = CatalogSelectOption & { readonly nome_cientifico?: string; readonly categoria_alvo?: CategoriaAlvoBiologico | null };

export const SIFITO_FILTRO_OPTIONS: CatalogSelectOption[] = [
  { id: 'EM_VIGOR', label: 'Finalidades Autorizadas' }, { id: 'CANCELADAS_TODAS', label: 'Finalidades Canceladas' },
  { id: 'CANCELADA_VENDA_PERMITIDA', label: 'Finalidades Canceladas com Venda e Uso Permitido' },
  { id: 'CANCELADA_USO_PERMITIDO', label: 'Finalidades Canceladas com Venda Interdita e Uso Permitido' },
  { id: 'CANCELADA_INTERDITA', label: 'Finalidades Canceladas com Venda e Uso Interdito' },
];

export const OUTROS_TIPO_PRODUTO = 'Outros (Adjuvantes / Pós-colheita / Diversos)';
const CANONICAL_ESPECIFICOS = new Set(['Acaricida', 'Bactericida', 'Fitorregulador', 'Fungicida', 'Herbicida', 'Inseticida', 'Moluscicida', 'Nematicida', 'Repelente']);
const SCI_SYN: Readonly<Record<string, string>> = { 'guignardia bidwellii': 'phyllosticta ampelicida', 'uncinula necator': 'erysiphe necator', 'erigeron bonariensis': 'conyza bonariensis', 'venturia oleaginea': 'spilocaea oleagina', 'malus pumila': 'malus domestica', 'prunus amygdalus': 'prunus dulcis', 'lycopersicon esculentum': 'solanum lycopersicum' };

export type CompactPrescricaoTuple = readonly [string, number, string, string, number, number, string, number | null, number | null, string, number, number, number, number, number, number, string, number, number, number?, number?, number?];
export interface CompactPrescricoesPayload { readonly data_recolha: string; readonly conds: readonly string[]; readonly funcoes?: readonly string[]; readonly volUnits?: readonly string[]; readonly extras?: readonly string[]; readonly rows: readonly CompactPrescricaoTuple[]; }
const ESTADOS_BY_IDX: readonly EstadoSifito[] = ['EM_VIGOR', 'CANCELADA_VENDA_PERMITIDA', 'CANCELADA_USO_PERMITIDO', 'CANCELADA_INTERDITA'];

export function formatNumeroRegisto(apvAcm: string, tipoAutorizacao?: string): string {
  const clean = apvAcm.replace(/\s+/g, ' ').trim();
  if (!clean) return tipoAutorizacao ?? 'N/D';
  if (/^(AV|APV|ACP|EXCECIONAL)\s*[·-]\s*\1\b/i.test(clean)) return clean.replace(/^(AV|APV|ACP|EXCECIONAL)\s*[·-]\s*/i, '');
  return /^(AV|APV|ACP|EXCECIONAL)\b/i.test(clean) ? clean : (tipoAutorizacao ? `${tipoAutorizacao} ${clean}` : clean);
}

export function normalizarTokenTipoProduto(rawToken: string): string {
  const t = rawToken.trim();
  if (!t) return OUTROS_TIPO_PRODUTO;
  if (/acaricida/i.test(t)) return 'Acaricida';
  if (/bactericida/i.test(t)) return 'Bactericida';
  if (/fitorregulador|reg\.?\s*cresc|regulador.*cresc/i.test(t)) return 'Fitorregulador';
  if (/fungicida/i.test(t)) return 'Fungicida';
  if (/herbicida/i.test(t)) return 'Herbicida';
  if (/in[sc]eticida/i.test(t)) return 'Inseticida';
  if (/moluscicida|limacida/i.test(t)) return 'Moluscicida';
  if (/nematicida/i.test(t)) return 'Nematicida';
  if (/repelente/i.test(t)) return 'Repelente';
  return CANONICAL_ESPECIFICOS.has(t) ? t : OUTROS_TIPO_PRODUTO;
}

export function getCanonicoTaxonKey(eppoCode: string, taxonsMap?: ReadonlyMap<string, TaxonOption>, fallbackSci?: string): string {
  const rawSci = (taxonsMap?.get(eppoCode)?.nome_cientifico ?? fallbackSci ?? '').trim();
  if (!rawSci || rawSci.toUpperCase() === eppoCode.trim().toUpperCase()) return eppoCode.trim().toUpperCase();
  const cleaned = rawSci.replace(/\([^)]*\)/g, ' ').replace(/\b(?:L\.|Mill\.|DC\.|Batsch|Borkh\.|Fr\.|Fries|Sacc\.|De Geer)\b/gi, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const parts = cleaned.split(' ').filter(Boolean);
  const bin = parts.length >= 2 && !parts[1].startsWith('sp') ? `${parts[0]} ${parts[1]}` : (parts[0] ?? '');
  return (SCI_SYN[bin] ?? bin) || eppoCode.trim().toUpperCase();
}

export function expandirPrescricoesCompactas(payload: CompactPrescricoesPayload): PrescricaoFitofarmaceuticaSeed[] {
  const { conds, funcoes, volUnits, extras, rows, data_recolha } = payload;
  return rows.map((r) => {
    const estado = ESTADOS_BY_IDX[r[1]] ?? 'EM_VIGOR';
    const cond = conds[r[18]] ?? 'Consultar condições no rótulo.';
    const rawFuncao = funcoes && r[19] !== undefined ? funcoes[r[19]] : undefined;
    const funcao = rawFuncao ? Array.from(new Set(rawFuncao.split(',').map(normalizarTokenTipoProduto))).join(', ') : undefined;
    const ex = extras && r[21] !== undefined ? (extras[r[21]] ?? '').split('\u001f') : [];
    const ambNorm = ex[1] === 'A' ? 'Ar Livre' : ex[1] === 'P' ? 'Protegida' : ex[1] === 'I' ? 'Interior' : (ex[1] || undefined);
    return {
      estado_membro: 'PT', apv_acm: r[0], estado_sifito: estado, funcao, eppo_cultura: r[2], eppo_inimigo: r[3],
      situacao_particular: ex[0] || undefined, ambiente_cultivo: ambNorm, uso_menor: ex[2] || undefined,
      um_no_rotulo: ex[3] || undefined, requerente_um: ex[4] || undefined, tipo_utilizacao: ex[5] || undefined,
      epoca_fenologica: ex[6] || undefined, tecnica_equipamento: ex[7] || undefined, condicoes_especificas: cond,
      autorizacao_finalidade: ex[8] || undefined, validade_finalidade: ex[9] || undefined,
      limite_comercializacao_finalidade: ex[10] || undefined, limite_utilizacao_finalidade: ex[11] || undefined,
      dose_solo_ga_min: r[4], dose_solo_ga_max: r[5], unidade_ga: r[6], concentracao_min: r[7], concentracao_max: r[8],
      unidade_concentracao: r[9], dose_eppo_lwa: 'N/D', dose_eppo_trv: 'N/D', nota_validade_pais_3d: 'Prevalece a dose regulamentar autorizada no SIFITO/DGAV.',
      volume_calda_min_l_ha: r[10], volume_calda_max_l_ha: r[11], unidade_volume_calda: volUnits && r[20] !== undefined ? volUnits[r[20]] : 'L/ha',
      modo_preparacao_calda: 'Seguir ordem W.A.L.E.S. com agitação contínua.', modo_utilizacao_aplicacao: ex[6] || 'Pulverização conforme rótulo autorizado.',
      precaucoes_biologicas_mistura: cond, max_aplicacoes: r[12], intervalo_minimo_dias: r[13], estadios_bbch: r[16],
      intervalo_seguranca_dias: r[14], intervalo_reentrada_horas: r[15], zona_tampao_spe3_metros: r[17],
      restricao_abelhas_spe8: /abelha|flora|SPe8/i.test(cond) ? cond : 'Respeitar ausência de abelhas.',
      codigos_epi: ['EPI-LU-01', 'EPI-FA-02', 'EPI-OC-03'], fonte_recolha: 'SIFITO / DGAV', data_recolha,
    };
  });
}

export function formatMetricRange(min: number | null | undefined, max: number | null | undefined, unit: string | undefined, minDecimals = 0): string {
  if (min === null || min === undefined || max === null || max === undefined) return 'N/D';
  const cleanUnit = (unit ?? '').trim();
  if ((!cleanUnit && min === 0 && max === 0) || (min === 0 && max === 0)) return 'N/D';
  const fmt = (v: number) => {
    const dec = Number.isInteger(v) ? minDecimals : Math.max(minDecimals, Math.round(v * 100) % 10 !== 0 ? 2 : 1);
    return new Intl.NumberFormat('pt-PT', { minimumFractionDigits: dec, maximumFractionDigits: Math.max(dec, 2), useGrouping: false }).format(v);
  };
  const core = min === max ? fmt(min) : `${fmt(min)}–${fmt(max)}`;
  return cleanUnit ? `${core} ${cleanUnit}` : core;
}

export function getResultadoCardTheme(filtro: SifitoFiltroEstado, estadoRegisto?: EstadoSifito) {
  const eff = estadoRegisto ?? (filtro === 'CANCELADAS_TODAS' ? 'CANCELADA_VENDA_PERMITIDA' : filtro);
  if (eff === 'CANCELADA_INTERDITA') return { cardClass: 'bg-red-700 border border-red-800 text-white', metricBoxClass: 'bg-white/10', metricLabelClass: 'text-red-100', chipClass: 'bg-white/15 text-white', bloqueiaAcao: true };
  if (eff === 'CANCELADA_USO_PERMITIDO') return { cardClass: 'bg-orange-600 border border-orange-700 text-white', metricBoxClass: 'bg-white/10', metricLabelClass: 'text-orange-100', chipClass: 'bg-white/15 text-white', bloqueiaAcao: false };
  if (eff === 'CANCELADA_VENDA_PERMITIDA') return { cardClass: 'bg-amber-400 border border-amber-500 text-slate-950', metricBoxClass: 'bg-slate-950/10', metricLabelClass: 'text-slate-800', chipClass: 'bg-slate-950/15 text-slate-950', bloqueiaAcao: false };
  if (filtro === 'CANCELADAS_TODAS') return { cardClass: 'bg-[#9f2d38] border border-rose-700 text-white', metricBoxClass: 'bg-white/10', metricLabelClass: 'text-rose-100', chipClass: 'bg-white/15 text-white', bloqueiaAcao: false };
  return { cardClass: 'bg-[#123c2b] border border-emerald-800 text-white', metricBoxClass: 'bg-white/10', metricLabelClass: 'text-emerald-200', chipClass: 'bg-white/15 text-white', bloqueiaAcao: false };
}

export function getEstadoSifitoBadgeInfo(estado?: EstadoSifito) {
  const eff: EstadoSifito = estado ?? 'EM_VIGOR';
  if (eff === 'CANCELADA_VENDA_PERMITIDA') return { estado: eff, label: 'Finalidade Cancelada com Venda e Uso Permitido', badgeClass: 'bg-amber-100 text-amber-950 border-amber-400', bloqueiaExportacao: false };
  if (eff === 'CANCELADA_USO_PERMITIDO') return { estado: eff, label: 'Finalidade Cancelada com Venda Interdita e Uso Permitido', badgeClass: 'bg-orange-100 text-orange-950 border-orange-400', bloqueiaExportacao: false };
  if (eff === 'CANCELADA_INTERDITA') return { estado: eff, label: 'Finalidade Cancelada com Venda e Uso Interdito', badgeClass: 'bg-red-100 text-red-900 border-red-400', bloqueiaExportacao: true };
  return { estado: eff, label: 'Finalidade Autorizada', badgeClass: 'bg-emerald-100 text-[#114037] border-emerald-300', bloqueiaExportacao: false };
}

export function getProdutoEstadoBadgeInfo(estado?: EstadoSifito) {
  const eff: EstadoSifito = estado ?? 'EM_VIGOR';
  if (eff === 'EM_VIGOR') return { label: 'Produto em Vigor', badgeClass: 'bg-emerald-100 text-[#114037] border-emerald-300' };
  if (eff === 'CANCELADA_VENDA_PERMITIDA') return { label: 'Produto Cancelado (Venda e Uso Permitido)', badgeClass: 'bg-amber-100 text-amber-950 border-amber-400' };
  if (eff === 'CANCELADA_USO_PERMITIDO') return { label: 'Produto Cancelado (Venda Interdita · Uso Permitido)', badgeClass: 'bg-orange-100 text-orange-950 border-orange-400' };
  return { label: 'Produto Interdito (Venda e Uso Interdito)', badgeClass: 'bg-red-100 text-red-900 border-red-400' };
}

export const filtrarPrescricoesCascata = (prescricoes: readonly PrescricaoFitofarmaceuticaSeed[], estadoMembro: string, filtroSifito: SifitoFiltroEstado) =>
  prescricoes.filter((p) => p.estado_membro === estadoMembro && (filtroSifito === 'CANCELADAS_TODAS' ? (p.estado_sifito ?? 'EM_VIGOR') !== 'EM_VIGOR' : (p.estado_sifito ?? 'EM_VIGOR') === filtroSifito));

export function resolverOpcoesTipoProduto(prescFiltradas: readonly PrescricaoFitofarmaceuticaSeed[]): CatalogSelectOption[] {
  const tipos = new Set<string>();
  for (const p of prescFiltradas) for (const token of (p.funcao ?? '').split(',').map(normalizarTokenTipoProduto)) tipos.add(token);
  const hasOutros = tipos.delete(OUTROS_TIPO_PRODUTO);
  const sorted = Array.from(tipos).sort((a, b) => a.localeCompare(b, 'pt-PT')).map((t) => ({ id: t, label: t }));
  if (hasOutros) sorted.push({ id: OUTROS_TIPO_PRODUTO, label: OUTROS_TIPO_PRODUTO });
  return [{ id: '', label: 'Todos os Tipos' }, ...sorted];
}

export function isInimigoCoerenteComTipo(tipoProduto: string, inimigoTexto: string, nomeSci = '', categoriaDireta?: CategoriaAlvoBiologico | null): boolean {
  if (!tipoProduto) return true;
  const cat = categoriaDireta ?? classificarAlvoBiologico(nomeSci, inimigoTexto);
  return isCategoriaCoerenteComTipo(tipoProduto, cat);
}

export function filtrarPrescricoesPorTipo(prescFiltradas: readonly PrescricaoFitofarmaceuticaSeed[], tipoProduto: string, inimigosMap?: ReadonlyMap<string, TaxonOption>): PrescricaoFitofarmaceuticaSeed[] {
  if (!tipoProduto) return [...prescFiltradas];
  return prescFiltradas.filter((p) => {
    if (!(p.funcao ?? '').split(',').map(normalizarTokenTipoProduto).includes(tipoProduto)) return false;
    const tax = inimigosMap?.get(p.eppo_inimigo);
    return isInimigoCoerenteComTipo(tipoProduto, `${p.nome_inimigo_pt ?? ''} ${tax?.label ?? ''}`, tax?.nome_cientifico ?? p.nome_inimigo_sci ?? '', tax?.categoria_alvo);
  });
}

export function resolverOpcoesCultura(prescFiltradas: readonly PrescricaoFitofarmaceuticaSeed[], culturasMap: ReadonlyMap<string, TaxonOption>): CatalogSelectOption[] {
  const seen = new Map<string, CatalogSelectOption>();
  for (const p of prescFiltradas) {
    const key = getCanonicoTaxonKey(p.eppo_cultura, culturasMap, p.nome_cultura_sci);
    if (!seen.has(key)) seen.set(key, { id: key, label: culturasMap.get(p.eppo_cultura)?.label ?? (p.nome_cultura_sci ? `${p.nome_cultura_pt ?? p.eppo_cultura} (${p.nome_cultura_sci})` : (p.nome_cultura_pt ?? p.eppo_cultura)), code: p.eppo_cultura });
  }
  return Array.from(seen.values()).sort((a, b) => a.label.localeCompare(b.label, 'pt-PT'));
}

export function resolverOpcoesInimigo(prescFiltradas: readonly PrescricaoFitofarmaceuticaSeed[], culturaKey: string, inimigosMap: ReadonlyMap<string, TaxonOption>, culturasMap?: ReadonlyMap<string, TaxonOption>): CatalogSelectOption[] {
  if (!culturaKey) return [];
  const seen = new Map<string, CatalogSelectOption>();
  for (const p of prescFiltradas) {
    if (culturaKey !== ALL_OPTION_ID && getCanonicoTaxonKey(p.eppo_cultura, culturasMap, p.nome_cultura_sci) !== culturaKey && p.eppo_cultura !== culturaKey) continue;
    const key = getCanonicoTaxonKey(p.eppo_inimigo, inimigosMap, p.nome_inimigo_sci);
    if (!seen.has(key)) seen.set(key, { id: key, label: inimigosMap.get(p.eppo_inimigo)?.label ?? (p.nome_inimigo_sci ? `${p.nome_inimigo_pt ?? p.eppo_inimigo} (${p.nome_inimigo_sci})` : (p.nome_inimigo_pt ?? p.eppo_inimigo)), code: p.eppo_inimigo });
  }
  return Array.from(seen.values()).sort((a, b) => a.label.localeCompare(b.label, 'pt-PT'));
}

function matchTaxonKey(eppo: string, selectedKey: string, map?: ReadonlyMap<string, TaxonOption>, sci?: string): boolean {
  return !selectedKey || selectedKey === ALL_OPTION_ID || eppo === selectedKey || getCanonicoTaxonKey(eppo, map, sci) === selectedKey;
}

export function resolverOpcoesProduto(prescFiltradas: readonly PrescricaoFitofarmaceuticaSeed[], culturaKey: string, inimigoKey: string, produtos: readonly DimensaoIdentidadeProduto[], culturasMap?: ReadonlyMap<string, TaxonOption>, inimigosMap?: ReadonlyMap<string, TaxonOption>): CatalogSelectOption[] {
  if (!culturaKey || !inimigoKey) return [];
  return resolverProdutosListaModo(prescFiltradas, culturaKey, inimigoKey, produtos, culturasMap, inimigosMap).map(({ produto }) => ({ id: produto.apv_acm, label: `${produto.nome_comercial} (${formatNumeroRegisto(produto.apv_acm, produto.tipo_autorizacao)})`, code: produto.apv_acm }));
}
export function resolverTipoProdutoItem(funcaoRaw?: string, catRaw?: string, tipoAtivo?: string): string {
  if (tipoAtivo) return normalizarTokenTipoProduto(tipoAtivo);
  const src = (funcaoRaw || catRaw || '').trim();
  if (!src) return OUTROS_TIPO_PRODUTO;
  const tokens = Array.from(new Set(src.split(',').map(normalizarTokenTipoProduto)));
  const esp = tokens.filter((t) => t !== OUTROS_TIPO_PRODUTO);
  return (esp.length > 0 ? esp : tokens).join(', ');
}
export function resolverProdutosListaModo(prescFiltradas: readonly PrescricaoFitofarmaceuticaSeed[], culturaKey: string, inimigoKey: string, produtos: readonly DimensaoIdentidadeProduto[], culturasMap?: ReadonlyMap<string, TaxonOption>, inimigosMap?: ReadonlyMap<string, TaxonOption>, tipoAtivo?: string): ProdutoListaItem[] {
  const prodByApv = new Map(produtos.map((p) => [p.apv_acm, p]));
  const matched = new Map<string, ProdutoListaItem>();
  for (const p of prescFiltradas) {
    if (matched.has(p.apv_acm) || !matchTaxonKey(p.eppo_cultura, culturaKey, culturasMap, p.nome_cultura_sci) || !matchTaxonKey(p.eppo_inimigo, inimigoKey, inimigosMap, p.nome_inimigo_sci)) continue;
    const prod = prodByApv.get(p.apv_acm);
    if (prod) matched.set(p.apv_acm, { produto: prod, tipoProduto: resolverTipoProdutoItem(p.funcao, prod.categoria_fitossanitaria, tipoAtivo), titular: prod.titular?.trim() || 'Titular não declarado' });
  }
  return Array.from(matched.values()).sort((a, b) => a.produto.nome_comercial.localeCompare(b.produto.nome_comercial, 'pt-PT'));
}
