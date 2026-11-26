// src/features/application-efficiency/EfficiencyStepGranulometryTable.tsx
// Passo 3 do Estúdio Eficiência da Aplicação: Tabela Granulométrica Completa (#1..#12 + D1E/D1D) & Balanço (<= 165 LOC)

import React from 'react';
import type { ApplicationEfficiencyCollector } from './application-efficiency.types.ts';
import type { NozzleHydraulicPrior } from './nozzle-hydraulic-priors.helper.ts';
import {
  classifyDropletSizePt, computeVerticalSymmetrySummary, type TargetSchemeMode
} from './target-scheme.positions.ts';
import { CollectorMetricsDetailGrid } from './CollectorMetricsDetailGrid.tsx';

export interface EfficiencyStepGranulometryTableProps {
  mode: TargetSchemeMode;
  collectors: readonly ApplicationEfficiencyCollector[];
  selectedIndex: number;
  activePrior: NozzleHydraulicPrior | null;
  onSelectIndex: (index: number) => void;
  onUpdateCollector: (index: number, patch: Partial<ApplicationEfficiencyCollector>) => void;
}

const fmt = (v: number | null | undefined, dec = 1, suffix = ''): string =>
  typeof v === 'number' && Number.isFinite(v) ? `${v.toFixed(dec).replace('.', ',')}${suffix}` : '—';

export const EfficiencyStepGranulometryTable: React.FC<EfficiencyStepGranulometryTableProps> = ({
  mode, collectors, selectedIndex, activePrior, onSelectIndex, onUpdateCollector
}) => {
  const sym = mode === 'vertical_12' ? computeVerticalSymmetrySummary(collectors) : null;

  return (
    <div className="space-y-4">
      {sym && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
            <span className="text-[10px] font-bold text-slate-600 block">Árvore Esquerda</span>
            <strong className="font-mono text-sm text-[#114037]">{fmt(sym.leftAvgCovPct, 1, '%')}</strong>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
            <span className="text-[10px] font-bold text-slate-600 block">Árvore Direita</span>
            <strong className="font-mono text-sm text-[#114037]">{fmt(sym.rightAvgCovPct, 1, '%')}</strong>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-600 block">Ext. / Int. (Penetração)</span>
            <strong className="font-mono text-sm text-[#114037]">{fmt(sym.exteriorAvgCovPct, 1, '%')} / {fmt(sym.interiorAvgCovPct, 1, '%')}</strong>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="text-[10px] font-bold text-amber-900 block">Perda Solo D1E (Esq.)</span>
            <strong className="font-mono text-sm text-amber-950">{fmt(sym.driftLeftCovPct, 1, '%')}</strong>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="text-[10px] font-bold text-amber-900 block">Perda Solo D1D (Dir.)</span>
            <strong className="font-mono text-sm text-amber-950">{fmt(sym.driftRightCovPct, 1, '%')}</strong>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-left border-collapse text-[11px] min-w-[780px]">
          <thead>
            <tr className="bg-[#114037] text-white text-[10px] uppercase tracking-wider">
              <th className="px-2.5 py-2 font-black">Pos.</th>
              <th className="px-2 py-2 font-black">Cob. %</th>
              <th className="px-2 py-2 font-black">imp/cm²</th>
              <th className="px-2 py-2 font-black">Dv10</th>
              <th className="px-2 py-2 font-black">Dv50</th>
              <th className="px-2 py-2 font-black">Dv90</th>
              <th className="px-2 py-2 font-black">DMN</th>
              <th className="px-2 py-2 font-black">Ampl. Rel.</th>
              <th className="px-2 py-2 font-black">Disp.</th>
              <th className="px-2 py-2 font-black">Classe BCPC/ASABE</th>
              <th className="px-2 py-2 font-black">Vol. (L/ha)</th>
              <th className="px-2 py-2 font-black">Deriva %</th>
            </tr>
          </thead>
          <tbody>
            {collectors.map((c) => {
              const isSel = c.index === selectedIndex;
              const code = c.positionCode ?? String(c.index).padStart(2, '0');
              const cls = c.dropletClassPt ?? classifyDropletSizePt(c.dmvUm) ?? '—';
              const isDrift = code === 'D1E' || code === 'D1D';
              return (
                <tr
                  key={c.index}
                  onClick={() => onSelectIndex(c.index)}
                  className={`border-t border-slate-100 cursor-pointer transition-colors ${isSel ? 'bg-emerald-50/90 font-bold' : isDrift ? 'bg-amber-50/40 hover:bg-amber-50' : 'hover:bg-slate-50'}`}
                >
                  <td className="px-2.5 py-2 font-mono font-black text-[#114037] whitespace-nowrap">{isDrift ? code : `#${c.index}`}</td>
                  <td className="px-2 py-2 font-mono">{fmt(c.coberturaPct, 1, '%')}</td>
                  <td className="px-2 py-2 font-mono">{Math.round(c.densidadeGotasCm2)}</td>
                  <td className="px-2 py-2 font-mono">{fmt(c.dv01Um, 0)}</td>
                  <td className="px-2 py-2 font-mono font-bold text-[#114037]">{fmt(c.dmvUm, 0)}</td>
                  <td className="px-2 py-2 font-mono">{fmt(c.dv09Um, 0)}</td>
                  <td className="px-2 py-2 font-mono">{fmt(c.dmnUm, 0)}</td>
                  <td className="px-2 py-2 font-mono">{fmt(c.amplitudeRelativa, 2)}</td>
                  <td className="px-2 py-2 font-mono">{fmt(c.coeficienteDispersao, 2)}</td>
                  <td className="px-2 py-2 font-semibold">{cls}</td>
                  <td className="px-2 py-2 font-mono">{fmt(c.volumeDepositadoLHa, 1)}</td>
                  <td className="px-2 py-2 font-mono">{fmt(c.riscoDerivaPct, 1, '%')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <CollectorMetricsDetailGrid
        mode={mode}
        collectors={collectors}
        selectedIndex={selectedIndex}
        activePrior={activePrior}
        onSelectIndex={onSelectIndex}
        onUpdateCollector={onUpdateCollector}
      />
    </div>
  );
};
