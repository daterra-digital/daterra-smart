// src/services/pdf/compliance-pdf.generator.ts
// Orquestrador PDF Binário Oficial (Rascunho com Marca de Água / Emissão Selada SHA-256 / Re-Download) (<= 145 LOC)

import {
  PAGE_H,
  PAGE_W,
  PdfLayoutEngine,
  sanitizeWinAnsi,
  type PdfPalette
} from './spray-audit-pdf.layout.ts';
import { formatPtDateTime } from './spray-audit-pdf.mapper.ts';
import { COMPLIANCE_FINALITY_LABELS } from '../../features/compliance-reports/compliance-reports.types.ts';
import { renderComplianceRegulatorySections } from './compliance-regulatory-pdf.sections.ts';
import type { CompliancePdfInput, CompliancePdfOutput } from './compliance-pdf.types.ts';

export * from './compliance-pdf.types.ts';

const WATERMARK_TEXT = 'RASCUNHO DE CONFERÊNCIA — SEM VALOR TÉCNICO';

function buildSafeFileName(input: CompliancePdfInput, isoDate: string): string {
  const prefix = input.isDraft ? 'DATERRA_RASCUNHO' : 'DATERRA_OFICIAL';
  const slug = input.finality.toUpperCase();
  const ref = input.reportRef.replace(/[^A-Za-z0-9_-]+/g, '');
  return `${prefix}_${slug}_${ref}_${isoDate}.pdf`;
}

/**
 * Gera os bytes PDF oficiais (100% offline, lazy-load `pdf-lib`) com marca de água diagonal
 * em todas as páginas quando `isDraft === true`.
 */
export async function generateCompliancePdfBytes(input: CompliancePdfInput): Promise<CompliancePdfOutput> {
  const { PDFDocument, StandardFonts, rgb, degrees } = await import('pdf-lib');
  const { ptDateTime, isoDate } = formatPtDateTime(input.issuedAt);

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeWinAnsi(`${COMPLIANCE_FINALITY_LABELS[input.finality]} - ${input.reportRef}`));
  pdfDoc.setAuthor('DATERRA Smart');
  pdfDoc.setSubject(sanitizeWinAnsi(`Relatório de Conformidade (${input.versionLabel})`));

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

  const title = input.isDraft
    ? 'Relatório de Conformidade (Rascunho)'
    : 'Relatório Oficial de Conformidade';

  const layout = new PdfLayoutEngine(
    pdfDoc,
    fontRegular,
    fontBold,
    palette,
    input.reportRef,
    ptDateTime,
    input.branding,
    title
  );

  renderComplianceRegulatorySections(layout, input);
  layout.applyFooters();

  if (input.isDraft) {
    const wmColor = rgb(0.75, 0.18, 0.18);
    for (const page of layout.pages) {
      page.drawText(sanitizeWinAnsi(WATERMARK_TEXT), {
        x: 68,
        y: PAGE_H * 0.28,
        size: 22,
        font: fontBold,
        color: wmColor,
        opacity: 0.18,
        rotate: degrees(42)
      });
      page.drawText(sanitizeWinAnsi(WATERMARK_TEXT), {
        x: PAGE_W * 0.12,
        y: PAGE_H * 0.62,
        size: 18,
        font: fontBold,
        color: wmColor,
        opacity: 0.14,
        rotate: degrees(42)
      });
    }
  }

  const bytes = await pdfDoc.save();
  return { fileName: buildSafeFileName(input, isoDate), bytes };
}

export async function downloadCompliancePdf(input: CompliancePdfInput): Promise<CompliancePdfOutput> {
  const out = await generateCompliancePdfBytes(input);
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const copy = new Uint8Array(out.bytes.byteLength);
    copy.set(out.bytes);
    const url = URL.createObjectURL(new Blob([copy], { type: 'application/pdf' }));
    const a = Object.assign(document.createElement('a'), {
      href: url,
      download: out.fileName,
      style: 'display:none'
    });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return out;
}
