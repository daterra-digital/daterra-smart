import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import { formatMetricRange, formatNumeroRegisto } from './ppp-cascade.helper.ts';
import {
  parseResistenciaTag,
  resolverGrupoQuimicoSubstancia,
  resolverGrupoResistencia,
  type ResistenciaTagParsed,
} from './ppp-resistencia.helper.ts';

export { formatNumeroRegisto, parseResistenciaTag, resolverGrupoQuimicoSubstancia, resolverGrupoResistencia, type ResistenciaTagParsed };

export interface MetricBoxLines { readonly single?: string; readonly minLine?: string; readonly maxLine?: string; }

function normalizeConcUnitAndScale(min: number, max: number, unit: string | undefined): { min: number; max: number; unit: string; dec: number } {
  const u = (unit ?? '').trim();
  if (/^L\/hL$/i.test(u)) return { min: min * 1000, max: max * 1000, unit: 'mL/hL', dec: 0 };
  if (/^kg\/hL$/i.test(u)) return { min: min * 1000, max: max * 1000, unit: 'g/hL', dec: 0 };
  return { min, max, unit: u, dec: 0 };
}

export function formatConcentracaoCalda(min: number | null | undefined, max: number | null | undefined, unit: string | undefined): string {
  if (typeof min !== 'number' || typeof max !== 'number') return 'N/D';
  const sc = normalizeConcUnitAndScale(min, max, unit);
  return formatMetricRange(sc.min, sc.max, sc.unit, sc.dec);
}

export function formatMetricBoxLines(min: number | null | undefined, max: number | null | undefined, unit: string | undefined, minDecimals = 0): MetricBoxLines {
  if (min === null || min === undefined || max === null || max === undefined) return { single: 'N/D' };
  const cleanUnit = (unit ?? '').trim();
  if ((!cleanUnit && min === 0 && max === 0) || (min === 0 && max === 0)) return { single: 'N/D' };
  if (min === max) return { single: formatMetricRange(min, max, cleanUnit, minDecimals) };
  return { minLine: `Mín.: ${formatMetricRange(min, min, cleanUnit, minDecimals)}`, maxLine: `Máx.: ${formatMetricRange(max, max, cleanUnit, minDecimals)}` };
}

export function formatConcentracaoBoxLines(min: number | null | undefined, max: number | null | undefined, unit: string | undefined): MetricBoxLines {
  if (typeof min !== 'number' || typeof max !== 'number') return { single: 'N/D' };
  const sc = normalizeConcUnitAndScale(min, max, unit);
  return formatMetricBoxLines(sc.min, sc.max, sc.unit, sc.dec);
}

const TIPO_AUT_MAP: Readonly<Record<string, string>> = { AV: 'Autorização de Venda (AV)', APV: 'Autorização Provisória de Venda (APV)', ACP: 'Autorização de Comércio Paralelo (ACP)', EXCECIONAL: 'Autorização Excecional' };

