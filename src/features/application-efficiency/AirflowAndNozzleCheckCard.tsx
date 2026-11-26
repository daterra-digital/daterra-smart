// src/features/application-efficiency/AirflowAndNozzleCheckCard.tsx
// Acordeão técnico opcional (Passo 1): Débitos por Nível (ISO 16122 ±10%) & Fluxo de Ar (m/s · m³/h · TDF RPM) (<= 165 LOC)

import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Plus, Trash2, Wind } from 'lucide-react';
import {
  evaluateAirflowAndNozzleCheck,
  type AirflowAndNozzleCheckData,
  type NozzleLevelFlowEntry
} from './airflow-and-nozzle-check.helper.ts';

export interface AirflowAndNozzleCheckCardProps {
  value: AirflowAndNozzleCheckData;
  onChange: (next: AirflowAndNozzleCheckData) => void;
}

const toNumOrNull = (s: string): number | null => {
  const n = Number(s.replace(',', '.'));
  return s.trim() && Number.isFinite(n) && n >= 0 ? n : null;
};

export const AirflowAndNozzleCheckCard: React.FC<AirflowAndNozzleCheckCardProps> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const evalRes = useMemo(() => evaluateAirflowAndNozzleCheck(value), [value]);

  const updateLevel = (idx: number, patch: Partial<NozzleLevelFlowEntry>) => {
    const nextLevels = value.levelFlows.map((lv, i) => (i === idx ? { ...lv, ...patch } : lv));
    onChange({ ...value, levelFlows: nextLevels, computedAirVolumeM3H: evalRes.airVolumeM3H });
  };

  const addLevel = () => {
    const n = value.levelFlows.length + 1;
    onChange({
      ...value,
      levelFlows: [...value.levelFlows, { levelLabel: `Nível ${n}`, nominalFlowLMin: 1.2, leftMeasuredLMin: null, rightMeasuredLMin: null }]
    });
  };

  const updateAir = (patch: Partial<AirflowAndNozzleCheckData>) => {
    const merged = { ...value, ...patch };
    const ev = evaluateAirflowAndNozzleCheck(merged);
    onChange({ ...merged, computedAirVolumeM3H: ev.airVolumeM3H });
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
      <button type="button" onClick={() => setOpen((v) => !v)} className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-slate-50">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <Wind className="w-4 h-4 text-[#1D734B] shrink-0" />
          <span className="text-xs font-black text-[#114037]">Débitos por Nível (ISO 16122 ±10%) &amp; Fluxo de Ar (m/s · m³/h)</span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">Opcional</span>
          {evalRes.airVolumeM3H !== null && (
            <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#114037]">
              {evalRes.airVolumeM3H.toLocaleString('pt-PT')} m³/h
            </span>
          )}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />}
      </button>

      {open && (
        <div className="p-4 pt-3 border-t border-slate-100 space-y-4">
          <div className="space-y-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#114037] block">Anemometria &amp; Ventilador</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="text-[10px] font-bold text-slate-700 block">
                Rotação TDF (RPM)
                <input type="number" step="10" min="0" value={value.ptoRpm ?? ''} placeholder="540 ou 460" onChange={(e) => updateAir({ ptoRpm: toNumOrNull(e.target.value) })} className="mt-0.5 w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-900" />
              </label>
              <label className="text-[10px] font-bold text-slate-700 block">
                Vel. Ar Saída (m/s)
                <input type="number" step="0.5" min="0" value={value.airVelocityOutletMs ?? ''} placeholder="ex.: 28" onChange={(e) => updateAir({ airVelocityOutletMs: toNumOrNull(e.target.value) })} className="mt-0.5 w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-900" />
              </label>
              <label className="text-[10px] font-bold text-slate-700 block">
                Área Saída Ar (m²)
                <input type="number" step="0.01" min="0" value={value.outletAreaM2 ?? ''} placeholder="ex.: 0,32" onChange={(e) => updateAir({ outletAreaM2: toNumOrNull(e.target.value) })} className="mt-0.5 w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-900" />
              </label>
              <label className="text-[10px] font-bold text-slate-700 block">
                Vel. Ar Copa (m/s)
                <input type="number" step="0.2" min="0" value={value.airVelocityCanopyMs ?? ''} placeholder="ex.: 4,5" onChange={(e) => updateAir({ airVelocityCanopyMs: toNumOrNull(e.target.value) })} className="mt-0.5 w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-900" />
              </label>
            </div>
            {evalRes.airVolumeM3H !== null && (
              <p className="text-[11px] font-bold text-[#114037] bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
                Volume de Ar calculado: <strong className="font-mono">{evalRes.airVolumeM3H.toLocaleString('pt-PT')} m³/h</strong>
                {value.ptoRpm ? ` (TDF ${value.ptoRpm} RPM)` : ''}
              </p>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#114037]">Débitos Medidos por Nível — Tolerância ISO 16122 (±{evalRes.maxAllowedDeviationPct}%)</span>
              <button type="button" onClick={addLevel} className="min-h-[34px] px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#114037] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
                <Plus className="w-3.5 h-3.5" />Adicionar Nível
              </button>
            </div>

            {value.levelFlows.map((lv, idx) => {
              const ev = evalRes.levels[idx];
              const ok = ev ? ev.leftCompliant && ev.rightCompliant && ev.lrSymmetryCompliant : true;
              return (
                <div key={idx} className={`p-2.5 rounded-xl border grid grid-cols-2 sm:grid-cols-5 gap-2 items-end ${ok ? 'bg-slate-50 border-slate-200' : 'bg-rose-50 border-rose-300'}`}>
                  <label className="text-[10px] font-bold text-slate-700 block">Nível
                    <input type="text" value={lv.levelLabel} onChange={(e) => updateLevel(idx, { levelLabel: e.target.value })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white text-xs font-bold" />
                  </label>
                  <label className="text-[10px] font-bold text-slate-700 block">Nominal (L/min)
                    <input type="number" step="0.05" min="0" value={lv.nominalFlowLMin} onChange={(e) => updateLevel(idx, { nominalFlowLMin: Number(e.target.value) || 0 })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white font-mono text-xs" />
                  </label>
                  <label className="text-[10px] font-bold text-slate-700 block">Esq. (L/min){ev?.leftDeviationPct != null ? ` (${ev.leftDeviationPct > 0 ? '+' : ''}${ev.leftDeviationPct}%)` : ''}
                    <input type="number" step="0.05" min="0" value={lv.leftMeasuredLMin ?? ''} onChange={(e) => updateLevel(idx, { leftMeasuredLMin: toNumOrNull(e.target.value) })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white font-mono text-xs" />
                  </label>
                  <label className="text-[10px] font-bold text-slate-700 block">Dir. (L/min){ev?.rightDeviationPct != null ? ` (${ev.rightDeviationPct > 0 ? '+' : ''}${ev.rightDeviationPct}%)` : ''}
                    <input type="number" step="0.05" min="0" value={lv.rightMeasuredLMin ?? ''} onChange={(e) => updateLevel(idx, { rightMeasuredLMin: toNumOrNull(e.target.value) })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white font-mono text-xs" />
                  </label>
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-[10px] font-black inline-flex items-center gap-1 ${ok ? 'text-[#1D734B]' : 'text-rose-800'}`}>
                      {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                      {ok ? 'OK ±10%' : 'Fora ±10%'}
                    </span>
                    <button type="button" onClick={() => onChange({ ...value, levelFlows: value.levelFlows.filter((_, i) => i !== idx) })} aria-label="Remover nível" className="p-1 text-slate-400 hover:text-rose-700 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
