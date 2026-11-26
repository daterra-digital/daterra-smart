// src/features/settings/nozzles/components/NozzleAtomizationFields.tsx
// Campos de Tecnologia de Atomização: Hidráulica (bar) vs. Centrífuga — Discos Rotativos (CDA / Sem Pressão) (<= 145 LOC)

import React from 'react';
import { Disc3, Gauge } from 'lucide-react';
import type { AtomizationType } from '../../../../schemas/nozzle-profile.schema.ts';

export interface NozzleAtomizationDraft {
  atomizationType: AtomizationType;
  rotorRpm: string;
  targetVmdUm: string;
  nominalDv10Um: string;
  nominalDv90Um: string;
  pumpFlowRateLMin: string;
  activeAtomizersCount: string;
  recommendedFlightSpeedMs: string;
  recommendedSwathWidthM: string;
}

export interface NozzleAtomizationFieldsProps {
  draft: NozzleAtomizationDraft;
  onChange: (patch: Partial<NozzleAtomizationDraft>) => void;
}

export const NozzleAtomizationFields: React.FC<NozzleAtomizationFieldsProps> = ({ draft, onChange }) => {
  const isCda = draft.atomizationType === 'centrifugal_cda';
  const speedMs = Number(draft.recommendedFlightSpeedMs);
  const speedKmh = Number.isFinite(speedMs) && speedMs > 0 ? (speedMs * 3.6).toFixed(1).replace('.', ',') : null;

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-semibold text-[#114037] mb-1.5">Tecnologia de Atomização</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChange({ atomizationType: 'hydraulic' })}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-[11px] font-extrabold border cursor-pointer flex items-center justify-center gap-1.5 transition-colors ${
              !isCda ? 'bg-[#114037] text-white border-[#114037]' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            <span>Hidráulica (Pressão em bar)</span>
          </button>
          <button
            type="button"
            onClick={() => onChange({ atomizationType: 'centrifugal_cda' })}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-[11px] font-extrabold border cursor-pointer flex items-center justify-center gap-1.5 transition-colors ${
              isCda ? 'bg-[#114037] text-white border-[#114037]' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Disc3 className="w-3.5 h-3.5 shrink-0" />
            <span>Centrífuga — Discos (CDA)</span>
          </button>
        </div>
      </div>

      {isCda ? (
        <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#114037] text-white text-[10px] font-black uppercase tracking-wider">
            <Disc3 className="w-3 h-3 text-[#3CA64C]" />
            Atomização Centrífuga (Sem Pressão Hidráulica)
          </span>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-[11px] font-bold text-[#114037] block">
              Rotação do Disco (RPM)
              <input type="number" min="1000" max="16000" step="250" value={draft.rotorRpm} placeholder="ex.: 9500" onChange={(e) => onChange({ rotorRpm: e.target.value })} className="mt-1 w-full min-h-[40px] px-2.5 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
            </label>
            <label className="text-[11px] font-bold text-[#114037] block">
              VMD / Dv50 Config. (µm)
              <input type="number" min="50" max="600" step="5" value={draft.targetVmdUm} placeholder="50–600" onChange={(e) => onChange({ targetVmdUm: e.target.value })} className="mt-1 w-full min-h-[40px] px-2.5 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
            </label>
            <label className="text-[11px] font-bold text-[#114037] block">
              Caudal Bombas (L/min)
              <input type="number" min="0.5" max="40" step="0.5" value={draft.pumpFlowRateLMin} placeholder="1–40" onChange={(e) => onChange({ pumpFlowRateLMin: e.target.value })} className="mt-1 w-full min-h-[40px] px-2.5 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
            </label>
            <label className="text-[11px] font-bold text-[#114037] block">
              Atomizadores Ativos
              <input type="number" min="1" max="16" step="1" value={draft.activeAtomizersCount} placeholder="2 ou 4" onChange={(e) => onChange({ activeAtomizersCount: e.target.value })} className="mt-1 w-full min-h-[40px] px-2.5 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
            </label>
            <label className="text-[11px] font-bold text-[#114037] block">
              Velocidade Voo (m/s){speedKmh ? ` · ${speedKmh} km/h` : ''}
              <input type="number" min="1" max="18" step="0.5" value={draft.recommendedFlightSpeedMs} placeholder="ex.: 6,0" onChange={(e) => onChange({ recommendedFlightSpeedMs: e.target.value })} className="mt-1 w-full min-h-[40px] px-2.5 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
            </label>
            <label className="text-[11px] font-bold text-[#114037] block">
              Largura de Faixa (m)
              <input type="number" min="2" max="15" step="0.5" value={draft.recommendedSwathWidthM} placeholder="4–13" onChange={(e) => onChange({ recommendedSwathWidthM: e.target.value })} className="mt-1 w-full min-h-[40px] px-2.5 rounded-xl border border-emerald-200 bg-white font-mono text-xs text-slate-900" />
            </label>
            <label className="text-[10px] font-bold text-slate-600 block">
              Dv10 Nominal (µm, opc.)
              <input type="number" min="20" max="600" step="5" value={draft.nominalDv10Um} placeholder="Opcional" onChange={(e) => onChange({ nominalDv10Um: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-900" />
            </label>
            <label className="text-[10px] font-bold text-slate-600 block">
              Dv90 Nominal (µm, opc.)
              <input type="number" min="50" max="1200" step="5" value={draft.nominalDv90Um} placeholder="Opcional" onChange={(e) => onChange({ nominalDv90Um: e.target.value })} className="mt-0.5 w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-900" />
            </label>
          </div>
        </div>
      ) : (
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-2">
          <label className="text-[10px] font-bold text-slate-600 block">
            Dv10 (µm, opc.)
            <input type="number" min="20" max="800" step="5" value={draft.nominalDv10Um} placeholder="Ex.: 75" onChange={(e) => onChange({ nominalDv10Um: e.target.value })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white font-mono text-xs" />
          </label>
          <label className="text-[10px] font-bold text-slate-600 block">
            Dv50 / DMV (µm)
            <input type="number" min="50" max="1000" step="5" value={draft.targetVmdUm} placeholder="Ex.: 155" onChange={(e) => onChange({ targetVmdUm: e.target.value })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white font-mono text-xs" />
          </label>
          <label className="text-[10px] font-bold text-slate-600 block">
            Dv90 (µm, opc.)
            <input type="number" min="80" max="1500" step="5" value={draft.nominalDv90Um} placeholder="Ex.: 270" onChange={(e) => onChange({ nominalDv90Um: e.target.value })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white font-mono text-xs" />
          </label>
        </div>
      )}
    </div>
  );
};
