// src/features/compliance-reports/report-quota.service.ts
// Motor de Quotas Anuais Estritas, Trava de NIF, Identity Lock e Janela de 60 Minutos (<= 175 LOC)

import {
  REPORT_CORRECTION_WINDOW_MINUTES,
  SAAS_GATING_MATRIX,
  normalizePlanTier,
  resolveAnnualReportQuota,
  type SaasPlan
} from '../../config/saas-gating.config.ts';
import type {
  ComplianceIdentityLock,
  ComplianceReportRecord
} from './compliance-reports.types.ts';

export const REVISION_WINDOW_MS = REPORT_CORRECTION_WINDOW_MINUTES * 60 * 1000;

export interface AnnualQuotaInput {
  planTier: SaasPlan | string; customAnnualReportQuota?: number | null;
  extraReportCredits?: number; reports: readonly ComplianceReportRecord[]; nowMs?: number;
}
export interface AnnualQuotaStatus {
  planTier: SaasPlan; year: number; annualQuota: number; usedThisYear: number; remaining: number;
  extraReportCredits: number; usedNifs: string[]; maxAllowedNifs: number; multiNif: boolean; multiUserTeam: boolean;
}
export interface IssueGuardResult {
  allowed: boolean; code?: 'FREE_PLAN_DRAFT_ONLY' | 'QUOTA_EXHAUSTED' | 'NIF_REQUIRED' | 'NIF_LIMIT_EXCEEDED';
  messagePt?: string; suggestedPlan?: SaasPlan;
}
export interface RevisionGuardResult {
  allowed: boolean; code?: 'NOT_ISSUED' | 'MAX_REVISIONS_REACHED' | 'WINDOW_EXPIRED' | 'IDENTITY_LOCK_VIOLATION';
  messagePt?: string; violatedFields?: string[]; remainingMinutes?: number;
}

export function normalizeNif(raw?: string | null): string {
  return (raw ?? '').replace(/\s+/g, '').trim().toUpperCase();
}

export function computeAnnualQuotaStatus(input: AnnualQuotaInput): AnnualQuotaStatus {
  const planTier = normalizePlanTier(input.planTier);
  const nowMs = input.nowMs ?? Date.now();
  const year = new Date(nowMs).getUTCFullYear();
  const limits = SAAS_GATING_MATRIX[planTier];
  const extraReportCredits = Math.max(0, Math.floor(input.extraReportCredits ?? 0));
  const annualQuota = resolveAnnualReportQuota(planTier, input.customAnnualReportQuota, extraReportCredits);

  const officialThisYear = input.reports.filter((r) => {
    if (r.status === 'draft') return false;
    const ms = Date.parse(r.issuedAt);
    return Number.isFinite(ms) && new Date(ms).getUTCFullYear() === year;
  });

  const usedNifs = Array.from(
    new Set(officialThisYear.map((r) => normalizeNif(r.identityLock?.nif || r.nif)).filter(Boolean))
  );
  const usedThisYear = officialThisYear.length;
  const remaining = Math.max(0, annualQuota - usedThisYear);

  return {
    planTier,
    year,
    annualQuota,
    usedThisYear,
    remaining,
    extraReportCredits,
    usedNifs,
    maxAllowedNifs: limits.maxAllowedNifs,
    multiNif: limits.multiNif,
    multiUserTeam: limits.multiUserTeam
  };
}

