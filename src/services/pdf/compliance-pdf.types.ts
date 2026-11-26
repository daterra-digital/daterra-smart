// src/services/pdf/compliance-pdf.types.ts
// Contratos oficiais para Geradores PDF Binários de Relatórios & Conformidade (<= 110 LOC)

import type { HeaderBranding } from './spray-audit-pdf.layout.ts';
import type { EquipmentType } from '../../schemas/equipment.schema.ts';
import type {
  ComplianceIdentityLock,
  ComplianceReportFinality,
  ComplianceReportMoment,
  ComplianceSectionKey
} from '../../features/compliance-reports/compliance-reports.types.ts';
import type { CippDefectStatus } from '../../features/profiles/data/cipp-dgav-2021.ts';

export type CompliancePdfVersion = 'Original' | 'Rev. 1';

export interface CompliancePdfHolderInfo {
  entityName: string;
  nif: string;
  email?: string | null;
  phone?: string | null;
  cartaoAplicadorNumero?: string | null;
  cedulaTecnicoResponsavel?: string | null;
  registoOperadorUasAnac?: string | null;
  certificadoPilotoRemotoAnac?: string | null;
  autorizacaoOperadorAereoDgav?: string | null;
}

export interface CompliancePdfParcelInfo {
  name: string;
  cropType: string;
  variety?: string | null;
  areaHa?: number | null;
  locationLabel?: string | null;
  numeroParcelarioIsip?: string | null;
  lwaM2Ha?: number | null;
  trvM3Ha?: number | null;
  redeNatura2000?: boolean;
}

export interface CompliancePdfEquipmentInfo {
  name: string;
  type: EquipmentType;
  manufacturer?: string | null;
  model?: string | null;
  serialOrPlate?: string | null;
  tankCapacityL?: number | null;
  mtomKg?: number | null;
  cippSeloNumero?: string | null;
  cippEntidade?: string | null;
  cippValidade?: string | null;
}

export interface CompliancePdfCalibrationInfo {
  updatedAtPt?: string | null;
  volumeCalibradoLHa?: number | null;
  volumeEppoLHa?: number | null;
  pressaoBar?: number | null;
  velocidadeKmh?: number | null;
  debitoTotalLMin?: number | null;
  numBicosAtivos?: number | null;
}

export interface CompliancePdfMeteorologyInfo {
  locationLabel?: string | null;
  irdSummary?: string | null;
  windKmh?: number | null;
  temperatureC?: number | null;
  humidityPct?: number | null;
  deltaT?: number | null;
}

export interface CompliancePdfInput {
  reportRef: string;
  issuedAt: Date;
  isDraft: boolean;
  versionLabel: CompliancePdfVersion;
  hashSha256?: string | null;
  moment: ComplianceReportMoment;
  finality: ComplianceReportFinality;
  identityLock: ComplianceIdentityLock;
  selectedSections: readonly ComplianceSectionKey[];
  includeAnalyticalAnnex: boolean;
  branding: HeaderBranding;
  holder: CompliancePdfHolderInfo;
  parcel: CompliancePdfParcelInfo | null;
  equipment: CompliancePdfEquipmentInfo | null;
  calibration: CompliancePdfCalibrationInfo | null;
  meteorology?: CompliancePdfMeteorologyInfo | null;
  cippItemStates?: Readonly<Record<string, CippDefectStatus>>;
  inspectionsCount?: number;
  mapAreasCount?: number;
  efficiencySummaryText?: string | null;
  efficiencyDiagnosticText?: string | null;
  efficiencyDetail?: {
    granulometryLinePt?: string | null;
    symmetryLinePt?: string | null;
    nozzlePriorLinePt?: string | null;
    uavFlightLinePt?: string | null;
    positionRowsPt?: readonly string[];
  } | null;
  diagnosisSummaryText?: string | null;
  productionInputsSummary?: readonly string[];
  revisionNotes?: string | null;
}

export interface CompliancePdfOutput {
  fileName: string;
  bytes: Uint8Array;
}
