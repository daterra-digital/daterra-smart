// src/services/pdf/efficiency-report/efficiency-pdf-styles.templates.ts
// Os 3 Templates Oficiais de PDF da Etapa 6D (Técnico & Demonstrativo, Ensaio & Avaliação Aprofundada, Dossier de Conformidade) (<= 195 LOC)

import type { PdfLayoutEngine } from '../spray-audit-pdf.layout.ts';
import type { ApplicationEfficiencyTestRecord } from '../../../features/application-efficiency/application-efficiency.types.ts';
import {
  COMPARISON_METRICS,
  type ComparisonMetricId,
  buildComparisonSummary,
  getAssayDisplayLabel,
  getComparisonMetricDef
} from '../../../features/application-efficiency/efficiency-comparison.helper.ts';
import { computeVerticalSymmetrySummary } from '../../../features/application-efficiency/target-scheme.positions.ts';
import {
  type EfficiencyPdfStyleId,
  evaluateAssaysIso16122Verdict,
  formatPtDecimal,
  getEfficiencyPdfStyleDef
} from '../../../features/compliance-reports/efficiency-pdf-selection.helper.ts';
import {
  drawAirflowNozzlePdfChart,
  drawBoxplotPdfChart,
  drawCanopySilhouettePdfChart,
  drawHourlyWindPdfChart
} from './efficiency-pdf-charts.vector.ts';

export interface EfficiencyPdfTemplateContext {
  style: EfficiencyPdfStyleId;
  metricId: ComparisonMetricId;
  traceCode: string;
  entityName: string;
  nif: string;
  parcelName: string;
  equipmentName: string;
  calibrationSummary: string;
  assays: readonly ApplicationEfficiencyTestRecord[];
}

const fmtDelta = (v: number | null, isBase: boolean): string => {
  if (isBase) return 'Base';
  if (v === null) return 'N/D';
  return `${v > 0 ? '+' : ''}${formatPtDecimal(v, 1, '%')}`;
};

function renderExecutiveCore(layout: PdfLayoutEngine, ctx: EfficiencyPdfTemplateContext): void {
  const styleDef = getEfficiencyPdfStyleDef(ctx.style);
  const metric = getComparisonMetricDef(ctx.metricId);
  const rows = buildComparisonSummary(ctx.assays, ctx.metricId);
  const iso = evaluateAssaysIso16122Verdict(ctx.assays);

  layout.drawBanner(`${styleDef.title} (${styleDef.audienceTag}) — ${ctx.assays.length} ${ctx.assays.length === 1 ? 'ensaio' : 'ensaios'} | Rastreabilidade: ${ctx.traceCode}`, iso.compliant ? 'ok' : 'warning');

  layout.drawSectionTitle('1. Identificação Operacional & KPIs Principais');
  layout.drawTwoColRow('Entidade / Titular', ctx.entityName || 'Não indicado', 'NIF', ctx.nif || 'N/D');
  layout.drawTwoColRow('Cultura / Parcela', ctx.parcelName || 'Não indicada', 'Equipamento', ctx.equipmentName || 'Não indicado');
  layout.drawFullRow('Calibração Associada', ctx.calibrationSummary || 'Sem calibração associada');

  layout.drawZebraTable(
    [
      { label: 'Modalidade / Ensaio', width: 145 },
      { label: 'Data / Sub-bloco', width: 82 },
      { label: 'Cobertura (%)', width: 72 },
      { label: 'Densidade', width: 82 },
      { label: 'CV (%)', width: 58 },
      { label: 'Vento (m/s)', width: 80 }
    ],
    ctx.assays.map((a, idx) => {
      const windMs = typeof a.meteorologia?.ventoKmh === 'number' ? a.meteorologia.ventoKmh / 3.6 : null;
      return {
        cells: [
          `E${idx + 1} · ${getAssayDisplayLabel(a, idx)}`,
          `${a.dataEnsaio || a.createdAt.slice(0, 10)}${a.subBlockCode ? ` ${a.subBlockCode}` : ''}`,
          formatPtDecimal(a.summary.mediaCoberturaPct, 1, '%'),
          `${Math.round(a.summary.mediaDensidadeGotasCm2)} imp/cm2`,
          formatPtDecimal(a.summary.cvCoberturaPct, 1, '%'),
          formatPtDecimal(windMs, 1, 'm/s')
        ]
      };
    })
  );

  layout.drawSectionTitle(`2. Estatística de Quartis & Evolução (Antes vs. Depois) — ${metric.label}`);
  layout.drawZebraTable(
    [
      { label: 'Ensaio', width: 134 },
      { label: 'Mín.', width: 52 },
      { label: 'Q1', width: 52 },
      { label: 'Mediana', width: 60 },
      { label: 'Q3', width: 52 },
      { label: 'Máx.', width: 52 },
      { label: 'Média', width: 56 },
      { label: 'Δ % vs. E1', width: 61 }
    ],
    rows.map((r) => ({
      cells: [
        `${r.color.shortTag} ${r.label}`,
        formatPtDecimal(r.stats?.min, metric.decimals),
        formatPtDecimal(r.stats?.q1, metric.decimals),
        formatPtDecimal(r.stats?.median, metric.decimals),
        formatPtDecimal(r.stats?.q3, metric.decimals),
        formatPtDecimal(r.stats?.max, metric.decimals),
        formatPtDecimal(r.stats?.mean, metric.decimals),
        fmtDelta(r.deltaMeanPct, r.slotIndex === 0)
      ]
    }))
  );

  layout.drawSectionTitle(`3. Veredito Normativo ISO 16122 (±${iso.limitPct}%) & Recomendações Práticas`);
  layout.drawBanner(iso.headlinePt, iso.compliant ? 'ok' : 'critical');
  iso.detailsPt.forEach((d) => layout.drawFullRow('ISO 16122 (±10%)', d));
  ctx.assays.forEach((a, idx) => {
    const rec = a.technicalConclusionsPt?.trim() || a.diagnosticHeadlinePt?.trim();
    if (rec) layout.drawFullRow(`Recomendação E${idx + 1}`, rec);
  });
}

