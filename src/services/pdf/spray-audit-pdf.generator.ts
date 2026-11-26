// src/services/pdf/spray-audit-pdf.generator.ts
// Orquestrador PDF Multi-Página 100% Offline com lazy-load de pdf-lib

import type { SprayAuditPdfPayload } from './spray-audit-pdf.types.ts';
import { PdfLayoutEngine, sanitizeWinAnsi, type PdfPalette } from './spray-audit-pdf.layout.ts';
import { renderProfileSections } from './spray-audit-pdf.sections-profiles.ts';
import { renderNozzleAndCalibrationSections } from './spray-audit-pdf.sections-nozzles.ts';
import { renderIrdAndSignatureSections } from './spray-audit-pdf.sections-ird.ts';
import { renderLegendSection } from './spray-audit-pdf.sections-legend.ts';

export { sanitizeWinAnsi };

const REVOKE_DELAY_MS = 1000;

/**
 * Gera os bytes do Relatório A4 Multi-Página 100% client-side (offline).
 * Usa lazy-load de `pdf-lib` para não inflacionar o bundle inicial da PWA.
 */
export async function generateSprayAuditPdfBytes(payload: SprayAuditPdfPayload): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeWinAnsi(`Relatório de Pulverização & Deriva - ${payload.identification.reportId}`));
  pdfDoc.setAuthor('DATERRA Smart');
  pdfDoc.setSubject('Relatório Técnico de Pulverização e Risco de Deriva');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const palette: PdfPalette = {
    primary: rgb(0.067, 0.251, 0.216),     // #114037
    accent: rgb(0.235, 0.651, 0.298),      // #3CA64C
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
    pdfDoc, fontRegular, fontBold, palette,
    payload.identification.reportId,
    payload.identification.issuedAtPt,
    payload.branding
  );

  renderProfileSections(layout, payload);
  renderNozzleAndCalibrationSections(layout, payload);
  renderIrdAndSignatureSections(layout, payload);
  renderLegendSection(layout);
  layout.applyFooters();

  return pdfDoc.save();
}

export async function downloadSprayAuditPdf(payload: SprayAuditPdfPayload): Promise<string> {
  const bytes = await generateSprayAuditPdfBytes(payload);
  const filename = `daterra-auditoria-pulverizacao-${payload.identification.issuedDateIso}.pdf`;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  return filename;
}
