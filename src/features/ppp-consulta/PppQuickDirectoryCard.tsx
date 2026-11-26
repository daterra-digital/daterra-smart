import React, { useEffect, useMemo, useState } from 'react';
import { Bug, ChevronLeft, ChevronRight, Filter, Sprout } from 'lucide-react';
import type { SifitoFiltroEstado } from './ppp-cascade.helper';
import type { PppCatalogoModo } from './ppp-catalog-loader.helper';
import {
  CULTURA_PILLS, filtrarCulturasDiretorio, filtrarInimigosDiretorio,
  getQuickFilterPillsForCatalog, INIMIGO_PILLS, paginarItens, prepararCulturasComGrupo,
} from './ppp-directory.helper';
import type { FunnelEntryMode, PrecomputedFunnelIndex } from './ppp-funnel-search.helper';
import { getInimigoCategoriaBadgeClass } from './ppp-inimigo-taxonomia.helper';

interface PppQuickDirectoryCardProps {
  readonly mode: FunnelEntryMode; readonly catalogoModo: PppCatalogoModo;
  readonly filtroSifito: SifitoFiltroEstado; readonly onChangeFiltroSifito: (f: SifitoFiltroEstado) => void;
  readonly selectedPill: string; readonly onSelectPill: (pill: string) => void;
  readonly funnelIndex: PrecomputedFunnelIndex; readonly searchQuery: string;
  readonly onSelectCultura: (culturaKey: string) => void; readonly onSelectInimigo: (inimigoKey: string) => void;
}

const PaginationFooter: React.FC<{ page: number; totalPages: number; onPage: (p: number) => void }> = ({ page, totalPages, onPage }) => {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-slate-200 pt-3">
      <button type="button" disabled={page <= 1} onClick={() => onPage(Math.max(1, page - 1))} className="touch-target inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 disabled:opacity-40 hover:border-[#1D734B] cursor-pointer disabled:cursor-not-allowed">
        <ChevronLeft className="h-4 w-4" strokeWidth={1.75} /> Anterior
      </button>
      <span className="font-mono text-xs font-bold text-slate-700">{page} / {totalPages}</span>
      <button type="button" disabled={page >= totalPages} onClick={() => onPage(Math.min(totalPages, page + 1))} className="touch-target inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 disabled:opacity-40 hover:border-[#1D734B] cursor-pointer disabled:cursor-not-allowed">
        Seguinte <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
      </button>
    </div>
  );
};

