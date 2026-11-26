// src/services/pdf/efficiency-report/efficiency-pdf-builder.generator.ts
// Orquestrador 100% offline (PDF-lib) para geração e download local dos 3 estilos de Relatório de Eficiência (<= 115 LOC)

import { PdfLayoutEngine, sanitizeWinAnsi, type PdfPalette } from '../spray-audit-pdf.layout.ts';
import { formatPtDateTime } from '../spray-audit-pdf.mapper.ts';
import type { ApplicationEfficiencyTestRecord } from '../../../features/application-efficiency/application-efficiency.types.ts';
import { MAX_COMPARED_ASSAYS, type ComparisonMetricId } from '../../../features/application-efficiency/efficiency-comparison.helper.ts';
import {
  type EfficiencyPdfStyleId,
  buildAuditTraceCode,
  getEfficiencyPdfStyleDef
} from '../../../features/compliance-reports/efficiency-pdf-selection.helper.ts';
import { renderEfficiencyPdfByStyle } from './efficiency-pdf-styles.templates.ts';

export interface EfficiencyPdfInput {
  style: EfficiencyPdfStyleId;
  metricId: ComparisonMetricId;
  issuedAt: Date;
  entityName: string;
  nif: string;
  parcelName: string;
  equipmentName: string;
  calibrationSummary: string;
  brandingEnabled?: boolean;
  brandingSubtitle?: string;
  assays: readonly ApplicationEfficiencyTestRecord[];
}

export interface EfficiencyPdfOutput {
  fileName: string;
  bytes: Uint8Array;
  style: EfficiencyPdfStyleId;
  assayCount: number;
  pageCount: number;
  traceCode: string;
}

export async function generateEfficiencyComparisonPdfBytes(input: EfficiencyPdfInput): Promise<EfficiencyPdfOutput> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const limited = input.assays.slice(0, MAX_COMPARED_ASSAYS);
  if (limited.length === 0) {
    throw new Error('Selecione pelo menos 1 ensaio de eficiência para gerar o relatório PDF.');
  }

  const styleDef = getEfficiencyPdfStyleDef(input.style);
  const traceCode = buildAuditTraceCode(limited, input.issuedAt);
  const { ptDateTime, isoDate } = formatPtDateTime(input.issuedAt);

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeWinAnsi(`${styleDef.title} - ${traceCode}`));
  pdfDoc.setAuthor('DATERRA Smart');
  pdfDoc.setSubject(sanitizeWinAnsi(`${styleDef.audienceTag} (${limited.length} ensaio(s))`));

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const palette: PdfPalette = {
    primary: rgb(0.067, 0.251, 0.216),
    accent: rgb(0.235, 0.651, 0.298),
    text: rgb(0.11, 0.15, 0.19),
    muted: rgb(0.38, 0.44, 0.50),
    footerGray: rgb(0.45, 0.48, 0.50),
    border: rgb(0.84, 0.87, 0.90),
    lightBg: rgb(0.95, 0.96, 0.96),
    zebraBg: rgb(0.97, 0.98, 0.98),
    alertBg: rgb(0.99, 0.94, 0.94),
    alertText: rgb(0.68, 0.11, 0.11),
    warnBg: rgb(1.0, 0.97, 0.88),
    warnText: rgb(0.58, 0.34, 0.04),
    okBg: rgb(0.92, 0.98, 0.94),
    okText: rgb(0.08, 0.42, 0.22),
    white: rgb(1, 1, 1),
    brandBoxBg: rgb(0.095, 0.32, 0.275)
  };

  const layout = new PdfLayoutEngine(
    pdfDoc, fontRegular, fontBold, palette, traceCode, ptDateTime,
    { enabled: Boolean(input.brandingEnabled), entityName: input.entityName || 'DATERRA Smart', subtitle: input.brandingSubtitle || '' },
    styleDef.title
  );

  renderEfficiencyPdfByStyle(layout, {
    style: input.style,
    metricId: input.metricId,
    traceCode,
    entityName: input.entityName,
    nif: input.nif,
    parcelName: input.parcelName,
    equipmentName: input.equipmentName,
    calibrationSummary: input.calibrationSummary,
    assays: limited
  });
  layout.applyFooters();

  const bytes = await pdfDoc.save();
  const fileName = `DATERRA_${styleDef.fileSlug}_${traceCode}_${isoDate}.pdf`;
  return { fileName, bytes, style: input.style, assayCount: limited.length, pageCount: layout.pages.length, traceCode };
}

export async function downloadEfficiencyComparisonPdf(input: EfficiencyPdfInput): Promise<EfficiencyPdfOutput> {
  const out = await generateEfficiencyComparisonPdfBytes(input);
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const copy = new Uint8Array(out.bytes.byteLength);
    copy.set(out.bytes);
    const url = URL.createObjectURL(new Blob([copy], { type: 'application/pdf' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: out.fileName, style: 'display:none' });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return out;
}
