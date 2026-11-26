import type { ResultadoCompatibilidadeCalda } from '../../lib/database/ppp-compatibility.engine.ts';
import type { DimensaoIdentidadeProduto, EstadoSifito } from '../../lib/models/identidade-core.schema.ts';
import type { SifitoFiltroEstado } from './ppp-cascade.helper.ts';
import { getFormulacaoDescricao } from './ppp-terminologia-legivel.helper.ts';

export type DgavEstadoContexto = 'PRODUTO' | 'FINALIDADE';

export interface BannerThemeClasses {
  readonly cardClass: string;
  readonly metricBoxClass: string;
  readonly metricLabelClass: string;
  readonly chipClass: string;
  readonly bloqueiaAcao: boolean;
}

export interface EstadoVisualSemantica {
  readonly estado: EstadoSifito;
  readonly cardClass: string;
  readonly badgeClass: string;
  readonly label: string;
  readonly tooltip: string;
  readonly bannerTheme: BannerThemeClasses;
}

const TOOLTIPS_DGAV: Readonly<Record<EstadoSifito, string>> = {
  EM_VIGOR: 'Autorização Válida — Comercialização e utilização autorizadas em vigor.',
  CANCELADA_VENDA_PERMITIDA: 'Autorização Cancelada — Venda e Uso Permitidos (comercialização e utilização permitidas até às datas limite legais).',
  CANCELADA_USO_PERMITIDO: 'Autorização Cancelada — Venda Interdita e Uso Permitido (venda proibida; permitida apenas a utilização de existências até à data limite).',
  CANCELADA_INTERDITA: 'Autorização Cancelada — Venda e Uso Interditos (comercialização e utilização totalmente proibidas).',
};

export function getEstadoVisualSemantica(
  estado?: EstadoSifito,
  contexto: DgavEstadoContexto = 'PRODUTO',
): EstadoVisualSemantica {
  const eff: EstadoSifito = estado ?? 'EM_VIGOR';
  const tooltip = TOOLTIPS_DGAV[eff];
  if (eff === 'CANCELADA_VENDA_PERMITIDA') {
    return {
      estado: eff, tooltip, label: 'Venda Permitida',
      cardClass: 'bg-amber-50/50 border-amber-200 hover:border-amber-300',
      badgeClass: 'border-amber-300 bg-amber-100 text-amber-950',
      bannerTheme: { cardClass: 'bg-amber-400 border border-amber-500 text-slate-950', metricBoxClass: 'bg-slate-950/10', metricLabelClass: 'text-slate-800', chipClass: 'bg-slate-950/15 text-slate-950', bloqueiaAcao: false },
    };
  }
  if (eff === 'CANCELADA_USO_PERMITIDO') {
    return {
      estado: eff, tooltip, label: 'Uso Permitido',
      cardClass: 'bg-orange-50/50 border-orange-200 hover:border-orange-300',
      badgeClass: 'border-orange-300 bg-orange-100 text-orange-950',
      bannerTheme: { cardClass: 'bg-orange-600 border border-orange-700 text-white', metricBoxClass: 'bg-white/10', metricLabelClass: 'text-orange-100', chipClass: 'bg-white/15 text-white', bloqueiaAcao: false },
    };
  }
  if (eff === 'CANCELADA_INTERDITA') {
    return {
      estado: eff, tooltip, label: 'Uso Interdito',
      cardClass: 'bg-rose-50/50 border-rose-200 hover:border-rose-300',
      badgeClass: 'border-rose-300 bg-rose-100 text-rose-900',
      bannerTheme: { cardClass: 'bg-red-700 border border-red-800 text-white', metricBoxClass: 'bg-white/10', metricLabelClass: 'text-red-100', chipClass: 'bg-white/15 text-white', bloqueiaAcao: true },
    };
  }
  return {
    estado: eff, tooltip, label: contexto === 'FINALIDADE' ? 'Finalidade Autorizada' : 'Autorização Válida',
    cardClass: 'bg-emerald-50/45 border-emerald-200 hover:border-emerald-300',
    badgeClass: 'border-emerald-300 bg-emerald-100 text-[#114037]',
    bannerTheme: { cardClass: 'bg-[#123c2b] border border-emerald-800 text-white', metricBoxClass: 'bg-white/10', metricLabelClass: 'text-emerald-200', chipClass: 'bg-white/15 text-white', bloqueiaAcao: false },
  };
}

