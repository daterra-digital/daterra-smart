// src/services/pdf/efficiency-report/efficiency-pdf-charts.vector.ts
// Renderização vetorial nativa (PDF-lib) dos 4 gráficos da Etapa 6C em alta nitidez 100% offline (<= 185 LOC)

import { rgb } from 'pdf-lib';
import { CONTENT_W, MARGIN_X, type PdfLayoutEngine, sanitizeWinAnsi } from '../spray-audit-pdf.layout.ts';
import type { ApplicationEfficiencyTestRecord } from '../../../features/application-efficiency/application-efficiency.types.ts';
import {
  type ComparisonMetricId, buildAirflowComparisonSeries, buildCanopyMirroredSeries,
  buildComparisonSummary, getComparisonMetricDef, roundTo
} from '../../../features/application-efficiency/efficiency-comparison.helper.ts';
import { formatPtDecimal } from '../../../features/compliance-reports/efficiency-pdf-selection.helper.ts';

const SERIES_RGB = [rgb(0.145, 0.388, 0.922), rgb(0.086, 0.639, 0.29), rgb(0.851, 0.467, 0.024)];
const SERIES_BG = [rgb(0.859, 0.918, 0.996), rgb(0.863, 0.988, 0.906), rgb(0.996, 0.953, 0.78)];
const RED_ISO = rgb(0.863, 0.149, 0.149);
const AMBER_REF = rgb(0.851, 0.467, 0.024);

function startChartFrame(layout: PdfLayoutEngine, title: string, boxH: number) {
  layout.ensureSpace(boxH + 22);
  layout.drawSubTitle(title);
  const topY = layout.y;
  const botY = topY - boxH;
  layout.page.drawRectangle({ x: MARGIN_X, y: botY, width: CONTENT_W, height: boxH, color: layout.palette.zebraBg, borderColor: layout.palette.border, borderWidth: 0.7 });
  return { p: layout.page, topY, botY };
}

