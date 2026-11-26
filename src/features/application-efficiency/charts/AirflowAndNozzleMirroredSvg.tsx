// src/features/application-efficiency/charts/AirflowAndNozzleMirroredSvg.tsx
// Gráficos SVG espelhados (Esq. vs. Dir.) de Desvio de Débito ISO 16122 (±10%) e Fluxo/Volume de Ar (<= 180 LOC)

import React from 'react';
import type { AirflowComparisonData } from '../efficiency-comparison.helper.ts';

export interface AirflowAndNozzleMirroredSvgProps {
  data: AirflowComparisonData;
}

const fmt = (v: number | null, dec = 1): string =>
  v === null || !Number.isFinite(v) ? '—' : v.toFixed(dec).replace('.', ',');

export const AirflowAndNozzleMirroredSvg: React.FC<AirflowAndNozzleMirroredSvgProps> = ({ data }) => {
  if (!data.hasAnyData) return null;

  const isoLimit = data.isoLimitPct; // estritamente 10 (±10% ISO 16122)
  const centerX = 320;
  const halfSpan = 210;
  const maxAbsDev = Math.max(
    18,
    ...data.levels.flatMap((l) => l.entries.flatMap((e) => [Math.abs(e.leftDevPct ?? 0), Math.abs(e.rightDevPct ?? 0)]))
  );
  const toOffset = (devAbs: number): number => Math.min(halfSpan, (devAbs / maxAbsDev) * halfSpan);
  const isoXOffset = toOffset(isoLimit);

  const hasAir = data.airMetrics.some((m) => m.outletMs !== null || m.airVolumeM3H !== null);
  const maxMs = Math.max(10, ...data.airMetrics.map((m) => m.outletMs ?? 0));
  const maxM3H = Math.max(10000, ...data.airMetrics.map((m) => m.airVolumeM3H ?? 0));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {/* 1. Gráfico Espelhado de Desvio de Débito ISO 16122 (±10%) */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-xs font-black text-[#114037] uppercase tracking-wide">
            Desvio de Débito por Nível (Esq. vs. Dir.)
          </h4>
          <span className="text-[10px] font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
            Limite ISO 16122: ±{isoLimit}%
          </span>
        </div>

        <svg viewBox="0 0 640 236" className="w-full h-auto" role="img" aria-label="Desvio de débito por nível com limite ISO 16122 de mais ou menos 10 por cento">
          <rect x="0" y="0" width="640" height="236" rx="12" fill="#F8FAFC" />
          <text x={centerX - 105} y="22" textAnchor="middle" fontSize="10" fontWeight="900" fill="#114037">LADO ESQUERDO (|Δ %|)</text>
          <text x={centerX + 105} y="22" textAnchor="middle" fontSize="10" fontWeight="900" fill="#114037">LADO DIREITO (|Δ %|)</text>

          {/* Eixo Central 0% e Linhas Vermelhas Normativas ±10% */}
          <line x1={centerX} y1="32" x2={centerX} y2="210" stroke="#64748B" strokeWidth="1.5" />
          <line x1={centerX - isoXOffset} y1="32" x2={centerX - isoXOffset} y2="210" stroke="#DC2626" strokeWidth="2" strokeDasharray="4 3" />
          <line x1={centerX + isoXOffset} y1="32" x2={centerX + isoXOffset} y2="210" stroke="#DC2626" strokeWidth="2" strokeDasharray="4 3" />
          <text x={centerX - isoXOffset} y="224" textAnchor="middle" fontSize="9" fontFamily="monospace" fontWeight="900" fill="#DC2626">±{isoLimit}% ISO</text>
          <text x={centerX + isoXOffset} y="224" textAnchor="middle" fontSize="9" fontFamily="monospace" fontWeight="900" fill="#DC2626">±{isoLimit}% ISO</text>
          <text x={centerX} y="224" textAnchor="middle" fontSize="9" fontFamily="monospace" fontWeight="700" fill="#64748B">0%</text>

          {data.levels.map((lv, lIdx) => {
            const baseY = 48 + lIdx * 54;
            return (
              <g key={lv.levelLabel}>
                <text x="12" y={baseY + 20} fontSize="9.5" fontWeight="800" fill="#114037">{lv.levelLabel}</text>
                {lv.entries.map((entry, eIdx) => {
                  const y = baseY + eIdx * 13;
                  const lw = entry.leftDevPct !== null ? toOffset(Math.abs(entry.leftDevPct)) : 0;
                  const rw = entry.rightDevPct !== null ? toOffset(Math.abs(entry.rightDevPct)) : 0;
                  const lExceeds = entry.leftDevPct !== null && Math.abs(entry.leftDevPct) > isoLimit;
                  const rExceeds = entry.rightDevPct !== null && Math.abs(entry.rightDevPct) > isoLimit;
                  return (
                    <g key={entry.slotIndex}>
                      {lw > 0 && (
                        <>
                          <rect x={centerX - lw} y={y} width={lw} height="9.5" rx="2.5" fill={lExceeds ? '#DC2626' : entry.color} />
                          <text x={Math.max(92, centerX - lw - 4)} y={y + 8} textAnchor="end" fontSize="8.5" fontFamily="monospace" fontWeight="700" fill={lExceeds ? '#B91C1C' : entry.color}>
                            {entry.leftDevPct! > 0 ? `+${fmt(entry.leftDevPct)}` : fmt(entry.leftDevPct)}%
                          </text>
                        </>
                      )}
                      {rw > 0 && (
                        <>
                          <rect x={centerX} y={y} width={rw} height="9.5" rx="2.5" fill={rExceeds ? '#DC2626' : entry.color} />
                          <text x={Math.min(630, centerX + rw + 4)} y={y + 8} textAnchor="start" fontSize="8.5" fontFamily="monospace" fontWeight="700" fill={rExceeds ? '#B91C1C' : entry.color}>
                            {entry.rightDevPct! > 0 ? `+${fmt(entry.rightDevPct)}` : fmt(entry.rightDevPct)}%
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      {/* 2. Gráfico Espelhado de Anemometria (m/s) & Volume de Ar (m³/h) */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-xs font-black text-[#114037] uppercase tracking-wide">
            Anemometria &amp; Caudal de Ar (m/s · m³/h)
          </h4>
          <span className="text-[10px] font-mono font-bold text-slate-500">Saída (Esq.) vs. Caudal Total (Dir.)</span>
        </div>

        {!hasAir ? (
          <div className="py-12 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-100">
            Sem medições de anemometria registadas nos ensaios selecionados.
          </div>
        ) : (
          <svg viewBox="0 0 640 236" className="w-full h-auto" role="img" aria-label="Velocidade e volume de ar por ensaio comparado">
            <rect x="0" y="0" width="640" height="236" rx="12" fill="#F8FAFC" />
            <text x={centerX - 110} y="22" textAnchor="middle" fontSize="10" fontWeight="900" fill="#114037">VELOCIDADE SAÍDA (m/s)</text>
            <text x={centerX + 110} y="22" textAnchor="middle" fontSize="10" fontWeight="900" fill="#114037">VOLUME DE AR (m³/h)</text>
            <line x1={centerX} y1="32" x2={centerX} y2="210" stroke="#64748B" strokeWidth="1.5" />

            {data.airMetrics.map((m, idx) => {
              const y = 52 + idx * 54;
              const msW = m.outletMs ? Math.max(6, (m.outletMs / maxMs) * 190) : 0;
              const volW = m.airVolumeM3H ? Math.max(6, (m.airVolumeM3H / maxM3H) * 190) : 0;
              return (
                <g key={m.slotIndex}>
                  <text x={centerX} y={y - 6} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#114037">
                    {m.label}{m.ptoRpm ? ` · ${Math.round(m.ptoRpm)} RPM` : ''}
                  </text>
                  <rect x={centerX - 190} y={y} width="190" height="16" rx="4" fill="#E2E8F0" opacity="0.5" />
                  <rect x={centerX} y={y} width="190" height="16" rx="4" fill="#E2E8F0" opacity="0.5" />
                  {msW > 0 && (
                    <>
                      <rect x={centerX - msW} y={y} width={msW} height="16" rx="4" fill={m.color} />
                      <text x={Math.max(12, centerX - msW - 5)} y={y + 11.5} textAnchor="end" fontSize="9.5" fontFamily="monospace" fontWeight="800" fill={m.color}>
                        {fmt(m.outletMs, 1)} m/s
                      </text>
                    </>
                  )}
                  {volW > 0 && (
                    <>
                      <rect x={centerX} y={y} width={volW} height="16" rx="4" fill={m.color} opacity="0.82" />
                      <text x={Math.min(628, centerX + volW + 5)} y={y + 11.5} textAnchor="start" fontSize="9.5" fontFamily="monospace" fontWeight="800" fill={m.color}>
                        {Math.round(m.airVolumeM3H!).toLocaleString('pt-PT')} m³/h
                      </text>
                    </>
                  )}
                  {m.canopyMs !== null && (
                    <text x={centerX - 8} y={y + 29} textAnchor="end" fontSize="8.5" fontFamily="monospace" fill="#475569">
                      Na copa: {fmt(m.canopyMs, 1)} m/s
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
};
