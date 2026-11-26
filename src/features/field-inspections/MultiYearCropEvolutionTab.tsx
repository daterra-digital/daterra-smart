// src/features/field-inspections/MultiYearCropEvolutionTab.tsx
// Separador 4 de página inteira: Evolução Plurianual de Eventos Fitossanitários x Eficiência da Aplicação (<= 145 LOC)

import React, { useMemo } from 'react';
import { Activity, Bug, CalendarRange, Droplets, Flame, Leaf } from 'lucide-react';
import type { ApplicationEfficiencyTestRecord } from '../application-efficiency/application-efficiency.types.ts';
import type { FieldInspectionRecord, FieldMapFeatureRecord } from './field-inspection.types.ts';
import { aggregateMultiYearCropEvolution } from './multi-year-evolution.helper.ts';

export interface MultiYearCropEvolutionTabProps {
  parcelLabel: string;
  cropProfileId: number | null;
  inspections: readonly FieldInspectionRecord[];
  features: readonly FieldMapFeatureRecord[];
  efficiencyTests: readonly ApplicationEfficiencyTestRecord[];
}

const fmtPt = (n: number | null, suffix = ''): string =>
  n === null ? '—' : `${n.toFixed(1).replace('.', ',')}${suffix}`;

export const MultiYearCropEvolutionTab: React.FC<MultiYearCropEvolutionTabProps> = ({
  parcelLabel, cropProfileId, inspections, features, efficiencyTests
}) => {
  const rows = useMemo(
    () => aggregateMultiYearCropEvolution({ inspections, features, efficiencyTests, cropProfileId }),
    [inspections, features, efficiencyTests, cropProfileId]
  );

  if (rows.length === 0) {
    return (
      <div className="py-12 px-4 text-center space-y-2.5 bg-slate-50/70 rounded-2xl border border-slate-200">
        <CalendarRange className="w-9 h-9 text-[#3CA64C] mx-auto" />
        <h3 className="text-sm font-black text-[#114037]">Ainda sem histórico plurianual em «{parcelLabel}»</h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          Registe vistorias/pins fitossanitários ou ensaios de Eficiência da Aplicação associados a uma parcela para comparar a pressão de pragas, doenças e qualidade de pulverização ao longo das campanhas.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-[#3CA64C] block">HISTÓRICO PLURIANUAL POR CAMPANHA</span>
          <h3 className="text-sm sm:text-base font-black text-[#114037]">{parcelLabel} · {rows.length} campanha(s) registada(s)</h3>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {rows.map((r) => (
          <article key={r.campaignYear} className="rounded-2xl bg-white border border-slate-200 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-xl bg-[#114037] text-white font-mono text-sm font-black">{r.campaignYear}</span>
                <span className="text-xs font-extrabold text-slate-700">{r.totalEvents} evento(s) fitossanitário(s)</span>
              </div>
              {r.highSeverityCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-black inline-flex items-center gap-1">
                  <Flame className="w-3 h-3" />{r.highSeverityCount} severidade alta
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-100">
                <span className="text-[10px] font-bold text-rose-700 flex items-center justify-center gap-1"><Bug className="w-3 h-3" />Pragas</span>
                <strong className="text-base font-mono font-black text-rose-900">{r.pragasCount}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-100">
                <span className="text-[10px] font-bold text-amber-800 flex items-center justify-center gap-1"><Activity className="w-3 h-3" />Doenças</span>
                <strong className="text-base font-mono font-black text-amber-950">{r.doencasCount}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-lime-50/70 border border-lime-200">
                <span className="text-[10px] font-bold text-lime-800 flex items-center justify-center gap-1"><Leaf className="w-3 h-3" />Infestantes</span>
                <strong className="text-base font-mono font-black text-lime-950">{r.infestantesCount}</strong>
              </div>
            </div>

            {(r.topEnemies.length > 0 || r.bbchStages.length > 0) && (
              <div className="space-y-1 text-[11px] text-slate-700 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                {r.topEnemies.length > 0 && <p><strong className="text-[#114037]">Inimigos registados:</strong> {r.topEnemies.join(' · ')}</p>}
                {r.bbchStages.length > 0 && <p><strong className="text-[#114037]">Estádios BBCH:</strong> {r.bbchStages.join(', ')}</p>}
              </div>
            )}

            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#114037] inline-flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-[#1D734B]" />Eficiência da Aplicação ({r.efficiencyTestsCount} ensaio(s))
              </span>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div><span className="text-[10px] text-slate-500 block">Cobertura Média</span><strong className="font-mono text-[#114037]">{fmtPt(r.avgCoveragePct, '%')}</strong></div>
                <div><span className="text-[10px] text-slate-500 block">Densidade Média</span><strong className="font-mono text-[#114037]">{r.avgDensityImpCm2 != null ? `${Math.round(r.avgDensityImpCm2)} imp/cm²` : '—'}</strong></div>
                <div><span className="text-[10px] text-slate-500 block">Uniformidade CV</span><strong className="font-mono text-[#114037]">{fmtPt(r.avgCvPct, '%')}</strong></div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