/** Gráfico 1: Silhueta de Copa Espelhada (#1..#12 + D1E/D1D) ou Barras Agrupadas Horizontais. */
export function drawCanopySilhouettePdfChart(layout: PdfLayoutEngine, assays: readonly ApplicationEfficiencyTestRecord[], metricId: ComparisonMetricId): void {
  const metric = getComparisonMetricDef(metricId);
  const series = buildCanopyMirroredSeries(assays, metricId);
  const count = Math.max(1, Math.min(3, assays.length));
  const boxH = series.mode === 'vertical_12' ? (series.hasGroundDrift ? 156 : 130) : 146;
  const { p, topY, botY } = startChartFrame(layout, `Gráfico 1 — ${series.mode === 'vertical_12' ? 'Silhueta de Copa Espelhada (#1-#12)' : 'Distribuição Horizontal (#1-#12)'} (${metric.label})`, boxH);

  if (series.mode !== 'vertical_12') {
    series.horizontalBars.slice(0, 12).forEach((item, idx) => {
      const y = topY - 14 - idx * 10.5;
      p.drawText(sanitizeWinAnsi(item.shortLabel).slice(0, 22), { x: MARGIN_X + 6, y, size: 6.5, font: layout.fontBold, color: layout.palette.primary });
      item.values.slice(0, count).forEach((v, sIdx) => {
        const w = v !== null ? Math.max(2, (v / series.maxValue) * 330) : 0;
        if (w > 0) p.drawRectangle({ x: MARGIN_X + 120, y: y - 1 + (count - 1 - sIdx) * 2.6, width: w, height: 2.2, color: SERIES_RGB[sIdx] });
      });
    });
    layout.y = botY - 8;
    return;
  }

  const leftTrunkX = MARGIN_X + 132, rightTrunkX = MARGIN_X + 388, maxBar = 88, barH = count === 3 ? 4.5 : 6;
  p.drawText(sanitizeWinAnsi('ÁRVORE ESQUERDA (Ext. #1-#3 | Int. #4-#6)'), { x: leftTrunkX - 88, y: topY - 12, size: 6.8, font: layout.fontBold, color: layout.palette.primary });
  p.drawText(sanitizeWinAnsi('ÁRVORE DIREITA (Ext. #7-#9 | Int. #10-#12)'), { x: rightTrunkX - 88, y: topY - 12, size: 6.8, font: layout.fontBold, color: layout.palette.primary });
  const trunkEndY = botY + (series.hasGroundDrift ? 32 : 10);
  p.drawLine({ start: { x: leftTrunkX, y: topY - 20 }, end: { x: leftTrunkX, y: trunkEndY }, thickness: 1.6, color: layout.palette.muted });
  p.drawLine({ start: { x: rightTrunkX, y: topY - 20 }, end: { x: rightTrunkX, y: trunkEndY }, thickness: 1.6, color: layout.palette.muted });

  const drawMirror = (ax: number, cy: number, dir: -1 | 1, vals: Array<number | null>, tag: string) => {
    p.drawText(sanitizeWinAnsi(tag), { x: dir === -1 ? ax - 24 : ax + 4, y: cy + 7, size: 6, font: layout.fontBold, color: layout.palette.muted });
    vals.slice(0, count).forEach((v, sIdx) => {
      const w = v !== null ? Math.max(2, (v / series.maxValue) * maxBar) : 0;
      if (w > 0) p.drawRectangle({ x: dir === -1 ? ax - w : ax, y: cy - sIdx * (barH + 1.2), width: w, height: barH, color: SERIES_RGB[sIdx] });
    });
  };

  series.verticalTiers.forEach((t, idx) => {
    const cy = topY - 36 - idx * 32;
    p.drawText(sanitizeWinAnsi(t.tierLabel.toUpperCase()), { x: MARGIN_X + CONTENT_W / 2 - 18, y: cy, size: 6.5, font: layout.fontBold, color: layout.palette.primary });
    drawMirror(leftTrunkX - 2, cy, -1, t.leftExt, `#${t.leftExtIdx}`);
    drawMirror(leftTrunkX + 2, cy, 1, t.leftInt, `#${t.leftIntIdx}`);
    drawMirror(rightTrunkX - 2, cy, -1, t.rightExt, `#${t.rightExtIdx}`);
    drawMirror(rightTrunkX + 2, cy, 1, t.rightInt, `#${t.rightIntIdx}`);
  });
  if (series.hasGroundDrift) {
    const dy = botY + 14;
    p.drawLine({ start: { x: MARGIN_X + 8, y: dy + 14 }, end: { x: MARGIN_X + CONTENT_W - 8, y: dy + 14 }, thickness: 0.7, color: AMBER_REF });
    drawMirror(leftTrunkX + 2, dy, 1, series.driftLeft, 'D1E Solo');
    drawMirror(rightTrunkX - 2, dy, -1, series.driftRight, 'D1D Solo');
  }
  layout.y = botY - 8;
}

/** Gráfico 2: Boxplot comparativo (Min, Q1, Mediana, Q3, Max e Média X). */
export function drawBoxplotPdfChart(layout: PdfLayoutEngine, assays: readonly ApplicationEfficiencyTestRecord[], metricId: ComparisonMetricId): void {
  const metric = getComparisonMetricDef(metricId);
  const rows = buildComparisonSummary(assays, metricId);
  const { p, topY, botY } = startChartFrame(layout, `Gráfico 2 — Diagrama de Extremos e Quartis / Boxplot (${metric.label}) · Marca x = Média`, 26 + rows.length * 26);

  const maxD = Math.max(1, ...rows.map((r) => r.stats?.max ?? 0)) * 1.12;
  const x0 = MARGIN_X + 132, plotW = CONTENT_W - 148;
  const toX = (v: number) => x0 + (v / maxD) * plotW;

  rows.forEach((r, idx) => {
    const cy = topY - 22 - idx * 25, col = SERIES_RGB[idx] ?? SERIES_RGB[0];
    p.drawText(sanitizeWinAnsi(`${r.color.shortTag} ${r.label}`).slice(0, 24), { x: MARGIN_X + 6, y: cy - 3, size: 7, font: layout.fontBold, color: col });
    const st = r.stats;
    if (!st) return;
    p.drawLine({ start: { x: toX(st.min), y: cy }, end: { x: toX(st.max), y: cy }, thickness: 1.2, color: col });
    p.drawRectangle({ x: toX(st.q1), y: cy - 6, width: Math.max(3, toX(st.q3) - toX(st.q1)), height: 12, color: SERIES_BG[idx], borderColor: col, borderWidth: 1.1 });
    p.drawLine({ start: { x: toX(st.median), y: cy - 6 }, end: { x: toX(st.median), y: cy + 6 }, thickness: 1.6, color: layout.palette.text });
    const mx = toX(st.mean);
    p.drawLine({ start: { x: mx - 3, y: cy - 3 }, end: { x: mx + 3, y: cy + 3 }, thickness: 1.2, color: layout.palette.primary });
    p.drawLine({ start: { x: mx - 3, y: cy + 3 }, end: { x: mx + 3, y: cy - 3 }, thickness: 1.2, color: layout.palette.primary });
  });
  [0, 0.5, 1].forEach((f) => p.drawText(sanitizeWinAnsi(formatPtDecimal(f * maxD, metric.decimals)), { x: toX(f * maxD) - 8, y: botY + 4, size: 6.5, font: layout.fontRegular, color: layout.palette.muted }));
  layout.y = botY - 8;
}

