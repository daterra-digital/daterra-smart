import React from 'react';
import { Bug, FlaskRound, Sprout } from 'lucide-react';
import { ALL_OPTION_ID } from './ppp-cascade.helper';
import type { FunnelEntryMode, SugestoesPreditivasCruzadas } from './ppp-funnel-search.helper';

interface PppPredictivePanelProps {
  readonly query: string;
  readonly entryMode: FunnelEntryMode;
  readonly sugestoes: SugestoesPreditivasCruzadas;
  readonly onSelectFunilContexto: (eppo: string, inimigo: string, apv?: string) => void;
}

export const PppPredictivePanel: React.FC<PppPredictivePanelProps> = ({
  query, entryMode, sugestoes, onSelectFunilContexto,
}) => {
  if (query.trim().length < 2) return null;
  const hasAny = sugestoes.culturas.length > 0 || sugestoes.inimigos.length > 0 || sugestoes.produtos.length > 0;
  if (!hasAny) return null;

  const cultSection = sugestoes.culturas.length > 0 && (
    <div key="culturas" className="space-y-2">
      <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#114037]">
        <Sprout className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> Culturas &amp; Top 5 Inimigos Culturais
      </p>
      {sugestoes.culturas.map((c) => (
        <div key={c.key} className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => onSelectFunilContexto(c.key, ALL_OPTION_ID, ALL_OPTION_ID)} className="text-left text-xs font-extrabold text-[#114037] hover:underline cursor-pointer">
              {c.label} ({c.totalProdutos} produtos)
            </button>
            <button type="button" onClick={() => onSelectFunilContexto(c.key, ALL_OPTION_ID, ALL_OPTION_ID)} className="rounded-lg bg-[#114037] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#1D734B] cursor-pointer">
              Abrir Cultura
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {c.topInimigos.map((inim) => (
              <button key={inim.key} type="button" onClick={() => onSelectFunilContexto(c.key, inim.key, ALL_OPTION_ID)} className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#114037] hover:bg-emerald-100 cursor-pointer">
                <span>{inim.label}</span>
                <span className="font-mono text-[10px] text-emerald-800">({inim.count})</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  const inimSection = sugestoes.inimigos.length > 0 && (
    <div key="inimigos" className="space-y-2">
      <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#114037]">
        <Bug className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> Inimigos Culturais &amp; Top 5 Culturas Afetadas
      </p>
      {sugestoes.inimigos.map((i) => (
        <div key={i.key} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => onSelectFunilContexto(ALL_OPTION_ID, i.key, ALL_OPTION_ID)} className="text-left text-xs font-extrabold text-[#114037] hover:underline cursor-pointer">
              {i.label} ({i.totalProdutos} produtos)
            </button>
            <button type="button" onClick={() => onSelectFunilContexto(ALL_OPTION_ID, i.key, ALL_OPTION_ID)} className="rounded-lg bg-[#114037] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#1D734B] cursor-pointer">
              Abrir Inimigo
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {i.topCulturas.map((cult) => (
              <button key={cult.key} type="button" onClick={() => onSelectFunilContexto(cult.key, i.key, ALL_OPTION_ID)} className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:border-[#1D734B] hover:bg-emerald-50 cursor-pointer">
                <span>{cult.label}</span>
                <span className="font-mono text-[10px] text-emerald-800">({cult.count})</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  const prodSection = sugestoes.produtos.length > 0 && (
    <div key="produtos" className="space-y-2">
      <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#114037]">
        <FlaskRound className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> Produtos / Substâncias / FRAC · IRAC · HRAC
      </p>
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {sugestoes.produtos.map((p) => (
          <button key={p.apv_acm} type="button" onClick={() => onSelectFunilContexto(ALL_OPTION_ID, ALL_OPTION_ID, p.apv_acm)} className="flex min-h-[44px] flex-col justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-[#1D734B] hover:bg-emerald-50/50 cursor-pointer">
            <span className="text-xs font-extrabold text-[#114037]">{p.nome_comercial} <span className="font-mono text-[11px] text-slate-600">({p.apv_acm})</span></span>
            <span className="truncate text-[11px] text-slate-600">{p.substancias} · {p.moaTags[0] ?? ''}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const ordered = entryMode === 'cultura'
    ? [cultSection, inimSection, prodSection]
    : entryMode === 'inimigo'
      ? [inimSection, cultSection, prodSection]
      : [prodSection, cultSection, inimSection];

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white p-3 space-y-3 shadow-xs">
      {ordered}
    </div>
  );
};