export function formatTipoProdutoBadgeLabel(raw?: string, nomeProduto?: string): string {
  const clean = (raw ?? '').trim();
  const isTrap = /\b(trap|armadilha|atraente)\b/i.test(nomeProduto ?? '');
  if (!clean) return isTrap ? 'Atraente / Armadilha' : 'Não especificado';
  if (/^Outros\s*\(/i.test(clean)) return isTrap ? 'Atraente / Armadilha' : 'Outros';
  return clean.split(',').map((t) => (/^Outros\s*\(/i.test(t.trim()) ? (isTrap ? 'Atraente / Armadilha' : 'Outros') : t.trim())).filter(Boolean).join(' · ');
}

export function getTipoAutorizacaoExtenso(produto: DimensaoIdentidadeProduto): string {
  const base = TIPO_AUT_MAP[produto.tipo_autorizacao ?? 'APV'] ?? `Autorização (${produto.tipo_autorizacao ?? 'APV'})`;
  const rawAmbito = produto.ambito_utilizacao?.trim()
    || ((produto.distintivos_complementares ?? []).includes('Uso Não Profissional') ? 'Uso Não Profissional' : 'Uso Profissional');
  const normAmbito = /não profissional/i.test(rawAmbito) ? 'Uso Não Profissional' : /profissional/i.test(rawAmbito) ? 'Uso Profissional' : rawAmbito;
  return `${base} · ${normAmbito}`;
}

const FORMULACOES_MAP: Readonly<Record<string, string>> = {
  SC: 'Suspensão concentrada', LA: 'Líquido para aplicação UBV', WP: 'Pó molhável',
  WG: 'Grânulos dispersíveis em água', EC: 'Concentrado para emulsão', SL: 'Concentrado solúvel',
  EW: 'Emulsão óleo em água', CS: 'Suspensão de cápsulas', OD: 'Dispersão em óleo',
  SE: 'Suspo-emulsão', GR: 'Grânulos', DP: 'Pó polvilhável',
  AL: 'Líquido para aplicação direta', UL: 'Líquido para ultrabaixo volume', SG: 'Grânulos solúveis em água',
  SP: 'Pó solúvel em água', FS: 'Suspensão concentrada para tratamento de sementes',
  DC: 'Concentrado dispersível', RB: 'Isco pronto a usar', PA: 'Pasta', AE: 'Gerador de aerossol',
  ME: 'Microemulsão', ZC: 'Mistura de CS e SC', ZE: 'Mistura de CS e SE', ZW: 'Mistura de CS e EW',
  FU: 'Fumigéneo', GA: 'Gás', GB: 'Isco granulado', VP: 'Produto libertador de vapor',
  XX: 'Armadilha pronta a usar',
};

export function getFormulacaoDescricao(siglaRaw: string | undefined, isArmadilha = false): { readonly sigla: string; readonly descricao: string; readonly textoCompleto: string } {
  const sigla = (siglaRaw ?? '').trim().toUpperCase();
  if (!sigla || sigla === 'N/D') return { sigla: 'N/D', descricao: 'Formulação não especificada', textoCompleto: 'N/D' };
  const descricao = isArmadilha ? 'Armadilha pronta a usar' : (FORMULACOES_MAP[sigla] ?? `Formulação ${sigla}`);
  return { sigla, descricao, textoCompleto: `${sigla} — ${descricao}` };
}

const GHS_MAP: Readonly<Record<string, string>> = {
  GHS01: 'Explosivo', GHS02: 'Inflamável', GHS03: 'Comburente', GHS04: 'Gás sob pressão',
  GHS05: 'Corrosivo / Lesões oculares graves', GHS06: 'Toxicidade aguda grave',
  GHS07: 'Irritante / Sensibilizante cutâneo', GHS08: 'Perigo grave para a saúde (CMR / órgãos)', GHS09: 'Perigoso para o ambiente aquático',
};

const CODE_TEXT_MAP: Readonly<Record<string, string>> = {
  H226: 'Líquido e vapor inflamáveis', H301: 'Tóxico por ingestão', H302: 'Nocivo por ingestão',
  H304: 'Pode ser mortal por ingestão e penetração nas vias respiratórias', H315: 'Provoca irritação cutânea',
  H317: 'Pode provocar reação alérgica cutânea', H318: 'Provoca lesões oculares graves', H319: 'Provoca irritação ocular grave',
  H332: 'Nocivo por inalação', H335: 'Pode provocar irritação das vias respiratórias', H351: 'Suspeito de provocar cancro',
  H361: 'Suspeito de afetar a fertilidade ou o nascituro', H373: 'Pode afetar os órgãos após exposição prolongada ou repetida',
  H400: 'Muito tóxico para os organismos aquáticos', H410: 'Muito tóxico para os organismos aquáticos com efeitos duradouros',
  H411: 'Tóxico para os organismos aquáticos com efeitos duradouros', H412: 'Nocivo para os organismos aquáticos com efeitos duradouros',
  EUH208: 'Contém substância sensibilizante; pode provocar reação alérgica',
  EUH401: 'Para evitar riscos para a saúde humana e o ambiente, respeitar as instruções de utilização',
  P102: 'Manter fora do alcance das crianças', P261: 'Evitar respirar nuvens de pulverização / vapores',
  P270: 'Não comer, beber nem fumar durante a utilização', P273: 'Evitar a libertação para o ambiente',
  P280: 'Usar luvas e vestuário de proteção, e proteção ocular', P391: 'Recolher o produto derramado',
  P501: 'Eliminar o conteúdo/recipiente em ponto autorizado', SP1: 'Não poluir a água com o produto ou embalagem',
};

export interface ClpTraduzido { readonly palavraSinal: string; readonly pictogramasTraduzidos: readonly string[]; readonly frasesLegiveis: readonly string[]; readonly codigosOriginais: readonly string[]; }

export function traduzirSegurancaClp(pictogramas?: readonly string[], classificacaoRaw?: string): ClpTraduzido {
  const picts = (pictogramas ?? []).map((p) => (GHS_MAP[p] ? `${p} — ${GHS_MAP[p]}` : p));
  const tokens = (classificacaoRaw ?? '').split(';').map((s) => s.trim()).filter(Boolean);
  let palavraSinal = 'Sem palavra-sinal';
  const frases = new Set<string>();
  const brutos: string[] = [];
  for (const t of tokens) {
    if (/^(perigo|aten[çc][aã]o)$/i.test(t)) { palavraSinal = t; continue; }
    brutos.push(t);
    const norm = t.replace(/[a-z]+$/i, '');
    if (CODE_TEXT_MAP[t]) frases.add(`${t}: ${CODE_TEXT_MAP[t]}`);
    else if (CODE_TEXT_MAP[norm]) frases.add(`${t}: ${CODE_TEXT_MAP[norm]}`);
    else if (/^SPe3/i.test(t)) frases.add('SPe3: Respeitar zona tampão aquática obrigatória');
    else if (/^SPe8/i.test(t)) frases.add('SPe8: Perigoso para as abelhas — proteger polinizadores');
    else if (/^SPe2/i.test(t)) frases.add('SPe2: Proteção de águas subterrâneas — respeitar restrições de solo');
    else if (/^SPo/i.test(t)) frases.add('SPo: Equipamento e precauções de segurança do aplicador');
    else if (/^SPg/i.test(t)) frases.add('SPg: Gestão segura de embalagens e restos de calda');
    else if (/^P30/i.test(t)) frases.add(`${t}: Medidas de primeiros socorros / lavagem em caso de exposição`);
  }
  return { palavraSinal, pictogramasTraduzidos: picts, frasesLegiveis: Array.from(frases), codigosOriginais: brutos };
}

export interface DatasHomologacaoProdutoLike { readonly submissao_dossier?: string; readonly validade_dossier?: string; readonly limite_comercializacao?: string; readonly limite_aplicacao?: string; }
export interface DatasFinalidadeLike { readonly autorizacao_finalidade?: string; readonly validade_finalidade?: string; readonly limite_comercializacao_finalidade?: string; readonly limite_utilizacao_finalidade?: string; }
export interface PrazoDivergenteItem { readonly label: string; readonly value: string; }

export function formatarDataPt(raw?: string): string {
  const s = (raw ?? '').trim();
  if (!s || s.toUpperCase() === 'N/D') return 'N/D';
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(s);
  return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : s;
}

export function resolverPrazosDivergentesFinalidade(prod?: DatasHomologacaoProdutoLike | null, fin?: DatasFinalidadeLike | null): PrazoDivergenteItem[] {
  if (!fin) return [];
  const pares: ReadonlyArray<readonly [string, string | undefined, string | undefined]> = [
    ['Validade Finalidade', prod?.validade_dossier, fin.validade_finalidade],
    ['Limite Comercialização', prod?.limite_comercializacao, fin.limite_comercializacao_finalidade],
    ['Limite Utilização', prod?.limite_aplicacao, fin.limite_utilizacao_finalidade],
  ];
  return pares.reduce<PrazoDivergenteItem[]>((acc, [label, pRaw, fRaw]) => {
    const fPt = formatarDataPt(fRaw);
    if (fPt !== 'N/D' && fPt !== formatarDataPt(pRaw)) acc.push({ label, value: fPt });
    return acc;
  }, []);
}

export function temDatasFinalidadeDivergentes(prod?: DatasHomologacaoProdutoLike | null, fin?: DatasFinalidadeLike | null): boolean {
  return resolverPrazosDivergentesFinalidade(prod, fin).length > 0;
}
