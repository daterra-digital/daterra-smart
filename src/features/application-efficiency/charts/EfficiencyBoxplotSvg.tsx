// src/features/application-efficiency/charts/EfficiencyBoxplotSvg.tsx
// Diagrama de Extremos e Quartis (Boxplot) com Média (X), Mediana e Tabela de Evolução Δ % (<= 175 LOC)

import React from 'react';
import type { AssayComparisonRow, ComparisonMetricDef } from '../efficiency-comparison.helper.ts';

export interface EfficiencyBoxplotSvgProps {
  rows: readonly AssayComparisonRow[];
  metric: ComparisonMetricDef;
}

const fmt = (v: number | null | undefined, dec: number): string =>
  typeof v === 'number' && Number.isFinite(v) ? v.toFixed(dec).replace('.', ',') : '—';

const fmtDelta = (v: number | null, isBase: boolean): string => {
  if (isBase) return 'Base';
  if (v === null) return '—';
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toFixed(1).replace('.', ',')}%`;
};

export const EfficiencyBoxplotSvg: React.FC<EfficiencyBoxplotSvgProps> = ({ rows, metric }) => {
  const validRows = rows.filter((r) => r.stats !== null);
  const minDomain = 0;
  const maxDomain = Math.max(1, ...validRows.map((r) => r.stats!.max));
  const paddedMax = maxDomain * 1.12;

  const leftPad = 152;
  const rightPad = 42;
  const plotW = 640 - leftPad - rightPad;
  const rowH = 54;
  const svgH = 42 + Math.max(1, rows.length) * rowH + 26;

  const toX = (val: number): number => leftPad + ((val - minDomain) / (paddedMax - minDomain)) * plotW;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => minDomain + t * (paddedMax - minDomain));

  return (
    <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h4 className="text-xs font-black text-[#114037] uppercase tracking-wide">
          Diagrama de Extremos e Quartis (Boxplot) — {metric.label}
        </h4>
        <span className="text-[10px] font-bold text-slate-500">
          Caixa = Q1–Q3 · Linha = Mediana · Marca <strong className="text-[#114037]">×</strong> = Média
        </span>
      </div>

      <svg viewBox={`0 0 640 ${svgH}`} className="w-full h-auto" role="img" aria-label={`Boxplot comparativo de ${metric.label}`}>
        <rect x="0" y="0" width="640" height={svgH} rx="12" fill="#F8FAFC" />

        {/* Grelha vertical */}
        {ticks.map((tk, i) => {
          const x = toX(tk);
          return (
            <g key={i}>
              <line x1={x} y1="20" x2={x} y2={svgH - 26} stroke="#E2E8F0" strokeWidth="1" />
              <text x={x} y={svgH - 10} textAnchor="middle" fontSize="9" fontFamily="monospace" fontWeight="700" fill="#64748B">
                {fmt(tk, metric.decimals)}
              </text>
            </g>
          );
        })}

        {rows.map((row, idx) => {
          const cy = 44 + idx * rowH;
          const st = row.stats;
          const shortTitle = row.label.length > 21 ? `${row.label.slice(0, 20)}…` : row.label;
          return (
            <g key={row.assayId}>
              <text x="14" y={cy - 4} fontSize="10" fontWeight="800" fill={row.color.stroke}>{row.color.shortTag}</text>
              <text x="34" y={cy - 4} fontSize="10" fontWeight="800" fill="#114037">{shortTitle}</text>
              <text x="34" y={cy + 10} fontSize="8.5" fontFamily="monospace" fill="#64748B">
                {st ? `n=${st.count} · Med. ${fmt(st.median, metric.decimals)}` : 'Sem leituras'}
              </text>

              {st && (
                <g>
                  {/* Bigodes (Mínimo -> Máximo) */}
                  <line x1={toX(st.min)} y1={cy} x2={toX(st.max)} y2={cy} stroke={row.color.stroke} strokeWidth="2" />
                  <line x1={toX(st.min)} y1={cy - 8} x2={toX(st.min)} y2={cy + 8} stroke={row.color.stroke} strokeWidth="2" />
                  <line x1={toX(st.max)} y1={cy - 8} x2={toX(st.max)} y2={cy + 8} stroke={row.color.stroke} strokeWidth="2" />

                  {/* Caixa Interquartil (Q1 -> Q3) */}
                  <rect
                    x={toX(st.q1)}
                    y={cy - 12}
                    width={Math.max(4, toX(st.q3) - toX(st.q1))}
                    height="24"
                    rx="4"
                    fill={row.color.fill}
                    stroke={row.color.stroke}
                    strokeWidth="2"
                  />

                  {/* Linha da Mediana */}
                  <line x1={toX(st.median)} y1={cy - 12} x2={toX(st.median)} y2={cy + 12} stroke="#0F172A" strokeWidth="2.4" />

                  {/* Marcador X da Média */}
                  <g transform={`translate(${toX(st.mean)}, ${cy})`}>
                    <line x1="-4.5" y1="-4.5" x2="4.5" y2="4.5" stroke="#114037" strokeWidth="2.2" />
                    <line x1="-4.5" y1="4.5" x2="4.5" y2="-4.5" stroke="#114037" strokeWidth="2.2" />
                  </g>
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* Tabela síntese de quartis e evolução Δ % face ao Ensaio 1 */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-[11px] text-left">
          <thead className="bg-slate-50 text-[10px] uppercase font-black text-slate-600">
            <tr>
              <th className="px-2.5 py-2">Ensaio / Modalidade</th>
              <th className="px-2 py-2 text-right">Mín.</th>
              <th className="px-2 py-2 text-right">Q1</th>
              <th className="px-2 py-2 text-right">Mediana</th>
              <th className="px-2 py-2 text-right">Q3</th>
              <th className="px-2 py-2 text-right">Máx.</th>
              <th className="px-2 py-2 text-right">Média (×)</th>
              <th className="px-2.5 py-2 text-right">Δ % vs. E1</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono">
            {rows.map((r) => (
              <tr key={r.assayId} className="bg-white">
                <td className="px-2.5 py-2 font-sans font-bold text-[#114037] whitespace-nowrap">
                  <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle" style={{ backgroundColor: r.color.stroke }} />
                  {r.label}
                </td>
                <td className="px-2 py-2 text-right">{fmt(r.stats?.min, metric.decimals)}</td>
                <td className="px-2 py-2 text-right">{fmt(r.stats?.q1, metric.decimals)}</td>
                <td className="px-2 py-2 text-right font-bold">{fmt(r.stats?.median, metric.decimals)}</td>
                <td className="px-2 py-2 text-right">{fmt(r.stats?.q3, metric.decimals)}</td>
                <td className="px-2 py-2 text-right">{fmt(r.stats?.max, metric.decimals)}</td>
                <td className="px-2 py-2 text-right font-black text-[#114037]">{fmt(r.stats?.mean, metric.decimals)}</td>
                <td className={`px-2.5 py-2 text-right font-black ${r.slotIndex === 0 ? 'text-slate-500' : (r.deltaMeanPct ?? 0) >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {fmtDelta(r.deltaMeanPct, r.slotIndex === 0)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
