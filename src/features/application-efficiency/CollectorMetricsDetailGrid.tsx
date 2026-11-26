// src/features/application-efficiency/CollectorMetricsDetailGrid.tsx
// Grelha dos 12 parâmetros granulométricos em PT-PT + gráfico consolidado por posição 01..12 e simetria Esq./Dir. (<= 190 LOC)

import React from 'react';
import { AlertTriangle, BarChart3 } from 'lucide-react';
import type { ApplicationEfficiencyCollector } from './application-efficiency.types.ts';
import {
  classifyDropletSizePt,
  computeVerticalSymmetrySummary,
  type TargetSchemeMode
} from './target-scheme.positions.ts';
import { compareMeasuredVsNozzlePrior, type NozzleHydraulicPrior } from './nozzle-hydraulic-priors.helper.ts';

export interface CollectorMetricsDetailGridProps {
  mode: TargetSchemeMode;
  collectors: readonly ApplicationEfficiencyCollector[];
  selectedIndex: number;
  activePrior: NozzleHydraulicPrior | null;
  onSelectIndex: (index: number) => void;
  onUpdateCollector: (index: number, patch: Partial<ApplicationEfficiencyCollector>) => void;
}

const fmtNum = (v: number | null | undefined, dec = 1, suffix = ''): string =>
  typeof v === 'number' && Number.isFinite(v) ? `${v.toFixed(dec).replace('.', ',')}${suffix}` : '—';

