// src/config/saas-gating.config.ts
// Motor canónico de Gating SaaS 5 Escalões (Offline-First) — DATERRA Smart (<= 175 LOC)

import { z } from 'zod';
import { normalizeStatusValue } from '../utils/userPlanNormalizer.ts';
import {
  SAAS_GATING_MATRIX,
  SAAS_PLANS,
  SAAS_PLAN_HIERARCHY,
  SaasPlanSchema,
  type SaasEntityKind,
  type SaasFeatureKey,
  type SaasPlan
} from './saas-gating.matrix.ts';

export * from './saas-gating.matrix.ts';

export interface EffectivePlanInput {
  basePlan: SaasPlan | string;
  trialPlan?: SaasPlan | string | null;
  trialEndsAt?: number | string | Date | null;
  nowMs: number;
}

export interface SubscriptionSnapshotState {
  basePlan: SaasPlan;
  trialPlan: SaasPlan | null;
  trialEndsAt: number | null;
  creditsBalance: number;
  customAnnualReportQuota: number | null;
  extraReportCredits: number;
}

export const SubscriptionSnapshotSchema = z.object({
  uid: z.string().min(1),
  basePlan: SaasPlanSchema,
  trialPlan: SaasPlanSchema.nullable(),
  trialEndsAt: z.number().finite().nullable(),
  creditsBalance: z.number().finite().min(0),
  customAnnualReportQuota: z.number().finite().positive().nullable().optional().default(null),
  extraReportCredits: z.number().finite().min(0).optional().default(0),
  updatedAtMs: z.number().finite()
});
export type CachedSubscriptionSnapshot = z.infer<typeof SubscriptionSnapshotSchema>;

const ENTERPRISE_ALIASES = new Set([
  'enterprise', 'corporate', 'business', 'empresa', 'cooperativa', 'central', 'cipp',
  'admin', 'administrator', 'superadmin', 'staff', 'owner', 'root', 'internal', 'interno'
]);
const ULTRA_ALIASES = new Set(['ultra', 'b2b', 'prestador', 'consultor', 'agronomo']);
const PRO_ALIASES = new Set([
  'pro', 'pro_plus', 'pro+', 'proplus', 'pro-plus', 'pro plus',
  'plus', 'premium', 'profissional', 'professional', 'ia', 'ai', 'paid', 'pago', 'moodle_trial'
]);
const STARTER_ALIASES = new Set(['starter', 'agricultor', 'individual', 'base', 'essencial']);

export function normalizePlanTier(raw: unknown): SaasPlan {
  if (typeof raw !== 'string') return 'free';
  const clean = raw.trim().toLowerCase().replace(/^plano[\s_-]+/, '').replace(/^plan[\s_-]+/, '').trim();
  if (!clean) return 'free';
  if (ENTERPRISE_ALIASES.has(clean)) return 'enterprise';
  if (ULTRA_ALIASES.has(clean)) return 'ultra';
  if (PRO_ALIASES.has(clean)) return 'pro';
  if (STARTER_ALIASES.has(clean)) return 'starter';
  return 'free';
}

export const normalizeSaasPlan = normalizePlanTier;

export function parseTimestampMs(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (raw instanceof Date) return Number.isFinite(raw.getTime()) ? raw.getTime() : null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^\d+$/.test(trimmed)) return Number(trimmed);
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (typeof raw === 'object') {
    const obj = raw as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof obj.toMillis === 'function') {
      const ms = obj.toMillis();
      return Number.isFinite(ms) ? ms : null;
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      const nanos = typeof obj.nanoseconds === 'number' && Number.isFinite(obj.nanoseconds) ? obj.nanoseconds : 0;
      return obj.seconds * 1000 + Math.floor(nanos / 1_000_000);
    }
  }
  return null;
}

export function resolveEffectivePlan({ basePlan, trialPlan, trialEndsAt, nowMs }: EffectivePlanInput): SaasPlan {
  const safeBase = normalizePlanTier(basePlan);
  const trialEndMs = parseTimestampMs(trialEndsAt);
  if (trialPlan && trialEndMs !== null && trialEndMs > nowMs) {
    const safeTrial = normalizePlanTier(trialPlan);
    return SAAS_PLAN_HIERARCHY[safeTrial] > SAAS_PLAN_HIERARCHY[safeBase] ? safeTrial : safeBase;
  }
  return safeBase;
}

export function isTrialPlanActive(
  trialPlan: SaasPlan | null | undefined,
  trialEndsAt: number | null | undefined,
  nowMs: number
): boolean {
  return Boolean(trialPlan && trialEndsAt !== null && trialEndsAt !== undefined && trialEndsAt > nowMs);
}

