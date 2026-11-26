// src/services/pdf/spray-audit-pdf.charts.ts
// Gráficos vetoriais nativos em pdf-lib (100% offline): Distribuição de Bicos & Evolução Horária IRD

import { CONTENT_W, MARGIN_X, sanitizeWinAnsi, type PdfLayoutEngine } from './spray-audit-pdf.layout.ts';
import type { IrdChartPoint, NozzleSlotRow } from './spray-audit-pdf.types.ts';

function isLeftSide(side: string): boolean {
  const s = side.toLowerCase();
  return s.includes('esq') || s.includes('left');
}

function isRightSide(side: string): boolean {
  const s = side.toLowerCase();
  return s.includes('dir') || s.includes('right');
}

/**
 * Gráfico 4.7 — Perfil de Distribuição de Débitos dos Bicos (Esq. vs. Dir.).
 */
export function drawNozzleDistributionChart(layout: PdfLayoutEngine, slots: NozzleSlotRow[]): void {
  if (slots.length === 0) return;
  const leftSlots = slots.filter((s) => isLeftSide(s.side));
  const rightSlots = slots.filter((s) => isRightSide(s.side));
  const usePaired = leftSlots.length > 0 || rightSlots.length > 0;
  const rowCount = usePaired ? Math.max(leftSlots.length, rightSlots.length) : slots.length;
  const visibleRows = Math.min(rowCount, 14);
  const rowH = 11.5;
  const chartH = visibleRows * rowH + 34;

  layout.ensureSpace(chartH + 16);
  layout.drawSubTitle('4.7 Gráfico de Distribuição de Débitos (Esq. vs. Dir.)');

  const topY = layout.y;
  const boxBottom = topY - chartH;
  const { page, palette, fontRegular, fontBold } = layout;

  page.drawRectangle({ x: MARGIN_X, y: boxBottom, width: CONTENT_W, height: chartH, color: palette.zebraBg, borderColor: palette.border, borderWidth: 0.6 });

  const allFlows = slots.map((s) => (s.isActive ? (s.measuredFlowLMin ?? s.tabulatedFlowLMin) : 0));
  const maxFlow = Math.max(0.5, ...allFlows);
  const centerX = MARGIN_X + CONTENT_W / 2;
  const halfBarMax = CONTENT_W / 2 - 58;

  // Eixo central vertical
  page.drawLine({ start: { x: centerX, y: topY - 8 }, end: { x: centerX, y: boxBottom + 18 }, thickness: 0.8, color: palette.muted });
  page.drawText(sanitizeWinAnsi('Lado Esquerdo (L/min)'), { x: MARGIN_X + 10, y: topY - 11, size: 7, font: fontBold, color: palette.muted });
  page.drawText(sanitizeWinAnsi('Lado Direito (L/min)'), { x: centerX + 16, y: topY - 11, size: 7, font: fontBold, color: palette.muted });

  const drawBar = (slot: NozzleSlotRow | undefined, side: 'L' | 'R', rowY: number) => {
    if (!slot) return;
    const flow = slot.isActive ? (slot.measuredFlowLMin ?? slot.tabulatedFlowLMin) : 0;
    const barW = Math.max(slot.isActive ? 4 : 8, (flow / maxFlow) * halfBarMax);
    const barColor = !slot.isActive ? palette.border : slot.isOutOfTolerance ? palette.alertText : palette.accent;
    const xStart = side === 'L' ? centerX - 18 - barW : centerX + 18;
    page.drawRectangle({ x: xStart, y: rowY - 1, width: barW, height: 7.5, color: barColor });
    const flowTxt = slot.isActive ? flow.toFixed(2).replace('.', ',') : 'F';
    const txtX = side === 'L' ? Math.max(MARGIN_X + 4, xStart - 24) : Math.min(MARGIN_X + CONTENT_W - 24, xStart + barW + 4);
    page.drawText(flowTxt, { x: txtX, y: rowY + 0.5, size: 6.5, font: fontRegular, color: palette.text });
  };

  for (let i = 0; i < visibleRows; i += 1) {
    const rowY = topY - 22 - i * rowH;
    page.drawText(`N${i + 1}`, { x: centerX - 7, y: rowY + 0.5, size: 6.8, font: fontBold, color: palette.primary });
    if (usePaired) {
      drawBar(leftSlots[i], 'L', rowY);
      drawBar(rightSlots[i], 'R', rowY);
    } else {
      drawBar(slots[i], 'R', rowY);
    }
  }

  // Legenda inferior
  const legY = boxBottom + 5;
  page.drawRectangle({ x: MARGIN_X + 10, y: legY, width: 7, height: 7, color: palette.accent });
  page.drawText(sanitizeWinAnsi('Conforme <= 10%'), { x: MARGIN_X + 20, y: legY + 1, size: 6.8, font: fontRegular, color: palette.text });
  page.drawRectangle({ x: MARGIN_X + 115, y: legY, width: 7, height: 7, color: palette.alertText });
  page.drawText(sanitizeWinAnsi('Desvio Crítico > 10%'), { x: MARGIN_X + 125, y: legY + 1, size: 6.8, font: fontRegular, color: palette.text });
  page.drawRectangle({ x: MARGIN_X + 235, y: legY, width: 7, height: 7, color: palette.border });
  page.drawText(sanitizeWinAnsi('Fechado'), { x: MARGIN_X + 245, y: legY + 1, size: 6.8, font: fontRegular, color: palette.text });

  layout.y = boxBottom - 8;
}