export const CollectorMetricsDetailGrid: React.FC<CollectorMetricsDetailGridProps> = ({
  mode, collectors, selectedIndex, activePrior, onSelectIndex, onUpdateCollector
}) => {
  const active = collectors.find((c) => c.index === selectedIndex) ?? collectors[0];
  if (!active) return null;

  const dropletClass = active.dropletClassPt ?? classifyDropletSizePt(active.dmvUm);
  const priorComparison = compareMeasuredVsNozzlePrior(active.dmvUm, activePrior);
  const symmetry = mode === 'vertical_12' ? computeVerticalSymmetrySummary(collectors) : null;
  const maxCov = Math.max(25, ...collectors.map((c) => c.coberturaPct || 0));

  const metricCards: ReadonlyArray<{ label: string; value: string }> = [
    { label: 'Cobertura (%)', value: fmtNum(active.coberturaPct, 2, '%') },
    { label: 'Densidade (imp/cm²)', value: fmtNum(active.densidadeGotasCm2, 1, ' imp/cm²') },
    { label: 'Dv10 / Dv0,1 (µm)', value: fmtNum(active.dv01Um, 0, ' µm') },
    { label: 'Dv50 / DMV (µm)', value: fmtNum(active.dmvUm, 0, ' µm') },
    { label: 'Dv90 / Dv0,9 (µm)', value: fmtNum(active.dv09Um, 0, ' µm') },
    { label: 'DMN (µm)', value: fmtNum(active.dmnUm, 0, ' µm') },
    { label: 'Amplitude Relativa', value: fmtNum(active.amplitudeRelativa, 2) },
    { label: 'Coeficiente de Dispersão', value: fmtNum(active.coeficienteDispersao, 2) },
    { label: 'Menor Gota (µm)', value: fmtNum(active.menorGotaUm, 0, ' µm') },
    { label: 'Maior Gota (µm)', value: fmtNum(active.maiorGotaUm, 0, ' µm') },
    { label: 'Classe de Gotas', value: dropletClass ?? '—' },
    { label: 'Volume Depositado (L/ha)', value: fmtNum(active.volumeDepositadoLHa, 1, ' L/ha') },
    { label: 'Fração Suscetível a Deriva (V<100µm %)', value: fmtNum(active.riscoDerivaPct, 1, '%') }
  ];

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-black text-[#114037]">Detalhe Granulométrico — {active.label}</span>
          {typeof active.filteredArtifactsCount === 'number' && active.filteredArtifactsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
              {active.filteredArtifactsCount} artefacto(s) linear(es) filtrado(s)
            </span>
          )}
        </div>

        {active.lowResolutionWarning && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-950 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Resolução inferior a 14 px/mm: aproxime a câmara do coletor para maior precisão no Dv10/Dv50/Dv90.</span>
          </div>
        )}

        {priorComparison && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-[#114037]">
            Nominal vs. Medido (Bico): {priorComparison.labelPt}
          </div>
        )}

        {active.overlayDataUrl && (
          <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-100">
            <img src={active.overlayDataUrl} alt={`Contornos detetados em ${active.label}`} className="w-full max-h-40 object-contain mx-auto" />
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {metricCards.map((m) => (
            <div key={m.label} className="p-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold text-slate-500 block leading-tight">{m.label}</span>
              <strong className="text-xs font-mono font-black text-[#114037]">{m.value}</strong>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-100">
          <label className="text-[10px] font-bold text-slate-600 block">Ajuste Cobertura (%)
            <input type="number" step="0.1" min="0" max="100" value={active.coberturaPct} onChange={(e) => onUpdateCollector(active.index, { coberturaPct: Number(e.target.value) || 0, analyzed: true })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono font-bold text-slate-900" />
          </label>
          <label className="text-[10px] font-bold text-slate-600 block">Densidade (imp/cm²)
            <input type="number" step="1" min="0" value={active.densidadeGotasCm2} onChange={(e) => onUpdateCollector(active.index, { densidadeGotasCm2: Number(e.target.value) || 0, analyzed: true })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono font-bold text-slate-900" />
          </label>
          <label className="text-[10px] font-bold text-slate-600 block">Dv50 / DMV (µm)
            <input type="number" step="1" min="0" value={active.dmvUm ?? ''} placeholder="Opcional" onChange={(e) => onUpdateCollector(active.index, { dmvUm: e.target.value ? Number(e.target.value) : null })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono font-bold text-slate-900" />
          </label>
          <label className="text-[10px] font-bold text-slate-600 block">Vol. Dep. (L/ha)
            <input type="number" step="0.1" min="0" value={active.volumeDepositadoLHa ?? ''} placeholder="Opcional" onChange={(e) => onUpdateCollector(active.index, { volumeDepositadoLHa: e.target.value ? Number(e.target.value) : null })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono font-bold text-slate-900" />
          </label>
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
        <span className="text-xs font-black text-[#114037] inline-flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4 text-[#1D734B]" />Perfil Consolidado por Posição ({collectors.length} posições)
        </span>
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 items-end pt-1">
          {collectors.map((c) => {
            const hPct = Math.max(8, Math.min(100, Math.round((c.coberturaPct / maxCov) * 100)));
            const isSel = c.index === selectedIndex;
            return (
              <button key={c.index} type="button" onClick={() => onSelectIndex(c.index)} className={`flex flex-col items-center gap-1 p-1 rounded-lg cursor-pointer ${isSel ? 'bg-emerald-100 ring-1 ring-[#114037]' : 'hover:bg-white'}`}>
                <div className="w-full h-14 bg-slate-200/70 rounded-md flex items-end overflow-hidden">
                  <div className="w-full bg-[#1D734B] rounded-t-md transition-all" style={{ height: `${c.coberturaPct > 0 ? hPct : 4}%` }} />
                </div>
                <span className="text-[9px] font-mono font-black text-[#114037]">{c.positionCode ?? String(c.index).padStart(2, '0')}</span>
              </button>
            );
          })}
        </div>

        {symmetry && (symmetry.leftAvgCovPct !== null || symmetry.rightAvgCovPct !== null) && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
            <div className="p-2 rounded-xl bg-white border border-slate-200"><span className="text-[10px] text-slate-500 font-bold block">Sebe Esquerda</span><strong className="font-mono text-[#114037]">{fmtNum(symmetry.leftAvgCovPct, 1, '%')}</strong></div>
            <div className="p-2 rounded-xl bg-white border border-slate-200"><span className="text-[10px] text-slate-500 font-bold block">Sebe Direita</span><strong className="font-mono text-[#114037]">{fmtNum(symmetry.rightAvgCovPct, 1, '%')}</strong></div>
            <div className="p-2 rounded-xl bg-white border border-slate-200"><span className="text-[10px] text-slate-500 font-bold block">Exterior vs. Interior</span><strong className="font-mono text-[#114037]">{fmtNum(symmetry.exteriorAvgCovPct, 1, '%')} / {fmtNum(symmetry.interiorAvgCovPct, 1, '%')}</strong></div>
            <div className="p-2 rounded-xl bg-white border border-slate-200"><span className="text-[10px] text-slate-500 font-bold block">Penetração Copa</span><strong className="font-mono text-[#114037]">{fmtNum(symmetry.penetrationRatioPct, 0, '%')}</strong></div>
          </div>
        )}
      </div>
    </div>
  );
};