function renderDeepEvaluationExtras(layout: PdfLayoutEngine, ctx: EfficiencyPdfTemplateContext): void {
  layout.addPage(false);
  layout.drawSectionTitle('4. Painel Gráfico Vetorial Comparativo (Silhueta, Boxplot, ISO 16122 & Vento)');
  drawCanopySilhouettePdfChart(layout, ctx.assays, ctx.metricId);
  drawBoxplotPdfChart(layout, ctx.assays, ctx.metricId);
  drawAirflowNozzlePdfChart(layout, ctx.assays);
  drawHourlyWindPdfChart(layout, ctx.assays);

  layout.drawSectionTitle('5. Síntese Consolidada das 6 Variáveis Granulométricas');
  layout.drawZebraTable(
    [
      { label: 'Variável Granulométrica', width: 175 },
      { label: 'Ensaio 1 (Base)', width: 112 },
      { label: 'Ensaio 2 (Ajuste 1)', width: 116 },
      { label: 'Ensaio 3 (Ajuste 2)', width: 116 }
    ],
    COMPARISON_METRICS.map((m) => {
      const r = buildComparisonSummary(ctx.assays, m.id);
      const cell = (idx: number) =>
        r[idx]?.stats ? `${formatPtDecimal(r[idx].stats!.mean, m.decimals, m.unit)} (${fmtDelta(r[idx].deltaMeanPct, idx === 0)})` : '—';
      return { cells: [m.label, cell(0), cell(1), cell(2)] };
    })
  );
}

function renderAuditComplianceExtras(layout: PdfLayoutEngine, ctx: EfficiencyPdfTemplateContext): void {
  layout.drawSectionTitle('4. Rastreabilidade de Deriva no Solo (D1E / D1D) & Meteorologia');
  layout.drawZebraTable(
    [
      { label: 'Ensaio', width: 120 },
      { label: 'Data / Hora', width: 92 },
      { label: 'Temp. / HR / Vento', width: 145 },
      { label: 'D1E Solo Esq.', width: 81 },
      { label: 'D1D Solo Dir.', width: 81 }
    ],
    ctx.assays.map((a, idx) => {
      const sym = computeVerticalSymmetrySummary(a.collectors);
      const windMs = typeof a.meteorologia?.ventoKmh === 'number' ? a.meteorologia.ventoKmh / 3.6 : null;
      const meteo = `${formatPtDecimal(a.meteorologia?.temperaturaC, 1, 'C')} · ${formatPtDecimal(a.meteorologia?.humidadeRelativaPct, 0, '%')} · ${formatPtDecimal(windMs, 1, 'm/s')}`;
      return {
        cells: [
          `E${idx + 1} · ${getAssayDisplayLabel(a, idx)}`,
          `${a.dataEnsaio || a.createdAt.slice(0, 10)} ${a.createdAt.slice(11, 16)}`,
          meteo,
          formatPtDecimal(sym.driftLeftCovPct, 1, '%'),
          formatPtDecimal(sym.driftRightCovPct, 1, '%')
        ]
      };
    })
  );

  layout.drawSectionTitle('5. Declaração de Conformidade (GlobalG.A.P., PI, MPB, DGAV, ANAC, CIPP)');
  layout.drawFullRow('Código de Rastreabilidade', `${ctx.traceCode} (gerado 100% offline via DATERRA Smart)`);
  layout.drawFullRow('Critério Normativo', 'Desvios individuais de débito e simetria validados sob ISO 16122 (±10%) com isolamento de deriva D1E/D1D.');
  layout.ensureSpace(64);
  const ySig = layout.y - 34;
  layout.page.drawLine({ start: { x: 48, y: ySig }, end: { x: 250, y: ySig }, thickness: 0.8, color: layout.palette.muted });
  layout.page.drawLine({ start: { x: 320, y: ySig }, end: { x: 540, y: ySig }, thickness: 0.8, color: layout.palette.muted });
  layout.page.drawText('Assinatura do Técnico Responsável (Cédula)', { x: 58, y: ySig - 12, size: 7.5, font: layout.fontBold, color: layout.palette.muted });
  layout.page.drawText('Assinatura do Aplicador / Operador (Cartão DGAV)', { x: 326, y: ySig - 12, size: 7.5, font: layout.fontBold, color: layout.palette.muted });
  layout.y = ySig - 24;
}

export function renderEfficiencyPdfByStyle(layout: PdfLayoutEngine, ctx: EfficiencyPdfTemplateContext): void {
  renderExecutiveCore(layout, ctx);
  if (ctx.style === 'ensaio_avaliacao') renderDeepEvaluationExtras(layout, ctx);
  if (ctx.style === 'dossier_conformidade') renderAuditComplianceExtras(layout, ctx);
}