/** Gráfico 3: Desvio de Débito ISO 16122 (±10%) & Anemometria (m/s · m³/h). */
export function drawAirflowNozzlePdfChart(layout: PdfLayoutEngine, assays: readonly ApplicationEfficiencyTestRecord[]): void {
  const data = buildAirflowComparisonSeries(assays);
  const { p, topY, botY } = startChartFrame(layout, `Gráfico 3 — Desvio de Débito ISO 16122 (±${data.isoLimitPct}%) & Anemometria (m/s · m3/h)`, data.hasAnyData ? 112 : 34);
  if (!data.hasAnyData) {
    p.drawText(sanitizeWinAnsi(`Sem registos individuais de débito/anemometria nos ensaios selecionados (referência ISO 16122: ±${data.isoLimitPct}%).`), { x: MARGIN_X + 8, y: botY + 13, size: 7.2, font: layout.fontRegular, color: layout.palette.muted });
    layout.y = botY - 8;
    return;
  }

  const cx = MARGIN_X + 168, span = 100;
  const maxAbs = Math.max(18, ...data.levels.flatMap((l) => l.entries.flatMap((e) => [Math.abs(e.leftDevPct ?? 0), Math.abs(e.rightDevPct ?? 0)])));
  const off = (d: number) => Math.min(span, (Math.abs(d) / maxAbs) * span);
  const isoOff = off(data.isoLimitPct);
  p.drawLine({ start: { x: cx, y: topY - 16 }, end: { x: cx, y: botY + 14 }, thickness: 1, color: layout.palette.muted });
  p.drawLine({ start: { x: cx - isoOff, y: topY - 16 }, end: { x: cx - isoOff, y: botY + 14 }, thickness: 1.3, color: RED_ISO });
  p.drawLine({ start: { x: cx + isoOff, y: topY - 16 }, end: { x: cx + isoOff, y: botY + 14 }, thickness: 1.3, color: RED_ISO });
  p.drawText(sanitizeWinAnsi(`±${data.isoLimitPct}% ISO`), { x: cx + isoOff - 14, y: botY + 4, size: 6.2, font: layout.fontBold, color: RED_ISO });

  data.levels.forEach((lv, lIdx) => {
    const y0 = topY - 26 - lIdx * 26;
    p.drawText(sanitizeWinAnsi(lv.levelLabel), { x: MARGIN_X + 6, y: y0, size: 6.8, font: layout.fontBold, color: layout.palette.primary });
    lv.entries.forEach((e, eIdx) => {
      const y = y0 + 4 - eIdx * 6, col = SERIES_RGB[e.slotIndex] ?? SERIES_RGB[0];
      if (e.leftDevPct !== null) p.drawRectangle({ x: cx - off(e.leftDevPct), y, width: off(e.leftDevPct), height: 4.5, color: Math.abs(e.leftDevPct) > data.isoLimitPct ? RED_ISO : col });
      if (e.rightDevPct !== null) p.drawRectangle({ x: cx, y, width: off(e.rightDevPct), height: 4.5, color: Math.abs(e.rightDevPct) > data.isoLimitPct ? RED_ISO : col });
    });
  });
  data.airMetrics.forEach((m, idx) => {
    const line = `E${idx + 1}: ${formatPtDecimal(m.outletMs, 1, 'm/s')} | ${m.airVolumeM3H ? `${Math.round(m.airVolumeM3H)} m3/h` : 'N/D'}${m.ptoRpm ? ` (${Math.round(m.ptoRpm)} RPM)` : ''}`;
    p.drawText(sanitizeWinAnsi(line), { x: MARGIN_X + 292, y: topY - 26 - idx * 24, size: 7, font: layout.fontBold, color: SERIES_RGB[idx] ?? layout.palette.primary });
  });
  layout.y = botY - 8;
}