export const PppQuickDirectoryCard: React.FC<PppQuickDirectoryCardProps> = ({
  mode, catalogoModo, filtroSifito, onChangeFiltroSifito, selectedPill, onSelectPill,
  funnelIndex, searchQuery, onSelectCultura, onSelectInimigo,
}) => {
  const [culturaPill, setCulturaPill] = useState('Todos');
  const [inimigoPill, setInimigoPill] = useState('Todos');
  const [page, setPage] = useState(1);

  useEffect(() => { setPage(1); }, [mode, catalogoModo, culturaPill, inimigoPill, searchQuery]);
  useEffect(() => { setCulturaPill('Todos'); setInimigoPill('Todos'); }, [catalogoModo]);

  const culturasComGrupo = useMemo(() => prepararCulturasComGrupo(funnelIndex.culturas), [funnelIndex.culturas]);
  const culturasFiltradas = useMemo(() => filtrarCulturasDiretorio(culturasComGrupo, culturaPill, searchQuery), [culturasComGrupo, culturaPill, searchQuery]);
  const inimigosFiltrados = useMemo(() => filtrarInimigosDiretorio(funnelIndex.inimigos, inimigoPill, searchQuery), [funnelIndex.inimigos, inimigoPill, searchQuery]);

  if (mode === 'produto') {
    const pills = getQuickFilterPillsForCatalog(catalogoModo);
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#114037]">
            <Filter className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> Filtrar por Função Agronómica
          </p>
          {catalogoModo === 'SIFITO' && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
              <button type="button" onClick={() => onChangeFiltroSifito('EM_VIGOR')} className={`min-h-[36px] rounded-lg px-2.5 py-1 cursor-pointer ${filtroSifito === 'EM_VIGOR' ? 'bg-[#114037] text-white' : 'text-slate-700'}`}>Autorização Válida</button>
              <button type="button" onClick={() => onChangeFiltroSifito('CANCELADAS_TODAS')} className={`min-h-[36px] rounded-lg px-2.5 py-1 cursor-pointer ${filtroSifito !== 'EM_VIGOR' ? 'bg-amber-600 text-white' : 'text-slate-700'}`}>Autorização Cancelada</button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {pills.map((pill) => (
            <button key={pill} type="button" onClick={() => onSelectPill(pill)} className={`min-h-[40px] rounded-full border px-3 py-1 text-xs font-bold transition cursor-pointer ${selectedPill === pill ? 'border-[#114037] bg-[#114037] text-white' : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#1D734B]'}`}>{pill}</button>
          ))}
        </div>
      </section>
    );
  }

  if (mode === 'cultura') {
    const pag = paginarItens(culturasFiltradas, page);
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#114037]"><Sprout className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />{pag.total} {pag.total === 1 ? 'cultura encontrada' : 'culturas encontradas'}</h2>
          {pag.totalPages > 1 && <span className="font-mono text-xs font-semibold text-slate-600">Página {pag.page} de {pag.totalPages}</span>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CULTURA_PILLS.map((pill) => (
            <button key={pill} type="button" onClick={() => setCulturaPill(pill)} className={`min-h-[40px] rounded-full border px-3 py-1 text-xs font-bold cursor-pointer ${culturaPill === pill ? 'border-[#114037] bg-[#114037] text-white' : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#1D734B]'}`}>{pill}</button>
          ))}
        </div>
        {pag.items.length === 0 ? <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">Sem culturas correspondentes aos critérios selecionados.</p> : (
          <ul className="space-y-2">
            {pag.items.map((c) => (
              <li key={c.key}>
                <button type="button" onClick={() => onSelectCultura(c.key)} className="flex min-h-[52px] w-full flex-col gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/45 px-4 py-2.5 text-left transition hover:border-emerald-300 sm:flex-row sm:items-center sm:justify-between cursor-pointer">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-[#114037]">{c.nomeComum}</p>
                    {c.nomeCientifico && <p className="truncate text-xs italic text-slate-600">{c.nomeCientifico}</p>}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-xs">
                    <span className="whitespace-nowrap rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-[#114037]">{c.grupo}</span>
                    <span className="whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">{c.totalInimigos} inimigos</span>
                    <span className="whitespace-nowrap rounded-md border border-emerald-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#114037]">{c.totalProdutos} produtos</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        <PaginationFooter page={pag.page} totalPages={pag.totalPages} onPage={setPage} />
      </section>
    );
  }

  const pag = paginarItens(inimigosFiltrados, page);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#114037]"><Bug className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />{pag.total} {pag.total === 1 ? 'inimigo cultural encontrado' : 'inimigos culturais encontrados'}</h2>
        {pag.totalPages > 1 && <span className="font-mono text-xs font-semibold text-slate-600">Página {pag.page} de {pag.totalPages}</span>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {INIMIGO_PILLS.map((pill) => (
          <button key={pill} type="button" onClick={() => setInimigoPill(pill)} className={`min-h-[40px] rounded-full border px-3 py-1 text-xs font-bold cursor-pointer ${inimigoPill === pill ? 'border-[#114037] bg-[#114037] text-white' : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#1D734B]'}`}>{pill}</button>
        ))}
      </div>
      {pag.items.length === 0 ? <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">Sem inimigos culturais correspondentes aos critérios selecionados.</p> : (
        <ul className="space-y-2">
          {pag.items.map((i) => (
            <li key={i.key}>
              <button type="button" onClick={() => onSelectInimigo(i.key)} className="flex min-h-[52px] w-full flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-left transition hover:border-[#1D734B] hover:bg-emerald-50/40 sm:flex-row sm:items-center sm:justify-between cursor-pointer">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-[#114037]">{i.nomeComum}</p>
                  {i.nomeCientifico && <p className="truncate text-xs italic text-slate-600">{i.nomeCientifico}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-xs">
                  <span className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getInimigoCategoriaBadgeClass(i.categoriaSemantica)}`}>{i.categoriaSemantica}</span>
                  <span className="whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">{i.totalCulturas} culturas</span>
                  <span className="whitespace-nowrap rounded-md border border-emerald-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#114037]">{i.totalProdutos} produtos</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
      <PaginationFooter page={pag.page} totalPages={pag.totalPages} onPage={setPage} />
    </section>
  );
};
