// src/features/application-efficiency/charts/CanopySilhouetteComparisonSvg.tsx
// Motor SVG de Silhueta de Copa Espelhada (#1..#12 + D1E/D1D) e Barras Agrupadas Horizontais (1-3 ensaios) (<= 190 LOC)

import React from 'react';
import {
  COMPARISON_SERIES_PALETTE,
  type CanopyMirroredSeries,
  type ComparisonMetricDef
} from '../efficiency-comparison.helper.ts';

export interface CanopySilhouetteComparisonSvgProps {
  series: CanopyMirroredSeries;
  metric: ComparisonMetricDef;
  assayLabels: readonly string[];
}

const fmtVal = (v: number | null, dec: number): string =>
  v === null ? '—' : v.toFixed(dec).replace('.', ',');

export const CanopySilhouetteComparisonSvg: React.FC<CanopySilhouetteComparisonSvgProps> = ({
  series, metric, assayLabels
}) => {
  const count = Math.max(1, assayLabels.length);
  const maxV = series.maxValue;

  if (series.mode !== 'vertical_12') {
    const rowH = 20 + count * 9;
    const h = 44 + series.horizontalBars.length * rowH;
    const barMaxW = 390;
    return (
      <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-xs font-black text-[#114037] uppercase tracking-wide">
            Distribuição por Posição ({series.mode === 'horizontal_plants' ? '3 Plantas × 4 Papéis' : 'Transecto #1–#12'}) — {metric.label}
          </h4>
          <span className="text-[10px] font-mono font-bold text-slate-500">Máx. escala: {fmtVal(maxV, metric.decimals)} {metric.unit}</span>
        </div>
        <svg viewBox={`0 0 640 ${h}`} className="w-full h-auto" role="img" aria-label={`Comparação horizontal de ${metric.label}`}>
          <rect x="0" y="0" width="640" height={h} rx="12" fill="#F8FAFC" />
          {series.horizontalBars.map((item, idx) => {
            const y0 = 20 + idx * rowH;
            return (
              <g key={item.index}>
                <text x="12" y={y0 + 13} fontSize="10" fontWeight="700" fill="#114037">{item.shortLabel}</text>
                {item.values.slice(0, count).map((val, sIdx) => {
                  const w = val !== null ? Math.max(3, (val / maxV) * barMaxW) : 0;
                  const color = COMPARISON_SERIES_PALETTE[sIdx]?.stroke ?? '#2563EB';
                  const by = y0 + 2 + sIdx * 8;
                  return (
                    <g key={sIdx}>
                      <rect x="180" y={by} width={barMaxW} height="6.5" rx="3" fill="#E2E8F0" opacity="0.55" />
                      {w > 0 && <rect x="180" y={by} width={w} height="6.5" rx="3" fill={color} />}
                      <text x="578" y={by + 6} fontSize="8.5" fontFamily="monospace" fontWeight="700" fill={color}>
                        {fmtVal(val, metric.decimals)}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // Modo Vertical (#1..#12 + Deriva Solo D1E/D1D)
  const leftTrunkX = 185;
  const rightTrunkX = 535;
  const maxBarW = 118;
  const barH = count === 3 ? 8 : count === 2 ? 10 : 14;
  const barGap = 2.5;
  const tierYs = [86, 168, 250];
  const svgH = series.hasGroundDrift ? 372 : 318;

  const renderMirroredBar = (
    anchorX: number,
    yCenter: number,
    direction: -1 | 1,
    values: Array<number | null>,
    slotBadge: string
  ) => {
    const groupH = count * barH + (count - 1) * barGap;
    const topY = yCenter - groupH / 2;
    return (
      <g>
        <text
          x={direction === -1 ? anchorX - 6 : anchorX + 6}
          y={topY - 4}
          textAnchor={direction === -1 ? 'end' : 'start'}
          fontSize="9.5"
          fontFamily="monospace"
          fontWeight="800"
          fill="#114037"
        >
          {slotBadge}
        </text>
        {values.slice(0, count).map((val, sIdx) => {
          const w = val !== null ? Math.max(3, (val / maxV) * maxBarW) : 0;
          const color = COMPARISON_SERIES_PALETTE[sIdx]?.stroke ?? '#2563EB';
          const y = topY + sIdx * (barH + barGap);
          const x = direction === -1 ? anchorX - w : anchorX;
          return (
            <g key={sIdx}>
              <rect
                x={direction === -1 ? anchorX - maxBarW : anchorX}
                y={y}
                width={maxBarW}
                height={barH}
                rx="3"
                fill="#E2E8F0"
                opacity="0.45"
              />
              {w > 0 && <rect x={x} y={y} width={w} height={barH} rx="3" fill={color} />}
              {val !== null && (
                <text
                  x={direction === -1 ? Math.max(8, x - 4) : Math.min(712, x + w + 4)}
                  y={y + barH - 1.5}
                  textAnchor={direction === -1 ? 'end' : 'start'}
                  fontSize="8.5"
                  fontFamily="monospace"
                  fontWeight="700"
                  fill={color}
                >
                  {fmtVal(val, metric.decimals)}
                </text>
              )}
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h4 className="text-xs font-black text-[#114037] uppercase tracking-wide">
          Silhueta de Copa Espelhada (#1–#12) — {metric.label}
        </h4>
        <span className="text-[10px] font-mono font-bold text-slate-500">
          Exterior ← Tronco → Interior · Escala máx.: {fmtVal(maxV, metric.decimals)} {metric.unit}
        </span>
      </div>
      <svg viewBox={`0 0 720 ${svgH}`} className="w-full h-auto" role="img" aria-label={`Silhueta de copa espelhada para ${metric.label}`}>
        <rect x="0" y="0" width="720" height={svgH} rx="14" fill="#F8FAFC" />

        {/* Cabeçalhos Árvore Esquerda e Árvore Direita */}
        <text x={leftTrunkX} y="24" textAnchor="middle" fontSize="11" fontWeight="900" fill="#114037">ÁRVORE ESQUERDA (#1–#6)</text>
        <text x={leftTrunkX - 56} y="39" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">EXTERIOR (#1–#3)</text>
        <text x={leftTrunkX + 56} y="39" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">INTERIOR (#4–#6)</text>

        <text x={rightTrunkX} y="24" textAnchor="middle" fontSize="11" fontWeight="900" fill="#114037">ÁRVORE DIREITA (#7–#12)</text>
        <text x={rightTrunkX - 56} y="39" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">EXTERIOR (#7–#9)</text>
        <text x={rightTrunkX + 56} y="39" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">INTERIOR (#10–#12)</text>

        {/* Silhuetas translúcidas de copa e troncos */}
        <ellipse cx={leftTrunkX} cy="168" rx="135" ry="118" fill="#DCFCE7" opacity="0.32" stroke="#86EFAC" strokeWidth="1.5" />
        <line x1={leftTrunkX} y1="54" x2={leftTrunkX} y2="300" stroke="#78350F" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        <ellipse cx={rightTrunkX} cy="168" rx="135" ry="118" fill="#DCFCE7" opacity="0.32" stroke="#86EFAC" strokeWidth="1.5" />
        <line x1={rightTrunkX} y1="54" x2={rightTrunkX} y2="300" stroke="#78350F" strokeWidth="4" strokeLinecap="round" opacity="0.7" />

        {/* Entrelinha central */}
        <line x1="360" y1="48" x2="360" y2="302" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="4 4" />
        <text x="360" y="302" textAnchor="middle" fontSize="9" fontWeight="800" fill="#64748B">ENTRELINHA</text>

        {/* Terços Superior / Médio / Inferior */}
        {series.verticalTiers.map((t, idx) => {
          const cy = tierYs[idx];
          return (
            <g key={t.tier}>
              <text x="360" y={cy + 3} textAnchor="middle" fontSize="9" fontWeight="800" fill="#1D734B">{t.tierLabel.toUpperCase()}</text>
              {renderMirroredBar(leftTrunkX - 4, cy, -1, t.leftExt, `#${t.leftExtIdx}`)}
              {renderMirroredBar(leftTrunkX + 4, cy, 1, t.leftInt, `#${t.leftIntIdx}`)}
              {renderMirroredBar(rightTrunkX - 4, cy, -1, t.rightExt, `#${t.rightExtIdx}`)}
              {renderMirroredBar(rightTrunkX + 4, cy, 1, t.rightInt, `#${t.rightIntIdx}`)}
            </g>
          );
        })}

        {/* Deriva no Solo (D1E / D1D) quando preenchida */}
        {series.hasGroundDrift && (
          <g>
            <line x1="20" y1="312" x2="700" y2="312" stroke="#D97706" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
            <text x="360" y="328" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#92400E">DERIVA / ESCORRIMENTO NO SOLO</text>
            {renderMirroredBar(leftTrunkX + 4, 348, 1, series.driftLeft, 'D1E · Solo Esq.')}
            {renderMirroredBar(rightTrunkX - 4, 348, -1, series.driftRight, 'D1D · Solo Dir.')}
          </g>
        )}
      </svg>
    </div>
  );
};
