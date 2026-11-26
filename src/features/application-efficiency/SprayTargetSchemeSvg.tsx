// src/features/application-efficiency/SprayTargetSchemeSvg.tsx
// Esquema visual 2D: Vertical #1..#12 + Deriva Solo (D1E/D1D), Horizontal Por Planta (3x4) e Transecto Linear (<= 195 LOC)

import React from 'react';
import { Camera, ScanLine, Upload } from 'lucide-react';
import type { ApplicationEfficiencyCollector } from './application-efficiency.types.ts';
import {
  VEGETATIVE_PHASE_LABELS, VERTICAL_14_WITH_DRIFT_SLOTS,
  type TargetSchemeMode, type TargetSchemeSlot, type VegetativePhaseId
} from './target-scheme.positions.ts';

export interface SprayTargetSchemeSvgProps {
  mode: TargetSchemeMode;
  vegetativePhase?: VegetativePhaseId;
  slots: readonly TargetSchemeSlot[];
  collectors: readonly ApplicationEfficiencyCollector[];
  selectedIndex: number;
  minTargetCovPct: number;
  maxTargetCovPct: number;
  onModeChange: (mode: TargetSchemeMode) => void;
  onVegetativePhaseChange?: (phase: VegetativePhaseId) => void;
  onSelectIndex: (index: number) => void;
  onQuickPhotoFile: (index: number, file: File) => void;
  onOpenOpticalModal: (index: number) => void;
}

function getSlotColors(col: ApplicationEfficiencyCollector | undefined, minCov: number, maxCov: number, isDrift?: boolean) {
  if (!col || (!col.analyzed && col.coberturaPct <= 0 && col.densidadeGotasCm2 <= 0)) {
    return { fill: isDrift ? '#FEF9C3' : '#F8FAFC', stroke: isDrift ? '#CA8A04' : '#CBD5E1', text: isDrift ? '#854D0E' : '#475569', badge: 'Por analisar' };
  }
  if (isDrift) {
    return col.coberturaPct > 5
      ? { fill: '#FEE2E2', stroke: '#DC2626', text: '#991B1B', badge: 'Perda elevada solo' }
      : { fill: '#DCFCE7', stroke: '#1D734B', text: '#114037', badge: 'Deriva controlada' };
  }
  if (col.coberturaPct > Math.max(25, maxCov)) return { fill: '#FEE2E2', stroke: '#DC2626', text: '#991B1B', badge: 'Coalescência / Escorrimento' };
  if (col.coberturaPct < minCov) return { fill: '#FEF3C7', stroke: '#D97706', text: '#92400E', badge: 'Sub-coberto' };
  return { fill: '#DCFCE7', stroke: '#1D734B', text: '#114037', badge: 'Ótimo' };
}

/** Sequência oficial: Esq. Ext. baixo->cima (#1..#3), Esq. Int. cima->baixo (#4..#6), Dir. Ext. cima->baixo (#7..#9), Dir. Int. cima->baixo (#10..#12), Solo D1E/D1D. */
const VERTICAL_COORDS: Readonly<Record<string, { x: number; y: number }>> = {
  '01': { x: 108, y: 170 }, '02': { x: 108, y: 106 }, '03': { x: 108, y: 42 },
  '04': { x: 24, y: 42 },   '05': { x: 24, y: 106 },  '06': { x: 24, y: 170 },
  '07': { x: 288, y: 42 },  '08': { x: 288, y: 106 }, '09': { x: 288, y: 170 },
  '10': { x: 372, y: 42 },  '11': { x: 372, y: 106 }, '12': { x: 372, y: 170 },
  D1E: { x: 66, y: 242 },   D1D: { x: 330, y: 242 }
};

