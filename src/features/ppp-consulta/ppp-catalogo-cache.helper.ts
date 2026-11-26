import type { DimensaoIdentidadeProduto, EstadoSifito } from '../../lib/models/identidade-core.schema.ts';
import { filtrarPrescricoesCascata, resolverProdutosListaModo, type SifitoFiltroEstado, type TaxonOption } from './ppp-cascade.helper.ts';
import { buildFunnelSearchIndex, type PrecomputedFunnelIndex } from './ppp-funnel-search.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed.ts';
import { buildProdutosSearchIndex, type PrecomputedProdutoSearchIndex, type ProdutoListaItem } from './ppp-search.helper.ts';

export interface CatalogoPrecomputadoBundle {
  readonly prescricoes: readonly PrescricaoFitofarmaceuticaSeed[];
  readonly baseLista: readonly ProdutoListaItem[];
  readonly prodIndex: PrecomputedProdutoSearchIndex;
  readonly funnelIndex: PrecomputedFunnelIndex;
}

const RANK_CANC: Record<string, number> = { CANCELADA_VENDA_PERMITIDA: 3, CANCELADA_USO_PERMITIDO: 2, CANCELADA_INTERDITA: 1 };

function resolverEstadoCanceladoLista(apv: string, prodEstado: EstadoSifito | undefined, prescPorEstado: readonly PrescricaoFitofarmaceuticaSeed[]): EstadoSifito {
  let melhor: EstadoSifito | null = null;
  for (const pr of prescPorEstado) {
    if (pr.apv_acm !== apv) continue;
    const st = pr.estado_sifito ?? 'CANCELADA_INTERDITA';
    if (!melhor || (RANK_CANC[st] ?? 0) > (RANK_CANC[melhor] ?? 0)) melhor = st;
  }
  if (melhor && melhor !== 'EM_VIGOR') return melhor;
  return prodEstado && prodEstado !== 'EM_VIGOR' ? prodEstado : 'CANCELADA_VENDA_PERMITIDA';
}

export function buildCatalogoPrecomputadoBundle(
  produtos: readonly DimensaoIdentidadeProduto[],
  prescricoes: readonly PrescricaoFitofarmaceuticaSeed[],
  filtroSifito: SifitoFiltroEstado,
  culturasMap: ReadonlyMap<string, TaxonOption>,
  inimigosMap: ReadonlyMap<string, TaxonOption>,
): CatalogoPrecomputadoBundle {
  const prescPorEstado = filtrarPrescricoesCascata(prescricoes, 'PT', filtroSifito);
  const rawLista = resolverProdutosListaModo(prescPorEstado, 'ALL', 'ALL', produtos, culturasMap, inimigosMap);
  const baseLista = filtroSifito === 'EM_VIGOR'
    ? rawLista
    : rawLista.map((item) => ({
        ...item,
        produto: Object.assign({}, item.produto, { estado_efetivo: resolverEstadoCanceladoLista(item.produto.apv_acm, item.produto.estado_sifito, prescPorEstado) }),
      }));
  const prodIndex = buildProdutosSearchIndex(baseLista, prescPorEstado, culturasMap, inimigosMap);
  const funnelIndex = buildFunnelSearchIndex(prescPorEstado, produtos, culturasMap, inimigosMap);
  return { prescricoes: prescPorEstado, baseLista, prodIndex, funnelIndex };
}
