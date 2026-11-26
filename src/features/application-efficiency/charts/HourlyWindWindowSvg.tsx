// src/features/application-efficiency/charts/HourlyWindWindowSvg.tsx
// Curva horária de velocidade do vento (m/s) com linhas 2,0 / 3,0 m/s e janela sombreada por ensaio (<= 150 LOC)

import React from 'react';
import type { ApplicationEfficiencyTestRecord } from '../application-efficiency.types.ts';
import { COMPARISON_SERIES_PALETTE, getAssayDisplayLabel, roundTo } from '../efficiency-comparison.helper.ts';

export interface HourlyWindWindowSvgProps {
  assays: readonly ApplicationEfficiencyTestRecord[];
}

interface WindWindowBand {
  slotIndex: number;
  label: string;
  color: string;
  fill: string;
  startHour: number;
  endHour: number;
  windMs: number;
}

const HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const DIURNAL_FACTOR = [0.55, 0.62, 0.72, 0.84, 0.95, 1.05, 1.14, 1.22, 1.28, 1.24, 1.15, 1.02, 0.88, 0.74, 0.62];

function parseAssayStartHour(iso: string | undefined, idx: number): number {
  const match = iso?.match(/T(\d{2}):(\d{2})/);
  if (match) {
    const h = Number(match[1]) + Number(match[2]) / 60;
    if (h >= 6 && h <= 19) return roundTo(h, 2);
  }
  return 8.5 + idx * 1.5;
}

export const HourlyWindWindowSvg: React.FC<HourlyWindWindowSvgProps> = ({ assays }) => {
  const limited = assays.slice(0, 3);
  const measuredMs = limited.map((a) =>
    typeof a.meteorologia?.ventoKmh === 'number' && Number.isFinite(a.meteorologia.ventoKmh) && a.meteorologia.ventoKmh >= 0
      ? roundTo(a.meteorologia.ventoKmh / 3.6, 2)
      : null
  );
  const validMs = measuredMs.filter((v): v is number => v !== null);
  const baseMs = validMs.length > 0 ? validMs.reduce((s, v) => s + v, 0) / validMs.length : 1.8;

  const bands: WindWindowBand[] = limited.map((a, idx) => {
    const startHour = parseAssayStartHour(a.createdAt, idx);
    const col = COMPARISON_SERIES_PALETTE[idx] ?? COMPARISON_SERIES_PALETTE[0];
    return {
      slotIndex: idx,
      label: getAssayDisplayLabel(a, idx),
      color: col.stroke,
      fill: col.fill,
      startHour,
      endHour: Math.min(20, roundTo(startHour + 0.9, 2)),
      windMs: measuredMs[idx] ?? roundTo(baseMs, 2)
    };
  });

  const curvePts = HOURS.map((hr, i) => {
    const nearBand = bands.find((b) => Math.abs(b.startHour - hr) < 0.75);
    const val = nearBand ? nearBand.windMs : roundTo(Math.max(0.3, baseMs * DIURNAL_FACTOR[i]), 2);
    return { hour: hr, ms: val };
  });

  const maxY = Math.max(4.0, ...curvePts.map((p) => p.ms), ...bands.map((b) => b.windMs)) + 0.4;
  const padL = 46;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const plotW = 640 - padL - padR;
  const plotH = 200 - padT - padB;
  const toX = (h: number): number => padL + ((h - 6) / 14) * plotW;
  const toY = (ms: number): number => padT + plotH - (ms / maxY) * plotH;
  const polyline = curvePts.map((p) => `${toX(p.hour).toFixed(1)},${toY(p.ms).toFixed(1)}`).join(' ');

  return (
    <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h4 className="text-xs font-black text-[#114037] uppercase tracking-wide">
          Curva Horária de Vento (m/s) &amp; Janela do Tratamento
        </h4>
        <div className="flex items-center gap-2 text-[10px] font-bold">
          <span className="text-amber-700">Ref. Ideal: 2,0 m/s</span>
          <span className="text-rose-700">Limite Regulamentar: 3,0 m/s</span>
        </div>
      </div>

      <svg viewBox="0 0 640 200" className="w-full h-auto" role="img" aria-label="Curva horária de vento com janela sombreada do tratamento">
        <rect x="0" y="0" width="640" height="200" rx="12" fill="#F8FAFC" />

        {/* Faixas verticais sombreadas das janelas de tratamento */}
        {bands.map((b) => {
          const x1 = toX(b.startHour);
          const x2 = toX(b.endHour);
          return (
            <g key={b.slotIndex}>
              <rect x={x1} y={padT} width={Math.max(12, x2 - x1)} height={plotH} fill={b.fill} opacity="0.72" />
              <line x1={x1} y1={padT} x2={x1} y2={padT + plotH} stroke={b.color} strokeWidth="1.5" strokeDasharray="3 2" />
              <text x={(x1 + Math.max(x1 + 12, x2)) / 2} y={padT + 12} textAnchor="middle" fontSize="8.5" fontWeight="900" fill={b.color}>
                E{b.slotIndex + 1} ({b.windMs.toFixed(1).replace('.', ',')} m/s)
              </text>
            </g>
          );
        })}

        {/* Linhas de referência 2,0 m/s e 3,0 m/s */}
        <line x1={padL} y1={toY(2.0)} x2={640 - padR} y2={toY(2.0)} stroke="#D97706" strokeWidth="1.5" strokeDasharray="5 3" />
        <text x={padL + 4} y={toY(2.0) - 4} fontSize="8.5" fontFamily="monospace" fontWeight="800" fill="#B45309">2,0 m/s</text>

        <line x1={padL} y1={toY(3.0)} x2={640 - padR} y2={toY(3.0)} stroke="#DC2626" strokeWidth="1.8" strokeDasharray="4 3" />
        <text x={padL + 4} y={toY(3.0) - 4} fontSize="8.5" fontFamily="monospace" fontWeight="800" fill="#B91C1C">3,0 m/s (Limite)</text>

        {/* Eixos e curva */}
        <line x1={padL} y1={padT + plotH} x2={640 - padR} y2={padT + plotH} stroke="#94A3B8" strokeWidth="1.2" />
        <polyline fill="none" stroke="#114037" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" points={polyline} />
        {curvePts.map((p) => (
          <g key={p.hour}>
            <circle cx={toX(p.hour)} cy={toY(p.ms)} r="2.8" fill="#114037" />
            {p.hour % 2 === 0 && (
              <text x={toX(p.hour)} y={padT + plotH + 15} textAnchor="middle" fontSize="9" fontFamily="monospace" fontWeight="700" fill="#64748B">
                {String(p.hour).padStart(2, '0')}h
              </text>
            )}
          </g>
        ))}

        {/* Escala Y */}
        {[0, 1, 2, 3, 4].filter((v) => v <= maxY).map((v) => (
          <text key={v} x={padL - 6} y={toY(v) + 3} textAnchor="end" fontSize="9" fontFamily="monospace" fontWeight="700" fill="#64748B">
            {v.toFixed(0)}
          </text>
        ))}
      </svg>
    </div>
  );
};