export function resolverEstadoBannerEBadge(opts: {
  readonly produtoEstado?: EstadoSifito;
  readonly prescricaoEstado?: EstadoSifito;
  readonly hasCombinacaoEspecifica: boolean;
  readonly filtroSifito: SifitoFiltroEstado;
}) {
  const { produtoEstado, prescricaoEstado, hasCombinacaoEspecifica, filtroSifito } = opts;
  if (hasCombinacaoEspecifica && prescricaoEstado) {
    return { estadoEfetivo: prescricaoEstado, contexto: 'FINALIDADE' as DgavEstadoContexto, visual: getEstadoVisualSemantica(prescricaoEstado, 'FINALIDADE') };
  }
  if (filtroSifito !== 'EM_VIGOR' && prescricaoEstado) {
    return { estadoEfetivo: prescricaoEstado, contexto: 'FINALIDADE' as DgavEstadoContexto, visual: getEstadoVisualSemantica(prescricaoEstado, 'FINALIDADE') };
  }
  const prodEff: EstadoSifito = produtoEstado ?? (filtroSifito === 'CANCELADAS_TODAS' ? 'CANCELADA_VENDA_PERMITIDA' : 'EM_VIGOR');
  return { estadoEfetivo: prodEff, contexto: 'PRODUTO' as DgavEstadoContexto, visual: getEstadoVisualSemantica(prodEff, 'PRODUTO') };
}

export type FuncaoBioprotecaoLabel = 'Bioproteção' | 'Bioestimulante' | 'Substância de Base' | 'Condicionador de Calda';

export function resolverFuncaoAgronomicaBioprotecao(produto: DimensaoIdentidadeProduto): FuncaoBioprotecaoLabel {
  const texto = `${produto.nome_comercial} ${produto.ambito_utilizacao ?? ''} ${produto.categoria_fitossanitaria ?? ''}`;
  if (/condicionador|adjuvante|umectante|corretor\s+de\s+ph/i.test(texto)) return 'Condicionador de Calda';
  if (/subst[aâ]ncia\s+de\s+base|reg\.\s*\(ue\)\s*462\/2014/i.test(texto)) return 'Substância de Base';
  if (/bioestimulante|biofertilizante|bioativador|vigor|amino[aá]cidos/i.test(texto)) return 'Bioestimulante';
  return 'Bioproteção';
}

export function correspondeFiltroBioprotecao(produto: DimensaoIdentidadeProduto, pill: string): boolean {
  if (!pill || pill === 'Todos') return true;
  const texto = `${produto.nome_comercial} ${produto.ambito_utilizacao ?? ''} ${produto.categoria_fitossanitaria ?? ''} ${(produto.distintivos_complementares ?? []).join(' ')}`;
  if (pill === 'Condicionadores de Calda') return /condicionador|adjuvante|umectante|corretor\s+de\s+ph/i.test(texto);
  if (pill === 'Substâncias de Base') return /subst[aâ]ncia\s+de\s+base|caulino|quitosano|equisetum|cavalinha|lecitina/i.test(texto);
  if (pill === 'Bioestimulação & Nutrição') return /bioestimul|biofertilizante|bioativador|amino[aá]cidos|sil[íi]cio|fisiol[óo]gic/i.test(texto);
  if (pill === 'Bioproteção & Defesas') return /bioprote[cç][aã]o|barreira|bot[aâ]nica|contacto|defesa|protetor\s+f[íi]sico|repel[êe]ncia/i.test(texto);
  return true;
}

export function resolverFormulacaoCanonicoTab2(produto: DimensaoIdentidadeProduto, mistura?: ResultadoCompatibilidadeCalda | null) {
  const itemWales = mistura?.ordem_wales[0]?.formulacao;
  const fallbackWales = itemWales && itemWales !== 'OUTRO' ? itemWales : undefined;
  return getFormulacaoDescricao(produto.tipo_formulacao_gifap ?? produto.tipo_formulacao ?? fallbackWales);
}
