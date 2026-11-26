import React from 'react';
import { formatPtCalc } from './ppp-calculos.helper';
import { buildDensidadeSvgUrl, type DensidadeEppoOption } from './ppp-densidade.data';

interface PppDensidadeSelectorProps {
  readonly options: readonly DensidadeEppoOption[];
  readonly selectedId: string | null;
  readonly onSelect: (option: DensidadeEppoOption) => void;
}

export const PppDensidadeSelector: React.FC<PppDensidadeSelectorProps> = ({
  options,
  selectedId,
  onSelect,
}) => {
  if (options.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-[#114037]">Densidade Foliar da Copa *</span>
        <span className="text-[11px] font-medium text-slate-500">
          {selectedId ? 'Selecionada' : 'Escolha 1 opção visual'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {options.map((opt) => {
          const active = selectedId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(opt)}
              className={`flex min-h-[116px] flex-col justify-between rounded-2xl border p-2.5 text-left transition cursor-pointer ${
                active
                  ? 'border-[#114037] bg-emerald-50 ring-2 ring-[#114037]/20 shadow-xs'
                  : 'border-slate-200 bg-white hover:border-[#1D734B] hover:bg-emerald-50/30'
              }`}
            >
              <div className="flex w-full items-center justify-center rounded-xl bg-slate-50 p-1">
                <img
                  src={buildDensidadeSvgUrl(opt.svg)}
                  alt={`${opt.label} (${formatPtCalc(opt.indice, 2)})`}
                  className="h-16 w-full object-contain"
                />
              </div>
              <div className="mt-2 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-[#114037] leading-tight">{opt.label}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                    active ? 'bg-[#114037] text-white' : 'bg-emerald-100 text-[#114037]'
                  }`}>
                    {formatPtCalc(opt.indice, 2)}
                  </span>
                </div>
                <p className="text-[10px] leading-snug text-slate-600">{opt.descricao}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
