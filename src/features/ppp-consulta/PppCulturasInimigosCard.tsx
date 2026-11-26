import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search, Sprout, X } from 'lucide-react';
import { CULTURAS_GRUPO_PAGE_SIZE, type GrupoCulturaAgronomico } from './ppp-culturas-grupos.helper';
import {
  filtrarCulturasInimigos,
  paginarCulturasInimigos,
  type GrupoCulturasInimigos,
} from './ppp-culturas-inimigos.helper';
import type { GuiaTopicId } from './ppp-guia-topics';
import { PppInfoCardWrapper } from './PppInfoCardWrapper';

interface PppCulturasInimigosCardProps {
  readonly apv: string;
  readonly grupos: readonly GrupoCulturasInimigos[];
  readonly selectedEppo?: string;
  readonly selectedInimigo?: string;
  readonly onSelectFinalidade?: (culturaKey: string, inimigoKey: string) => void;
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
}

export const PppCulturasInimigosCard: React.FC<PppCulturasInimigosCardProps> = ({
  apv,
  grupos,
  selectedEppo,
  selectedInimigo,
  onSelectFinalidade,
  onOpenGuia,
}) => {
  const [grupoAtivo, setGrupoAtivo] = useState<GrupoCulturaAgronomico | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setGrupoAtivo(null);
    setQuery('');
    setPage(1);
  }, [apv]);

  const totalCulturas = useMemo(() => grupos.reduce((acc, g) => acc + g.culturas.length, 0), [grupos]);
  const filtradas = useMemo(() => filtrarCulturasInimigos(grupos, grupoAtivo, query), [grupos, grupoAtivo, query]);
  const pag = useMemo(() => paginarCulturasInimigos(filtradas, page, CULTURAS_GRUPO_PAGE_SIZE), [filtradas, page]);
  const isPanelVisible = grupoAtivo !== null || query.trim().length > 0;

  const handleToggleGrupo = (grupo: GrupoCulturaAgronomico) => {
    setGrupoAtivo((prev) => (prev === grupo ? null : grupo));
    setPage(1);
  };

  return (
    <PppInfoCardWrapper
      title="Culturas e Inimigos Homologados"
      summary="Agrupamento por cultura com doses e prazos por finalidade."
      topicId="DOSES_EPPO_3D"
      onOpenGuia={onOpenGuia}
      icon={<Sprout className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} aria-hidden="true" />}
      badge={<span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#114037]">{totalCulturas} {totalCulturas === 1 ? 'cultura' : 'culturas'}</span>}
    >
      <div className="space-y-3">
        <div className="flex h-10 box-border overflow-hidden items-center gap-2 rounded-full border border-slate-200 bg-white pl-3.5 pr-1 focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-700/15">
          <Search className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} aria-hidden="true" />
          <input
            type="text" inputMode="search" value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Pesquisar cultura ou inimigo cultural..." aria-label="Pesquisar cultura ou inimigo cultural"
            className="w-full min-w-0 bg-transparent text-xs leading-5 text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button" onClick={() => { setQuery(''); setPage(1); }}
            aria-label="Limpar pesquisa de cultura e inimigo" tabIndex={query.length > 0 ? 0 : -1} aria-hidden={query.length === 0}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 ${query.length > 0 ? 'cursor-pointer' : 'invisible pointer-events-none'}`}
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {grupos.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {grupos.map((g) => {
              const active = grupoAtivo === g.grupo;
              return (
                <button
                  key={g.grupo} type="button" aria-expanded={active} onClick={() => handleToggleGrupo(g.grupo)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold tabular-nums transition cursor-pointer ${active ? 'border-[#114037] bg-[#114037] text-white shadow-xs' : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#1D734B] hover:bg-emerald-50/60'}`}
                >
                  <span>{g.grupo} ({g.culturas.length})</span>
                  {active ? <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" /> : <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500">Sem culturas e inimigos registados neste estado de finalidade.</p>
        )}

        {isPanelVisible && (
          <div className="space-y-3 rounded-xl border border-emerald-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#114037]">
                {grupoAtivo ? `${grupoAtivo}` : 'Resultados em todos os grupos'}
              </span>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-600">
                {pag.total === 0 ? '0 culturas' : `${pag.start}–${pag.end} de ${pag.total} culturas`}
              </span>
            </div>

            {pag.items.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-500">
                Nenhuma combinação cultura + inimigo encontrada para este critério.
              </p>
            ) : (
              <div className="space-y-3">
                {pag.items.map((cult) => (
                  <div key={cult.culturaKey} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <h4 className="text-xs font-extrabold text-[#114037]">{cult.culturaLabel}</h4>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-slate-600">
                        {cult.combinacoes.length} {cult.combinacoes.length === 1 ? 'finalidade' : 'finalidades'}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {cult.combinacoes.map((comb) => {
                        const isActive = selectedEppo === comb.culturaKey && selectedInimigo === comb.inimigoKey;
                        return (
                          <button
                            key={comb.id}
                            type="button"
                            onClick={() => onSelectFinalidade?.(comb.culturaKey, comb.inimigoKey)}
                            className={`w-full min-h-[44px] rounded-xl border p-2.5 text-left transition cursor-pointer ${isActive ? 'border-[#114037] bg-emerald-50 ring-1 ring-[#114037]' : 'border-slate-200 bg-slate-50/70 hover:border-[#1D734B] hover:bg-emerald-50/40'}`}
                          >
                            <p className="text-xs font-bold text-slate-900">{cult.culturaLabel} → {comb.inimigoLabel}</p>
                            <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
                              <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Dose Autorizada</p>
                                <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-slate-900">{comb.doseAutorizada}</p>
                              </div>
                              <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Concentração</p>
                                <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-slate-900">{comb.concentracao}</p>
                              </div>
                              <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Volume de Calda</p>
                                <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-slate-900">{comb.volumeCalda}</p>
                              </div>
                              <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Intervalo de Segurança</p>
                                <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-slate-900">{comb.intervaloSeguranca}</p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {pag.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                <button type="button" disabled={pag.page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-40 hover:border-[#1D734B] cursor-pointer disabled:cursor-not-allowed">
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Anterior
                </button>
                <span className="font-mono text-xs font-bold tabular-nums text-slate-700">{pag.page} / {pag.totalPages}</span>
                <button type="button" disabled={pag.page >= pag.totalPages} onClick={() => setPage((p) => Math.min(pag.totalPages, p + 1))} className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-40 hover:border-[#1D734B] cursor-pointer disabled:cursor-not-allowed">
                  Seguinte <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </PppInfoCardWrapper>
  );
};
