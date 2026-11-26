import React from 'react';
import { Home, Leaf, ShieldCheck } from 'lucide-react';
import type { PppCatalogoModo } from './ppp-catalog-loader.helper';

interface PppCatalogoSelectorBarProps {
  readonly catalogoModo: PppCatalogoModo;
  readonly onChangeCatalogoModo: (modo: PppCatalogoModo) => void;
  readonly counts: {
    readonly sifito: number;
    readonly bioprotecao: number;
    readonly usoNaoProfissional: number;
  };
}

export const PppCatalogoSelectorBar: React.FC<PppCatalogoSelectorBarProps> = ({
  catalogoModo,
  onChangeCatalogoModo,
  counts,
}) => (
  <section
    aria-label="Seleção de catálogo fitossanitário"
    className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs lg:flex-row lg:items-center lg:justify-between"
  >
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
      <button
        type="button"
        onClick={() => onChangeCatalogoModo('SIFITO')}
        aria-pressed={catalogoModo === 'SIFITO'}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
          catalogoModo === 'SIFITO'
            ? 'border-[#114037] bg-[#114037] text-white shadow-xs'
            : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#1D734B] hover:bg-emerald-50/50'
        }`}
      >
        <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="whitespace-nowrap">Fitofarmacêuticos Homologados</span>
        <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${catalogoModo === 'SIFITO' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-[#114037]'}`}>
          {counts.sifito}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onChangeCatalogoModo('BIOPROTECAO')}
        aria-pressed={catalogoModo === 'BIOPROTECAO'}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
          catalogoModo === 'BIOPROTECAO'
            ? 'border-[#114037] bg-[#114037] text-white shadow-xs'
            : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#1D734B] hover:bg-emerald-50/50'
        }`}
      >
        <Leaf className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="whitespace-nowrap">Bioproteção &amp; Bioestimulação</span>
        <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${catalogoModo === 'BIOPROTECAO' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-[#114037]'}`}>
          {counts.bioprotecao}
        </span>
      </button>
    </div>

    <button
      type="button"
      onClick={() => onChangeCatalogoModo(catalogoModo === 'USO_NAO_PROFISSIONAL' ? 'SIFITO' : 'USO_NAO_PROFISSIONAL')}
      aria-pressed={catalogoModo === 'USO_NAO_PROFISSIONAL'}
      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
        catalogoModo === 'USO_NAO_PROFISSIONAL'
          ? 'border-amber-600 bg-amber-100 text-amber-950'
          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-amber-400 hover:bg-amber-50/60'
      }`}
    >
      <Home className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span className="whitespace-nowrap">Uso Não Profissional</span>
      <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] text-slate-700 border border-slate-200">
        {counts.usoNaoProfissional}
      </span>
    </button>
  </section>
);