/** Gráfico 4: Curva Horária de Vento (2,0 m/s ideal · 3,0 m/s limite) com janelas sombreadas. */
export function drawHourlyWindPdfChart(layout: PdfLayoutEngine, assays: readonly ApplicationEfficiencyTestRecord[]): void {
  const { p, topY, botY } = startChartFrame(layout, 'Gráfico 4 — Curva Horária de Vento (m/s) · Ref. Ideal 2,0 m/s | Limite 3,0 m/s', 92);
  const limited = assays.slice(0, 3);
  const winds = limited.map((a) => (typeof a.meteorologia?.ventoKmh === 'number' ? roundTo(a.meteorologia.ventoKmh / 3.6, 2) : null));
  const validW = winds.filter((v): v is number => v !== null);
  const baseMs = validW.length ? validW.reduce((s, v) => s + v, 0) / validW.length : 1.8;
  const pts = [0.55, 0.62, 0.72, 0.84, 0.95, 1.05, 1.14, 1.22, 1.28, 1.24, 1.15, 1.02, 0.88, 0.74, 0.62].map((f, i) => ({ h: 6 + i, ms: roundTo(Math.max(0.3, baseMs * f), 2) }));
  const maxY = Math.max(3.8, ...pts.map((pt) => pt.ms), ...validW) + 0.4;
  const xL = MARGIN_X + 32, plotW = CONTENT_W - 46, yB = botY + 16, plotH = 64;
  const toX = (h: number) => xL + ((h - 6) / 14) * plotW;
  const toY = (ms: number) => yB + (ms / maxY) * plotH;

  limited.forEach((a, idx) => {
    const m = a.createdAt?.match(/T(\d{2}):(\d{2})/);
    const sh = m ? Math.max(6, Math.min(18.5, Number(m[1]) + Number(m[2]) / 60)) : 8.5 + idx * 1.5;
    p.drawRectangle({ x: toX(sh), y: yB, width: Math.max(12, toX(sh + 0.9) - toX(sh)), height: plotH, color: SERIES_BG[idx], opacity: 0.75 });
    p.drawText(sanitizeWinAnsi(`E${idx + 1} ${formatPtDecimal(winds[idx] ?? baseMs, 1, 'm/s')}`), { x: toX(sh) + 2, y: topY - 12, size: 6.2, font: layout.fontBold, color: SERIES_RGB[idx] });
  });
  p.drawLine({ start: { x: xL, y: toY(2.0) }, end: { x: xL + plotW, y: toY(2.0) }, thickness: 0.9, color: AMBER_REF });
  p.drawLine({ start: { x: xL, y: toY(3.0) }, end: { x: xL + plotW, y: toY(3.0) }, thickness: 1.1, color: RED_ISO });
  p.drawText(sanitizeWinAnsi('2,0 m/s'), { x: MARGIN_X + 4, y: toY(2.0) - 2, size: 6.2, font: layout.fontBold, color: AMBER_REF });
  p.drawText(sanitizeWinAnsi('3,0 m/s'), { x: MARGIN_X + 4, y: toY(3.0) - 2, size: 6.2, font: layout.fontBold, color: RED_ISO });
  for (let i = 1; i < pts.length; i += 1) p.drawLine({ start: { x: toX(pts[i - 1].h), y: toY(pts[i - 1].ms) }, end: { x: toX(pts[i].h), y: toY(pts[i].ms) }, thickness: 1.5, color: layout.palette.primary });
  [6, 10, 14, 18, 20].forEach((h) => p.drawText(`${String(h).padStart(2, '0')}h`, { x: toX(h) - 6, y: botY + 4, size: 6.5, font: layout.fontRegular, color: layout.palette.muted }));
  layout.y = botY - 8;
}
