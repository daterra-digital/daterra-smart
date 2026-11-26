// src/features/application-efficiency/UavSprayFlightParamsCard.tsx
// Parâmetros de Pulverização (CDA RPM vs. Hidráulica bar), Voo (m, m/s <-> km/h, faixa) e Telemetria RTK UAV (<= 155 LOC)

import React from 'react';
import { Disc3, Gauge, Plane, Radio } from 'lucide-react';
import {
  buildUavTelemetryFromDraft,
  DEFAULT_UAV_FLIGHT_DRAFT,
  formatMsToKmhPt,
  type UavFlightTelemetryDraft
} from './efficiency-studio.helper.ts';

export { buildUavTelemetryFromDraft, DEFAULT_UAV_FLIGHT_DRAFT, formatMsToKmhPt, type UavFlightTelemetryDraft };

export interface UavSprayFlightParamsCardProps {
  draft: UavFlightTelemetryDraft;
  onChange: (patch: Partial<UavFlightTelemetryDraft>) => void;
}

export const UavSprayFlightParamsCard: React.FC<UavSprayFlightParamsCardProps> = ({ draft, onChange }) => {
  const isCda = draft.atomizationType === 'centrifugal_cda';
  const speedKmh = formatMsToKmhPt(draft.flightSpeedMs);

  return (
    <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-black text-[#114037] inline-flex items-center gap-1.5">
          <Plane className="w-4 h-4 text-[#1D734B]" />
          Parâmetros de Pulverização, Voo &amp; Telemetria UAV
        </span>
        <div className="flex rounded-xl bg-white border border-emerald-200 p-0.5">
          <button
            type="button"
            onClick={() => onChange({ atomizationType: 'centrifugal_cda' })}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer inline-flex items-center gap-1 ${isCda ? 'bg-[#114037] text-white' : 'text-slate-600'}`}
          >
            <Disc3 className="w-3 h-3" />Centrífuga CDA (RPM)
          </button>
          <button
            type="button"
            onClick={() => onChange({ atomizationType: 'hydraulic' })}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer inline-flex items-center gap-1 ${!isCda ? 'bg-[#114037] text-white' : 'text-slate-600'}`}
          >
            <Gauge className="w-3 h-3" />Hidráulica (bar)
          </button>
        </div>
      </div>

      {isCda && (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#114037] text-white text-[10px] font-black uppercase tracking-wider">
          Atomização Centrífuga (Sem Pressão Hidráulica)
        </span>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <label className="text-[10px] font-bold text-[#114037] block">
          VMD Alvo (µm)
          <input type="number" min="50" max="600" step="5" value={draft.targetVmdUm} onChange={(e) => onChange({ targetVmdUm: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
        </label>
        {isCda ? (
          <label className="text-[10px] font-bold text-[#114037] block">
            Rotação Discos (RPM)
            <input type="number" min="1000" max="16000" step="250" value={draft.rotorRpm} onChange={(e) => onChange({ rotorRpm: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
          </label>
        ) : (
          <label className="text-[10px] font-bold text-[#114037] block">
            Pressão (bar)
            <input type="number" min="1" max="15" step="0.5" value={draft.pressureBar} onChange={(e) => onChange({ pressureBar: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
          </label>
        )}
        <label className="text-[10px] font-bold text-[#114037] block">
          Taxa Alvo (L/ha)
          <input type="number" min="5" max="150" step="1" value={draft.targetRateLHa} onChange={(e) => onChange({ targetRateLHa: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
        </label>
        <label className="text-[10px] font-bold text-[#114037] block">
          Caudal Bombas (L/min)
          <input type="number" min="0.5" max="40" step="0.5" value={draft.pumpFlowLMin} onChange={(e) => onChange({ pumpFlowLMin: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <label className="text-[10px] font-bold text-[#114037] block">
          Altura acima da Copa (1,5–6,0 m)
          <input type="number" min="1.5" max="6" step="0.5" value={draft.flightHeightM} onChange={(e) => onChange({ flightHeightM: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
        </label>
        <label className="text-[10px] font-bold text-[#114037] block">
          Velocidade (m/s){speedKmh ? ` · ${speedKmh}` : ''}
          <input type="number" min="1" max="15" step="0.5" value={draft.flightSpeedMs} onChange={(e) => onChange({ flightSpeedMs: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
        </label>
        <label className="text-[10px] font-bold text-[#114037] block">
          Largura de Faixa / Swath (4–13 m)
          <input type="number" min="4" max="13" step="0.5" value={draft.swathWidthM} onChange={(e) => onChange({ swathWidthM: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end pt-1 border-t border-emerald-200/70">
        <label className="text-[10px] font-bold text-slate-700 block">
          Área Pulverizada (ha, opc.)
          <input type="number" min="0" step="0.01" value={draft.sprayedAreaHa} placeholder="Pós-voo" onChange={(e) => onChange({ sprayedAreaHa: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-900" />
        </label>
        <label className="text-[10px] font-bold text-slate-700 block">
          Consumo Real (L/ha, opc.)
          <input type="number" min="0" step="0.5" value={draft.actualConsumptionLHa} placeholder="Pós-voo" onChange={(e) => onChange({ actualConsumptionLHa: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-900" />
        </label>
        <label className="min-h-[38px] px-2.5 rounded-xl bg-white border border-emerald-200 flex items-center gap-2 text-[11px] font-extrabold text-[#114037] cursor-pointer">
          <input type="checkbox" checked={draft.rtkActive} onChange={(e) => onChange({ rtkActive: e.target.checked })} className="w-4 h-4 accent-[#114037] rounded" />
          <Radio className="w-3.5 h-3.5 text-[#3CA64C] shrink-0" />
          <span>RTK Ativo</span>
        </label>
      </div>
    </div>
  );
};
