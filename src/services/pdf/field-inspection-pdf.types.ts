// src/services/pdf/field-inspection-pdf.types.ts
// Contratos de dados para o Relatório PDF de Vistorias de Campo (com fotos JPEG embutidas)

import type { HeaderBranding } from './spray-audit-pdf.layout.ts';
import type {
  FieldInspectionCategory,
  FieldInspectionRecord,
  FieldMapFeatureRecord
} from '../../features/field-inspections/field-inspection.types.ts';

export interface FieldInspectionPdfPhotoItem {
  id?: number;
  title: string;
  category: FieldInspectionCategory;
  categoryLabel: string;
  cropName: string;
  capturedAtPt: string;
  coordinatesText: string;
  accuracyText: string;
  notes: string;
  photoBytes: Uint8Array | null;
}

export interface FieldInspectionPdfInput {
  reportId?: string;
  issuedAt: Date | string | number;
  appVersion: string;
  branding: HeaderBranding;
  holder: {
    name?: string | null;
    companyName?: string | null;
    nif?: string | null;
    email?: string | null;
    phone?: string | null;
    locationName?: string | null;
  };
  parcel: {
    name?: string | null;
    crop?: string | null;
    variety?: string | null;
    areaHa?: number | null;
  };
  records: ReadonlyArray<FieldInspectionRecord & { photoBytes?: Uint8Array | null }>;
  mapFeatures: readonly FieldMapFeatureRecord[];
}

export interface FieldInspectionPdfPayload {
  reportId: string;
  issuedAtPt: string;
  issuedDateIso: string;
  appVersion: string;
  branding: HeaderBranding;
  holder: {
    name: string;
    companyName: string;
    nif: string;
    email: string;
    phone: string;
    locationName: string;
  };
  parcel: {
    name: string;
    crop: string;
    variety: string;
    areaText: string;
    totalInspections: number;
    totalPins: number;
    totalAreas: number;
    totalDelimitedAreaText: string;
  };
  items: FieldInspectionPdfPhotoItem[];
  features: readonly FieldMapFeatureRecord[];
}