export const SprayTargetSchemeSvg: React.FC<SprayTargetSchemeSvgProps> = ({
  mode, vegetativePhase = 'media', slots, collectors, selectedIndex, minTargetCovPct, maxTargetCovPct,
  onModeChange, onVegetativePhaseChange, onSelectIndex, onQuickPhotoFile, onOpenOpticalModal
}) => {
  const byIdx = new Map(collectors.map((c) => [c.index, c]));
  const activeSlot = slots.find((s) => s.index === selectedIndex) ?? slots[0];
  const activeCol = activeSlot ? byIdx.get(activeSlot.index) : undefined;
  const activeStyle = getSlotColors(activeCol, minTargetCovPct, maxTargetCovPct, activeSlot?.isGroundDrift);

  return (
    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] font-black uppercase tracking-wider text-[#114037]">Esquema da Copa &amp; Coletores</span>
        <div className="flex flex-wrap rounded-xl bg-white border border-slate-200 p-0.5 gap-0.5">
          {([['vertical_12', 'Vertical #1–#12 + D1'], ['horizontal_plants', 'Por Planta (3×4)'], ['horizontal_strip', 'Linear #1–#12']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => onModeChange(id)} className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${mode === id ? 'bg-[#114037] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{label}</button>
          ))}
        </div>
      </div>

      {mode === 'horizontal_plants' && onVegetativePhaseChange && (
        <div className="flex items-center justify-between gap-2 flex-wrap bg-white rounded-xl border border-slate-200 px-3 py-1.5">
          <span className="text-[10px] font-black uppercase text-[#114037]">Fase Vegetativa da Copa:</span>
          <div className="flex gap-1">
            {(Object.keys(VEGETATIVE_PHASE_LABELS) as VegetativePhaseId[]).map((ph) => (
              <button key={ph} type="button" onClick={() => onVegetativePhaseChange(ph)} className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer border ${vegetativePhase === ph ? 'bg-[#114037] text-white border-[#114037]' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>{VEGETATIVE_PHASE_LABELS[ph]}</button>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-2 overflow-x-auto">
        {mode === 'vertical_12' ? (
          <svg viewBox="0 0 476 300" className="w-full h-auto min-w-[310px]" role="img" aria-label="Esquema Vertical #1 a #12 nas duas árvores e deriva no solo D1E e D1D">
            <rect x="14" y="26" width="176" height="206" rx="16" fill="#ECFDF5" stroke="#86EFAC" strokeWidth="1.5" />
            <rect x="286" y="26" width="176" height="206" rx="16" fill="#ECFDF5" stroke="#86EFAC" strokeWidth="1.5" />
            <rect x="196" y="34" width="84" height="196" rx="10" fill="#F1F5F9" stroke="#CBD5E1" strokeDasharray="4 4" />
            <line x1="14" y1="236" x2="462" y2="236" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="6 4" />
            <text x="102" y="17" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#114037">ÁRVORE ESQUERDA (#1–#6)</text>
            <text x="238" y="17" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#64748B">RUA</text>
            <text x="374" y="17" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#114037">ÁRVORE DIREITA (#7–#12)</text>
            <text x="61" y="37" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#1D734B">Int. (#4→#6)</text>
            <text x="145" y="37" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#1D734B">Ext. (#1→#3)</text>
            <text x="325" y="37" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#1D734B">Ext. (#7→#9)</text>
            <text x="409" y="37" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#1D734B">Int. (#10→#12)</text>
            <text x="238" y="72" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#475569">Superior</text>
            <text x="238" y="136" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#475569">Médio</text>
            <text x="238" y="200" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#475569">Inferior</text>
            <text x="238" y="272" textAnchor="middle" fontSize="8" fontWeight="800" fill="#854D0E">DERIVA SOLO</text>
            {VERTICAL_14_WITH_DRIFT_SLOTS.map((slot) => {
              const pos = VERTICAL_COORDS[slot.code];
              const col = byIdx.get(slot.index);
              const st = getSlotColors(col, minTargetCovPct, maxTargetCovPct, slot.isGroundDrift);
              const isSel = slot.index === selectedIndex;
              const h = slot.isGroundDrift ? 48 : 54;
              return (
                <g key={slot.code} onClick={() => onSelectIndex(slot.index)} className="cursor-pointer">
                  <rect x={pos.x} y={pos.y} width="76" height={h} rx="10" fill={st.fill} stroke={isSel ? '#114037' : st.stroke} strokeWidth={isSel ? 3 : 1.5} />
                  <text x={pos.x + 38} y={pos.y + 15} textAnchor="middle" fontSize="9.5" fontWeight="900" fill={st.text}>{slot.isGroundDrift ? slot.code : `#${slot.index}`}</text>
                  <text x={pos.x + 38} y={pos.y + 29} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0F172A">
                    {col && (col.analyzed || col.coberturaPct > 0) ? `${col.coberturaPct.toFixed(1).replace('.', ',')}%` : '—'}
                  </text>
                  <text x={pos.x + 38} y={pos.y + (slot.isGroundDrift ? 42 : 44)} textAnchor="middle" fontSize="8" fontWeight="700" fill="#475569">
                    {col && (col.analyzed || col.densidadeGotasCm2 > 0) ? `${Math.round(col.densidadeGotasCm2)} imp/cm²` : 'Toque'}
                  </text>
                </g>
              );
            })}
          </svg>
        ) : mode === 'horizontal_plants' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(['A', 'B', 'C'] as const).map((plant) => (
              <div key={plant} className="p-2 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
                <span className="text-[10px] font-black uppercase text-[#114037] block text-center">Planta {plant} (4 papéis)</span>
                {slots.filter((s) => s.plantGroup === plant).map((slot) => {
                  const col = byIdx.get(slot.index);
                  const st = getSlotColors(col, minTargetCovPct, maxTargetCovPct);
                  const isSel = slot.index === selectedIndex;
                  return (
                    <button key={slot.code} type="button" onClick={() => onSelectIndex(slot.index)} style={{ backgroundColor: st.fill, borderColor: isSel ? '#114037' : st.stroke }} className={`w-full px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer ${isSel ? 'ring-2 ring-[#114037]' : ''}`}>
                      <span className="text-[10px] font-black truncate" style={{ color: st.text }}>{slot.shortLabel}</span>
                      <span className="text-[10px] font-mono font-bold text-slate-900 shrink-0">{col && (col.analyzed || col.coberturaPct > 0) ? `${col.coberturaPct.toFixed(1).replace('.', ',')}%` : '—'}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {slots.map((slot) => {
              const col = byIdx.get(slot.index);
              const st = getSlotColors(col, minTargetCovPct, maxTargetCovPct);
              const isSel = slot.index === selectedIndex;
              return (
                <button key={slot.code} type="button" onClick={() => onSelectIndex(slot.index)} style={{ backgroundColor: st.fill, borderColor: isSel ? '#114037' : st.stroke }} className={`p-2 rounded-xl border text-center cursor-pointer ${isSel ? 'ring-2 ring-[#114037]' : ''}`}>
                  <span className="text-[10px] font-black block" style={{ color: st.text }}>#{slot.index}</span>
                  <strong className="text-[11px] font-mono text-slate-900 block">{col && (col.analyzed || col.coberturaPct > 0) ? `${col.coberturaPct.toFixed(1).replace('.', ',')}%` : '—'}</strong>
                  <span className="text-[9px] font-mono text-slate-600">{col && (col.analyzed || col.densidadeGotasCm2 > 0) ? `${Math.round(col.densidadeGotasCm2)} imp/cm²` : 'Toque'}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {activeSlot && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap text-[10px] font-bold text-slate-600">
            <span className="text-[#114037] font-black">{activeSlot.fullLabel}</span>
            <span>{activeStyle.badge}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="min-h-[42px] px-3 rounded-xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-target">
              <Camera className="w-4 h-4 text-[#3CA64C]" /><span>Fotografar ({activeSlot.code})</span>
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onQuickPhotoFile(activeSlot.index, f); e.target.value = ''; }} />
            </label>
            <label className="min-h-[42px] px-3 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-300 text-[#114037] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-target">
              <Upload className="w-4 h-4 text-[#1D734B]" /><span>Carregar ({activeSlot.code})</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onQuickPhotoFile(activeSlot.index, f); e.target.value = ''; }} />
            </label>
            <button type="button" onClick={() => onOpenOpticalModal(activeSlot.index)} className="min-h-[42px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#114037] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer touch-target">
              <ScanLine className="w-4 h-4 text-[#1D734B]" /><span>Recorte ({activeSlot.code})</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