export function canAccessFeature(plan: SaasPlan | string, featureKey: SaasFeatureKey): boolean {
  return SAAS_GATING_MATRIX[normalizePlanTier(plan)][featureKey];
}

export function canCreateEntity(plan: SaasPlan | string, entity: SaasEntityKind, currentCount: number): boolean {
  const safeCount = Number.isFinite(currentCount) ? Math.max(0, currentCount) : 0;
  const limits = SAAS_GATING_MATRIX[normalizePlanTier(plan)];
  return safeCount < (entity === 'crop' ? limits.maxCrops : limits.maxCalibrations);
}

export function getIrdHorizonHours(plan: SaasPlan | string): number {
  return SAAS_GATING_MATRIX[normalizePlanTier(plan)].irdForecastDays * 24;
}

export function getRequiredPlanForFeature(featureKey: SaasFeatureKey): SaasPlan {
  for (const plan of SAAS_PLANS) {
    if (SAAS_GATING_MATRIX[plan][featureKey]) return plan;
  }
  return 'enterprise';
}

export function resolveAnnualReportQuota(
  plan: SaasPlan | string,
  customAnnualReportQuota?: number | null,
  extraReportCredits = 0
): number {
  const safePlan = normalizePlanTier(plan);
  if (safePlan === 'free') return 0;
  const base = SAAS_GATING_MATRIX[safePlan].baseAnnualReports;
  const safeExtra = Number.isFinite(extraReportCredits) && extraReportCredits > 0 ? Math.floor(extraReportCredits) : 0;
  const allowsCustom = safePlan === 'ultra' || safePlan === 'enterprise';
  const contracted =
    allowsCustom && typeof customAnnualReportQuota === 'number' && Number.isFinite(customAnnualReportQuota) && customAnnualReportQuota > 0
      ? Math.floor(customAnnualReportQuota)
      : base;
  return contracted + safeExtra;
}

function readPosInt(raw: unknown): number | null {
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : null;
}

function readNonNegInt(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
}

export function extractSubscriptionFromProfile(rawProfile?: Record<string, unknown> | null): SubscriptionSnapshotState {
  if (!rawProfile || typeof rawProfile !== 'object') {
    return { basePlan: 'free', trialPlan: null, trialEndsAt: null, creditsBalance: 0, customAnnualReportQuota: null, extraReportCredits: 0 };
  }
  const nestedSub = rawProfile.subscription && typeof rawProfile.subscription === 'object'
    ? (rawProfile.subscription as Record<string, unknown>) : null;
  const nestedTrial = rawProfile.trial && typeof rawProfile.trial === 'object'
    ? (rawProfile.trial as Record<string, unknown>) : null;
  const isPrivilegedRole = rawProfile.isAdmin === true ||
    (typeof rawProfile.role === 'string' && ENTERPRISE_ALIASES.has(rawProfile.role.trim().toLowerCase()));
  const rawPlan = rawProfile.plan ?? rawProfile.subscriptionPlan ?? rawProfile.tier ?? nestedSub?.plan ?? nestedSub?.tier;
  const rawStatus = rawProfile.status ?? rawProfile.subscriptionStatus ?? nestedSub?.status;
  const status = normalizeStatusValue(rawStatus);
  const parsedBase = isPrivilegedRole ? 'enterprise' : normalizePlanTier(rawPlan);
  const basePlan: SaasPlan = isPrivilegedRole || status !== 'inactive' ? parsedBase : 'free';
  const rawTrialPlan = rawProfile.trialPlan ?? rawProfile.trial_plan ?? nestedSub?.trialPlan ?? nestedTrial?.plan;
  const trialEndsAt = parseTimestampMs(rawProfile.trialEndsAt ?? rawProfile.trial_ends_at ?? nestedSub?.trialEndsAt ?? nestedTrial?.endsAt);
  const trialPlan = rawTrialPlan ? normalizePlanTier(rawTrialPlan) : (status === 'trial' && trialEndsAt ? parsedBase : null);
  const creditsBalance = readNonNegInt(rawProfile.creditsBalance ?? rawProfile.credits_balance ?? rawProfile.credits ?? nestedSub?.creditsBalance);
  const customAnnualReportQuota = readPosInt(
    rawProfile.customAnnualReportQuota ?? rawProfile.custom_annual_report_quota ?? nestedSub?.customAnnualReportQuota
  );
  const extraReportCredits = readNonNegInt(
    rawProfile.extraReportCredits ?? rawProfile.extra_report_credits ?? nestedSub?.extraReportCredits
  );
  return { basePlan, trialPlan, trialEndsAt, creditsBalance, customAnnualReportQuota, extraReportCredits };
}
