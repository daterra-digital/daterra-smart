// src/services/pdf/field-inspection-pdf.generator.ts
// Orquestrador PDF Multi-Página 100% Offline de Vistorias de Campo (lazy-load pdf-lib)

import { PdfLayoutEngine, sanitizeWinAnsi, type PdfPalette } from './spray-audit-pdf.layout.ts';
import { formatPtDateTime, formatPtDecimal } from './spray-audit-pdf.mapper.ts';
import {
  FIELD_INSPECTION_CATEGORY_META,
  type FieldInspectionRecord
} from '../../features/field-inspections/field-inspection.types.ts';
import { formatKmlDateTimePt, formatPtDecimalKml } from '../../features/field-inspections/field-inspection-kml.service.ts';
import { formatAreaPt } from '../../features/field-inspections/field-inspection-geo.helper.ts';
import type { FieldInspectionPdfInput, FieldInspectionPdfPayload, FieldInspectionPdfPhotoItem } from './field-inspection-pdf.types.ts';
import { renderFieldInspectionSections } from './field-inspection-pdf.sections.ts';

export * from './field-inspection-pdf.types.ts';

const REVOKE_DELAY_MS = 1000;
const textOr = (v: string | null | undefined, fallback = 'N/D') => (v && v.trim().length > 0 ? v.trim() : fallback);

function buildInspectionReportId(compactStamp: string, parcelName: string, count: number): string {
  const seed = `${compactStamp}|${parcelName}|${count}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `DT-VIS-${compactStamp}-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6)}`;
}

async function resolvePhotoBytes(rec: FieldInspectionRecord & { photoBytes?: Uint8Array | null }): Promise<Uint8Array | null> {
  if (rec.photoBytes && rec.photoBytes.byteLength > 0) return rec.photoBytes;
  if (rec.photoBlob && typeof rec.photoBlob.arrayBuffer === 'function') {
    try {
      return new Uint8Array(await rec.photoBlob.arrayBuffer());
    } catch {
      return null;
    }
  }
  return null;
}

export async function buildFieldInspectionPdfPayload(input: FieldInspectionPdfInput): Promise<FieldInspectionPdfPayload> {
  const { ptDateTime, isoDate, compactStamp } = formatPtDateTime(input.issuedAt);
  const parcelName = textOr(input.parcel.name, 'Todas as Parcelas');
  const reportId = input.reportId ?? buildInspectionReportId(compactStamp, parcelName, input.records.length);

  const items: FieldInspectionPdfPhotoItem[] = [];
  for (const rec of input.records) {
    const photoBytes = await resolvePhotoBytes(rec);
    items.push({
      id: rec.id,
      title: rec.title,
      category: rec.category,
      categoryLabel: FIELD_INSPECTION_CATEGORY_META[rec.category]?.label ?? rec.category,
      cropName: rec.cropName,
      capturedAtPt: formatKmlDateTimePt(rec.capturedAt),
      coordinatesText: `${formatPtDecimalKml(rec.latitude, 5)} N, ${formatPtDecimalKml(rec.longitude, 5)} E`,
      accuracyText: rec.accuracyMeters !== null ? `±${formatPtDecimalKml(rec.accuracyMeters, 1)} m` : 'Mapa / Manual',
      notes: rec.notes || '',
      photoBytes
    });
  }

  const totalPins = input.mapFeatures.filter((f) => f.type === 'pin').length;
  const areaFeatures = input.mapFeatures.filter((f) => f.type === 'area');
  const totalAreaHa = areaFeatures.reduce((sum, f) => sum + (f.areaHectares ?? 0), 0);

  return {
    reportId,
    issuedAtPt: ptDateTime,
    issuedDateIso: isoDate,
    appVersion: input.appVersion,
    branding: input.branding,
    holder: {
      name: textOr(input.holder.name, 'Técnico / Aplicador'),
      companyName: textOr(input.holder.companyName, 'Exploração Agrícola'),
      nif: textOr(input.holder.nif),
      email: textOr(input.holder.email),
      phone: textOr(input.holder.phone),
      locationName: textOr(input.holder.locationName)
    },
    parcel: {
      name: parcelName,
      crop: textOr(input.parcel.crop, 'Diversas / Geral'),
      variety: textOr(input.parcel.variety),
      areaText: input.parcel.areaHa != null ? `${formatPtDecimal(input.parcel.areaHa, 2)} ha` : 'N/D',
      totalInspections: items.length,
      totalPins,
      totalAreas: areaFeatures.length,
      totalDelimitedAreaText: totalAreaHa > 0 ? formatAreaPt(totalAreaHa) : '0,00 ha'
    },
    items,
    features: input.mapFeatures
  };
}

export async function generateFieldInspectionPdfBytes(input: FieldInspectionPdfInput): Promise<Uint8Array> {
  const payload = await buildFieldInspectionPdfPayload(input);
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeWinAnsi(`Relatório de Vistorias de Campo - ${payload.reportId}`));
  pdfDoc.setAuthor('DATERRA Smart');
  pdfDoc.setSubject('Relatório Técnico de Vistorias de Campo e Evidências Fotográficas');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const palette: PdfPalette = {
    primary: rgb(0.067, 0.251, 0.216), accent: rgb(0.235, 0.651, 0.298),
    text: rgb(0.11, 0.15, 0.19), muted: rgb(0.38, 0.44, 0.50),
    footerGray: rgb(0.45, 0.48, 0.50), border: rgb(0.84, 0.87, 0.90),
    lightBg: rgb(0.95, 0.96, 0.96), zebraBg: rgb(0.97, 0.98, 0.98),
    alertBg: rgb(0.99, 0.94, 0.94), alertText: rgb(0.68, 0.11, 0.11),
    warnBg: rgb(1.0, 0.97, 0.88), warnText: rgb(0.58, 0.34, 0.04),
    okBg: rgb(0.92, 0.98, 0.94), okText: rgb(0.08, 0.42, 0.22),
    white: rgb(1, 1, 1), brandBoxBg: rgb(0.095, 0.32, 0.275)
  };

  const layout = new PdfLayoutEngine(
    pdfDoc, fontRegular, fontBold, palette,
    payload.reportId, payload.issuedAtPt, payload.branding,
    'Relatório de Vistorias de Campo'
  );

  await renderFieldInspectionSections(layout, payload);
  layout.applyFooters();

  return pdfDoc.save();
}

export async function downloadFieldInspectionPdf(input: FieldInspectionPdfInput): Promise<string> {
  const bytes = await generateFieldInspectionPdfBytes(input);
  const { isoDate } = formatPtDateTime(input.issuedAt);
  const filename = `daterra-vistorias-${isoDate}.pdf`;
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