/**
 * Gráfico 6.11 — Evolução Horária de Risco de Deriva (IRD 0–200%).
 */
export function drawIrdHourlyChart(layout: PdfLayoutEngine, points: IrdChartPoint[], acceptableLimitPct: number): void {
  const validPts = points.filter((p) => p.irdPct !== null);
  const chartH = 128;
  layout.ensureSpace(chartH + 22);
  layout.drawSubTitle('6.11 Gráfico de Evolução Horária IRD (0-200%)');

  const topY = layout.y;
  const boxBottom = topY - chartH;
  const { page, palette, fontRegular, fontBold } = layout;

  page.drawRectangle({ x: MARGIN_X, y: boxBottom, width: CONTENT_W, height: chartH, color: palette.zebraBg, borderColor: palette.border, borderWidth: 0.6 });

  if (validPts.length < 2) {
    page.drawText(sanitizeWinAnsi('Série horária IRD insuficiente para traçado gráfico (disponível com previsão horária ativa).'), {
      x: MARGIN_X + 12, y: boxBottom + chartH / 2, size: 7.5, font: fontRegular, color: palette.muted
    });
    layout.y = boxBottom - 8;
    return;
  }

  const plotL = MARGIN_X + 34, plotR = MARGIN_X + CONTENT_W - 14;
  const plotB = boxBottom + 24, plotT = topY - 12;
  const plotW = plotR - plotL, plotH = plotT - plotB;
  const yOf = (val: number) => plotB + (Math.min(200, Math.max(0, val)) / 200) * plotH;

  // Grelha Y (0, 50, 100, 150, 200)
  for (const tick of [0, 50, 100, 150, 200]) {
    const ty = yOf(tick);
    page.drawLine({
      start: { x: plotL, y: ty }, end: { x: plotR, y: ty },
      thickness: tick === 100 ? 0.9 : 0.4,
      color: tick === 100 ? palette.warnText : palette.border,
      dashArray: tick === 100 ? [4, 3] : undefined
    });
    page.drawText(`${tick}%`, { x: MARGIN_X + 6, y: ty - 2.5, size: 6.5, font: fontRegular, color: palette.muted });
  }

  // Linha verde do limiar aceitável da parcela
  const limY = yOf(acceptableLimitPct);
  page.drawLine({ start: { x: plotL, y: limY }, end: { x: plotR, y: limY }, thickness: 1.0, color: palette.accent });
  page.drawText(sanitizeWinAnsi(`Limiar ${acceptableLimitPct}%`), { x: plotR - 46, y: limY + 2.5, size: 6.3, font: fontBold, color: palette.okText });

  // Polilinha IRD e marcador da hora selecionada
  const coords = points.map((pt, idx) => ({
    x: plotL + (idx / Math.max(1, points.length - 1)) * plotW,
    y: pt.irdPct !== null ? yOf(pt.irdPct) : null,
    pt
  }));

  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1], curr = coords[i];
    if (prev.y !== null && curr.y !== null) {
      page.drawLine({ start: { x: prev.x, y: prev.y }, end: { x: curr.x, y: curr.y }, thickness: 1.5, color: palette.primary });
    }
  }

  const labelStep = Math.max(1, Math.ceil(coords.length / 8));
  coords.forEach((c, idx) => {
    if (idx % labelStep === 0 || idx === coords.length - 1) {
      page.drawText(sanitizeWinAnsi(c.pt.hourLabel), { x: c.x - 9, y: boxBottom + 13, size: 6.3, font: fontRegular, color: palette.muted });
    }
    if (c.pt.isSelected && c.y !== null) {
      page.drawCircle({ x: c.x, y: c.y, size: 3.8, color: palette.alertText, borderColor: palette.white, borderWidth: 1 });
      page.drawText(`${c.pt.irdPct}%`, { x: Math.min(plotR - 22, c.x + 5), y: Math.min(plotT - 6, c.y + 3), size: 6.8, font: fontBold, color: palette.alertText });
    }
  });

  // Legenda inferior
  page.drawText(sanitizeWinAnsi('Linha Verde Escuro: IRD horário | Tracejado: Ref. 100% | Linha Verde: Limiar Parcela | Ponto Vermelho: Hora selecionada'), {
    x: MARGIN_X + 10, y: boxBottom + 3.5, size: 6.2, font: fontRegular, color: palette.muted
  });

  layout.y = boxBottom - 8;
}