export function canIssueOfficialReport(
  quota: AnnualQuotaStatus,
  targetNifRaw: string
): IssueGuardResult {
  if (quota.planTier === 'free' || quota.annualQuota <= 0) {
    return {
      allowed: false,
      code: 'FREE_PLAN_DRAFT_ONLY',
      suggestedPlan: 'starter',
      messagePt: 'O plano Gratuito permite apenas rascunho de ecrã com marca de água. Atualize para Starter ou Pro para emitir relatórios oficiais.'
    };
  }
  const targetNif = normalizeNif(targetNifRaw);
  if (!targetNif) {
    return {
      allowed: false,
      code: 'NIF_REQUIRED',
      messagePt: 'Indique um NIF válido no Perfil do Utilizador antes de emitir o relatório oficial.'
    };
  }
  if (quota.remaining <= 0) {
    return {
      allowed: false,
      code: 'QUOTA_EXHAUSTED',
      suggestedPlan: quota.planTier === 'starter' ? 'pro' : 'ultra',
      messagePt: `Quota anual esgotada (${quota.usedThisYear}/${quota.annualQuota} relatórios em ${quota.year}). Adquira créditos extra ou atualize o plano.`
    };
  }
  if (!quota.multiNif && !quota.usedNifs.includes(targetNif) && quota.usedNifs.length >= quota.maxAllowedNifs) {
    const suggestedPlan: SaasPlan = quota.planTier === 'starter' ? 'pro' : 'ultra';
    return {
      allowed: false,
      code: 'NIF_LIMIT_EXCEEDED',
      suggestedPlan,
      messagePt: `O plano ${quota.planTier.toUpperCase()} está limitado a ${quota.maxAllowedNifs} NIF(s) por anuidade (vinculado: ${quota.usedNifs.join(', ')}). Atualize para ${suggestedPlan === 'pro' ? 'Pro ou Ultra' : 'Ultra'} para gerir múltiplos NIFs.`
    };
  }
  return { allowed: true };
}

export function getRevisionRemainingMinutes(report: ComplianceReportRecord, nowMs = Date.now()): number {
  if (report.status !== 'issued' || report.revisionCount >= 1) return 0;
  const issuedMs = Date.parse(report.issuedAt);
  if (!Number.isFinite(issuedMs)) return 0;
  const diff = issuedMs + REVISION_WINDOW_MS - nowMs;
  return diff > 0 ? Math.ceil(diff / 60_000) : 0;
}

export function validateReportRevision(
  report: ComplianceReportRecord,
  nextLock: ComplianceIdentityLock,
  nowMs = Date.now()
): RevisionGuardResult {
  if (report.status === 'draft') {
    return { allowed: false, code: 'NOT_ISSUED', messagePt: 'Apenas relatórios oficiais emitidos podem ser revistos.' };
  }
  if (report.revisionCount >= 1 || report.status === 'revised') {
    return { allowed: false, code: 'MAX_REVISIONS_REACHED', messagePt: 'Já foi utilizada a única revisão (Rev. 1) permitida. Para novas alterações é necessária nova emissão.' };
  }
  const issuedMs = Date.parse(report.issuedAt);
  if (!Number.isFinite(issuedMs) || nowMs - issuedMs > REVISION_WINDOW_MS) {
    return {
      allowed: false,
      code: 'WINDOW_EXPIRED',
      messagePt: `A janela única de ${REPORT_CORRECTION_WINDOW_MINUTES} minutos para retificação (Rev. 1) expirou. Emita um novo relatório oficial.`
    };
  }

  const prev = report.identityLock;
  const violatedFields: string[] = [];
  if (normalizeNif(prev.nif) !== normalizeNif(nextLock.nif)) violatedFields.push('nif');
  if (prev.entityName.trim() !== nextLock.entityName.trim()) violatedFields.push('entityName');
  if (prev.cropId.trim() !== nextLock.cropId.trim()) violatedFields.push('cropId');
  if (prev.parcelarioIsip.trim() !== nextLock.parcelarioIsip.trim()) violatedFields.push('parcelarioIsip');
  if (prev.equipmentId.trim() !== nextLock.equipmentId.trim()) violatedFields.push('equipmentId');
  if (prev.serialOrPlate.trim() !== nextLock.serialOrPlate.trim()) violatedFields.push('serialOrPlate');
  if (prev.finality !== nextLock.finality) violatedFields.push('finality');

  if (violatedFields.length > 0) {
    return {
      allowed: false,
      code: 'IDENTITY_LOCK_VIOLATION',
      violatedFields,
      messagePt: `Identity Lock ativo: não é permitido alterar campos nucleares em Rev. 1 (${violatedFields.join(', ')}).`
    };
  }
  return { allowed: true, remainingMinutes: getRevisionRemainingMinutes(report, nowMs) };
}

export async function computeComplianceSha256(payload: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
