// src/services/pdf/spray-audit-pdf.types.ts
// Contratos Zod e tipos do Relatório PDF de Pulverização & Deriva

import { z } from 'zod';

export const PppCategorySchema = z.enum(['fitofarmaceutico_dgav', 'bioprotecao_bioestimulacao']);
export type PppCategory = z.infer<typeof PppCategorySchema>;

export const SprayAuditPppInputSchema = z.object({
  category: PppCategorySchema,
  commercialName: z.string().min(1),
  avApv: z.string().optional().nullable(),
  distributorCompany: z.string().min(1),
  authorizationHolder: z.string().optional().nullable(),
  resistanceGroup: z.string().optional().nullable(),
  targetPest: z.string().optional().nullable(),
  authorizedDose: z.string().optional().nullable(),
  sprayVolume: z.string().optional().nullable(),
  safetyInterval: z.string().optional().nullable()
});

export const NozzleSlotInputSchema = z.object({
  position: z.string().min(1),
  side: z.string().optional().nullable(),
  modelAngleColor: z.string().min(1),
  isActive: z.boolean(),
  tabulatedFlowLMin: z.number().finite().nonnegative(),
  measuredFlowLMin: z.number().finite().nonnegative().optional().nullable()
});

export const IrdHourlyPointInputSchema = z.object({
  hourLabel: z.string().min(1),
  irdPct: z.number().finite().min(0).max(200).nullable(),
  isSelected: z.boolean().optional()
});

export const CustomBrandingInputSchema = z.object({
  enabled: z.boolean(),
  entityName: z.string().optional().nullable(),
  subtitle: z.string().optional().nullable()
});

export const SprayAuditRawInputSchema = z.object({
  reportId: z.string().min(1).optional(),
  issuedAt: z.union([z.date(), z.string(), z.number()]),
  appVersion: z.string().min(1).default('1.001'),
  locationName: z.string().min(1),
  latitude: z.number().finite().optional().nullable(),
  longitude: z.number().finite().optional().nullable(),
  customBranding: CustomBrandingInputSchema.optional().nullable(),
  // 1. Titular & Exploração
  holderName: z.string().optional().nullable(),
  holderEmail: z.string().optional().nullable(),
  holderPhone: z.string().optional().nullable(),
  companyName: z.string().optional().nullable(),
  nif: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  applicatorCard: z.string().optional().nullable(),
  // 2. Cultura / Parcela & Fenologia
  parcelName: z.string().optional().nullable(),
  cropName: z.string().optional().nullable(),
  variety: z.string().optional().nullable(),
  seasonLabel: z.string().optional().nullable(),
  areaHa: z.number().finite().nonnegative().optional().nullable(),
  trainingSystem: z.string().optional().nullable(),
  municipalityParish: z.string().optional().nullable(),
  phenologicalStage: z.string().optional().nullable(),
  geometry: z.enum(['2D', '3D']).optional().nullable(),
  rowDistanceM: z.number().finite().nonnegative().optional().nullable(),
  canopyHeightM: z.number().finite().nonnegative().optional().nullable(),
  canopyWidthM: z.number().finite().nonnegative().optional().nullable(),
  lwaM2Ha: z.number().finite().nonnegative().optional().nullable(),
  trvM3Ha: z.number().finite().nonnegative().optional().nullable(),
  eppoVolumeLHa: z.number().finite().nonnegative().optional().nullable(),
  sensitiveZoneDistanceM: z.number().finite().nonnegative().optional().nullable(),
  barrierOrCover: z.string().optional().nullable(),
  slopePct: z.number().finite().nonnegative().optional().nullable(),
  // 3. Equipamento & IPP
  isUav: z.boolean().default(false),
  equipmentName: z.string().optional().nullable(),
  equipmentTypeLabel: z.string().optional().nullable(),
  manufacturerModel: z.string().optional().nullable(),
  serialAndYear: z.string().optional().nullable(),
  tankCapacityL: z.number().finite().nonnegative().optional().nullable(),
  auxTanksText: z.string().optional().nullable(),
  pumpSummary: z.string().optional().nullable(),
  controlsSummary: z.string().optional().nullable(),
  manometerSummary: z.string().optional().nullable(),
  ippLastInspectionDate: z.string().optional().nullable(),
  ippExpiryDate: z.string().optional().nullable(),
  airflowConfiguredM3h: z.number().finite().nonnegative().optional().nullable(),
  airflowOptimalM3h: z.number().finite().nonnegative().optional().nullable(),
  // 4. Bicos
  nozzleProfileName: z.string().optional().nullable(),
  nozzleOrSdrt: z.string().optional().nullable(),
  nozzleBasePressureBar: z.number().finite().nonnegative().optional().nullable(),
  activeNozzlesCount: z.number().int().nonnegative().optional().nullable(),
  totalNozzlesCount: z.number().int().nonnegative().optional().nullable(),
  totalFlowLMin: z.number().finite().nonnegative().optional().nullable(),
  leftFlowLMin: z.number().finite().nonnegative().optional().nullable(),
  rightFlowLMin: z.number().finite().nonnegative().optional().nullable(),
  symmetryDeviationPct: z.number().finite().nonnegative().optional().nullable(),
  nozzleSlots: z.array(NozzleSlotInputSchema).optional().nullable(),
  // 5. Calibração & SHA-256
  calibrationName: z.string().optional().nullable(),
  pressureBar: z.number().finite().nonnegative().optional().nullable(),
  speedKmh: z.number().finite().nonnegative().optional().nullable(),
  sprayVolumeLHa: z.number().finite().nonnegative().optional().nullable(),
  transmissionGear: z.string().optional().nullable(),
  engineRpm: z.number().finite().nonnegative().optional().nullable(),
  ptoRpm: z.number().finite().nonnegative().optional().nullable(),
  canopyRetentionPct: z.number().finite().min(0).max(100).optional().nullable(),
  sha256Seal: z.string().optional().nullable(),
  whatIfMitigations: z.array(z.string()).optional().nullable(),
  operationalAlerts: z.array(z.string()).optional().nullable(),
  // 6. Meteorologia & IRD
  irdScorePct: z.number().finite().min(0).max(200).optional().nullable(),
  irdBandLabel: z.string().optional().nullable(),
  acceptableIrdLimitPct: z.number().finite().min(0).max(200).optional().nullable(),
  irdHourlySeries: z.array(IrdHourlyPointInputSchema).optional().nullable(),
  windSpeedKmh: z.number().finite().nonnegative().optional().nullable(),
  windGustsKmh: z.number().finite().nonnegative().optional().nullable(),
  windDirectionText: z.string().optional().nullable(),
  temperatureC: z.number().finite().optional().nullable(),
  humidityPct: z.number().finite().min(0).max(100).optional().nullable(),
  deltaTC: z.number().finite().optional().nullable(),
  precipitationMmH: z.number().finite().nonnegative().optional().nullable(),
  // PPP Opcional
  ppp: SprayAuditPppInputSchema.optional().nullable()
});

