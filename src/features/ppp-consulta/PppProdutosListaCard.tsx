import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import type { PppCatalogoModo } from './ppp-catalog-loader.helper';
import type { SifitoFiltroEstado } from './ppp-cascade.helper';
import { resolverEmpresaDistribuidora, type EmpresaDistribuidora } from './ppp-distribuidores.helper';
import { getEstadoVisualSemantica, resolverFuncaoAgronomicaBioprotecao } from './ppp-estado-visual.helper';
import type { ProdutoListaItem } from './ppp-search.helper';
import { formatNumeroRegisto, formatTipoProdutoBadgeLabel, getFormulacaoDescricao } from './ppp-terminologia-legivel.helper';
import { PppEstadoBadge } from './PppEstadoBadge';

interface PppProdutosListaCardProps {
  readonly produtos: readonly ProdutoListaItem[];
  readonly catalogoModo?: PppCatalogoModo;
  readonly filtroSifito?: SifitoFiltroEstado;
  readonly distribuidores?: readonly EmpresaDistribuidora[];
  readonly onSelectProduto: (apv: string) => void;
}

const PAGE_SIZE = 25;

function getHeadingCountLabel(count: number, modo: PppCatalogoModo): string {
  if (modo === 'BIOPROTECAO') return `${count} ${count === 1 ? 'solução encontrada' : 'soluções encontradas'}`;
  if (modo === 'USO_NAO_PROFISSIONAL') return `${count} ${count === 1 ? 'produto encontrado' : 'produtos encontrados'}`;
  return `${count} ${count === 1 ? 'produto homologado encontrado' : 'produtos homologados encontrados'}`;
}

export const PppProdutosListaCard: React.FC<PppProdutosListaCardProps> = ({
  produtos,
  catalogoModo = 'SIFITO',
  filtroSifito = 'EM_VIGOR',
  distribuidores,
  onSelectProduto,
}) => {
  const [page, setPage] = useState(1);

  useEffect(() => { setPage(1); }, [produtos, catalogoModo, filtroSifito]);

  const totalPages = Math.max(1, Math.ceil(produtos.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = produtos.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />
          <h2 className="text-sm font-extrabold text-[#114037]">{getHeadingCountLabel(produtos.length, catalogoModo)}</h2>
        </div>
        {totalPages > 1 && <span className="font-mono text-xs font-semibold text-slate-600">Página {safePage} de {totalPages}</span>}
      </div>

      {pageItems.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          {catalogoModo === 'BIOPROTECAO' ? 'Sem soluções encontradas para os critérios selecionados.' : 'Sem produtos correspondentes aos critérios selecionados.'}
        </p>
      ) : (
        <ul className="space-y-2">
          {pageItems.map(({ produto: p, tipoProduto, titular }) => {
            const registo = formatNumeroRegisto(p.apv_acm, p.tipo_autorizacao);
            const formulacao = getFormulacaoDescricao(p.tipo_formulacao_gifap ?? p.tipo_formulacao);
            const substancias = p.substancias_ativas.map((s) => s.substancia.nome_comum_iso).join(' + ') || 'N/D';
            const tipoLabel = catalogoModo === 'BIOPROTECAO' ? resolverFuncaoAgronomicaBioprotecao(p) : formatTipoProdutoBadgeLabel(tipoProduto, p.nome_comercial);
            const dist = resolverEmpresaDistribuidora(titular, distribuidores);
            const estadoLista = (itemEstado?: typeof p.estado_sifito) => (filtroSifito !== 'EM_VIGOR' && (!itemEstado || itemEstado === 'EM_VIGOR') ? 'CANCELADA_VENDA_PERMITIDA' : itemEstado);
            const estEfetivo = estadoLista((p as { readonly estado_efetivo?: typeof p.estado_sifito }).estado_efetivo ?? p.estado_sifito);
            const sem = getEstadoVisualSemantica(estEfetivo, 'PRODUTO');
            return (
              <li key={p.apv_acm}>
                <button type="button" onClick={() => onSelectProduto(p.apv_acm)} className={`flex min-h-[52px] w-full flex-col gap-2 rounded-2xl border px-4 py-2.5 text-left transition sm:flex-row sm:items-center sm:justify-between cursor-pointer ${sem.cardClass}`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-[#114037]">{p.nome_comercial}</p>
                    <p className="truncate text-xs text-slate-600">{substancias}</p>
                    <p className="truncate text-[11px] font-medium text-slate-500">
                      {dist.distribuidora ? `Distribuidora: ${dist.distribuidora.nome_comercial} · ` : ''}Detentora da Autorização: {dist.detentoraAutorizacao}
                    </p>
                    {(p.distintivos_complementares?.length ?? 0) > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {p.distintivos_complementares!.slice(0, 3).map((tag) => (
                          <span key={tag} className="whitespace-nowrap rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[10px] font-bold text-[#114037]">{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-xs">
                    <PppEstadoBadge estado={estEfetivo} contexto="PRODUTO" />
                    <span className="whitespace-nowrap shrink-0 rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#114037]">{tipoLabel}</span>
                    <span className="whitespace-nowrap shrink-0 rounded-md border border-emerald-200 bg-white px-2 py-0.5 font-mono font-bold tabular-nums text-[#114037]">{registo}</span>
                    <span className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700">{formulacao.textoCompleto}</span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-3">
          <button type="button" disabled={safePage <= 1} onClick={() => setPage((prev) => Math.max(1, prev - 1))} className="touch-target inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 disabled:opacity-40 hover:border-[#1D734B] cursor-pointer disabled:cursor-not-allowed">
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} /> Anterior
          </button>
          <span className="font-mono text-xs font-bold text-slate-700">{safePage} / {totalPages}</span>
          <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))} className="touch-target inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 disabled:opacity-40 hover:border-[#1D734B] cursor-pointer disabled:cursor-not-allowed">
            Seguinte <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </section>
  );
};
