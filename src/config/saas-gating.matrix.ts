// src/config/saas-gating.matrix.ts
// Definição da matriz SaaS de 5 escalões, quotas anuais e constantes anti-abuso (<= 160 LOC)

import { z } from 'zod';

export const SAAS_PLANS = ['free', 'starter', 'pro', 'ultra', 'enterprise'] as const;
export type SaasPlan = (typeof SAAS_PLANS)[number];
export type SubscriptionTier = SaasPlan;
export const SaasPlanSchema = z.enum(SAAS_PLANS);

export const SAAS_PLAN_HIERARCHY: Readonly<Record<SaasPlan, number>> = {
  free: 0,
  starter: 1,
  pro: 2,
  ultra: 3,
  enterprise: 4
};

export const SAAS_PLAN_LABELS: Readonly<Record<SaasPlan, string>> = {
  free: 'Gratuito',
  starter: 'Starter',
  pro: 'Pro',
  ultra: 'Ultra',
  enterprise: 'Enterprise'
};

export const ULTRA_SCALABLE_REPORT_TIERS = [20, 50, 100, 250, 500] as const;
export type UltraScalableReportTier = (typeof ULTRA_SCALABLE_REPORT_TIERS)[number];

/** Janela máxima (minutos) para 1 única revisão (Rev. 1) em campos não-nucleares. */
export const REPORT_CORRECTION_WINDOW_MINUTES = 60;

/** Campos de identidade bloqueados após emissão oficial (nunca editáveis em Rev. 1). */
export const IDENTITY_LOCK_FIELDS = [
  'nif',
  'cropId',
  'parcelarioIsip',
  'equipmentId',
  'serialOrPlate',
  'reportPurpose'
] as const;
export type IdentityLockField = (typeof IDENTITY_LOCK_FIELDS)[number];

export type SaasEntityKind = 'crop' | 'calibration';

export type SaasFeatureKey =
  | 'bioclimaticEvolution24h'
  | 'whatIfSimulator'
  | 'pdfAuditReport'
  | 'offlineFieldInspections'
  | 'multiClientManagement'
  | 'uavFullProfilesAndBufferExport'
  | 'satellitePhenology'
  | 'wspAnalyzerPro'
  | 'postApplicationAudit'
  | 'pulviScoreAssistant'
  | 'customPdfBranding';

export interface SaasPlanLimits extends Record<SaasFeatureKey, boolean> {
  maxCrops: number;
  maxCalibrations: number;
  irdForecastDays: number;
  /** Quota anual base de relatórios oficiais (não acumulativa entre anuidades). */
  baseAnnualReports: number;
  /** Número máximo de NIFs distintos permitidos (`Infinity` quando `multiNif === true`). */
  maxAllowedNifs: number;
  multiNif: boolean;
  multiUserTeam: boolean;
  /** Escalões anuais contratáveis (ex.: Ultra 20..500). */
  scalableReportTiers: readonly number[];
}

const STARTER_FLAGS = {
  bioclimaticEvolution24h: true,
  whatIfSimulator: true,
  pdfAuditReport: true,
  offlineFieldInspections: true
} as const;

const NO_STARTER_FLAGS = {
  bioclimaticEvolution24h: false,
  whatIfSimulator: false,
  pdfAuditReport: false,
  offlineFieldInspections: false
} as const;

const PRO_FLAGS = {
  multiClientManagement: true,
  uavFullProfilesAndBufferExport: true,
  satellitePhenology: true,
  wspAnalyzerPro: true
} as const;

const NO_PRO_FLAGS = {
  multiClientManagement: false,
  uavFullProfilesAndBufferExport: false,
  satellitePhenology: false,
  wspAnalyzerPro: false
} as const;

const ULTRA_FLAGS = {
  postApplicationAudit: true,
  pulviScoreAssistant: true,
  customPdfBranding: true
} as const;

const NO_ULTRA_FLAGS = {
  postApplicationAudit: false,
  pulviScoreAssistant: false,
  customPdfBranding: false
} as const;

export const SAAS_GATING_MATRIX: Readonly<Record<SaasPlan, Readonly<SaasPlanLimits>>> = {
  free: {
    maxCrops: 1,
    maxCalibrations: 1,
    irdForecastDays: 1,
    baseAnnualReports: 0,
    maxAllowedNifs: 0,
    multiNif: false,
    multiUserTeam: false,
    scalableReportTiers: [],
    ...NO_STARTER_FLAGS,
    ...NO_PRO_FLAGS,
    ...NO_ULTRA_FLAGS
  },
  starter: {
    maxCrops: Infinity,
    maxCalibrations: Infinity,
    irdForecastDays: 7,
    baseAnnualReports: 1,
    maxAllowedNifs: 1,
    multiNif: false,
    multiUserTeam: false,
    scalableReportTiers: [],
    ...STARTER_FLAGS,
    ...NO_PRO_FLAGS,
    ...NO_ULTRA_FLAGS
  },
  pro: {
    maxCrops: Infinity,
    maxCalibrations: Infinity,
    irdForecastDays: 7,
    baseAnnualReports: 3,
    maxAllowedNifs: 2,
    multiNif: false,
    multiUserTeam: false,
    scalableReportTiers: [],
    ...STARTER_FLAGS,
    ...PRO_FLAGS,
    ...NO_ULTRA_FLAGS
  },
  ultra: {
    maxCrops: Infinity,
    maxCalibrations: Infinity,
    irdForecastDays: 7,
    baseAnnualReports: 20,
    maxAllowedNifs: Infinity,
    multiNif: true,
    multiUserTeam: false,
    scalableReportTiers: ULTRA_SCALABLE_REPORT_TIERS,
    ...STARTER_FLAGS,
    ...PRO_FLAGS,
    ...ULTRA_FLAGS
  },
  enterprise: {
    maxCrops: Infinity,
    maxCalibrations: Infinity,
    irdForecastDays: 7,
    baseAnnualReports: 100,
    maxAllowedNifs: Infinity,
    multiNif: true,
    multiUserTeam: true,
    scalableReportTiers: [100, 250, 500, 1000],
    ...STARTER_FLAGS,
    ...PRO_FLAGS,
    ...ULTRA_FLAGS
  }
};