export type SprayAuditRawInput = z.input<typeof SprayAuditRawInputSchema>;

export interface NozzleSlotRow {
  position: string; side: string; modelAngleColor: string; isActive: boolean; statusLabel: string;
  tabulatedFlowLMin: number; measuredFlowLMin: number | null;
  tabulatedText: string; measuredText: string; deviationText: string; isOutOfTolerance: boolean;
}

export interface IrdChartPoint {
  hourLabel: string; irdPct: number | null; isSelected: boolean;
}

export interface SprayAuditPppSection {
  categoryLabel: string; commercialName: string; avApv: string; distributorCompany: string;
  authorizationHolder: string; resistanceGroup: string; targetPest: string;
  authorizedDose: string; sprayVolume: string; safetyInterval: string;
}

export interface SprayAuditPdfPayload {
  branding: { enabled: boolean; entityName: string; subtitle: string };
  identification: {
    reportId: string; issuedAtPt: string; issuedDateIso: string;
    locationName: string; coordinatesText: string; appVersion: string;
  };
  holder: {
    name: string; companyName: string; nif: string; email: string;
    phone: string; address: string; applicatorCard: string;
  };
  parcel: {
    name: string; crop: string; variety: string; seasonLabel: string; areaText: string;
    trainingSystem: string; municipalityParish: string; phenologicalStage: string; geometry: string;
    rowDistanceText: string; canopyDimsText: string; lwaText: string; trvText: string;
    eppoVolumeText: string; sensitiveZoneDistanceText: string; barrierOrCoverText: string; slopeText: string;
  };
  equipment: {
    modeLabel: 'Terrestre' | 'Drone UAV'; equipmentName: string; typeLabel: string;
    manufacturerModel: string; serialAndYear: string; tankCapacityText: string;
    auxTanksText: string; pumpSummary: string; controlsSummary: string; manometerSummary: string;
    airflowConfiguredText: string; airflowOptimalText: string;
    ippLastDateText: string; ippExpiryText: string; ippStatusLabel: string; isIppExpired: boolean;
  };
  nozzles: {
    profileName: string; nozzleOrSdrt: string; basePressureText: string;
    activeTotalText: string; totalFlowText: string; leftRightFlowText: string;
    symmetryText: string; isSymmetryOutOfTolerance: boolean; slots: NozzleSlotRow[];
  };
  calibration: {
    name: string; speedText: string; pressureText: string; airflowText: string;
    rowDistanceText: string; transmissionText: string; volumeVsEppoText: string;
    autonomyHaPerTankText: string; canopyRetentionText: string; tanksPerParcelText: string;
    sha256Seal: string;
  };
  meteoAndIrd: {
    irdScore: number | null; irdValueText: string; operationalState: string;
    acceptableLimitPct: number; acceptableLimitText: string; hourlySeries: IrdChartPoint[];
    windKmhText: string; windMsText: string; gustsText: string; windDirectionText: string;
    temperatureText: string; humidityText: string; deltaTText: string;
    deltaTAlert: boolean; deltaTAlertText: string | null;
    precipitationText: string; hasWashOffBlock: boolean; washOffBlockText: string | null;
    hasUavLegalBlock: boolean; uavLegalBlockText: string | null;
    whatIfMitigations: string[]; operationalAlerts: string[];
  };
  ppp: SprayAuditPppSection | null;
}
