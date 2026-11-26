// src/lib/__tests__/saas-gating.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  IDENTITY_LOCK_FIELDS,
  REPORT_CORRECTION_WINDOW_MINUTES,
  SAAS_GATING_MATRIX,
  SAAS_PLANS,
  SAAS_PLAN_HIERARCHY,
  ULTRA_SCALABLE_REPORT_TIERS,
  canAccessFeature,
  canCreateEntity,
  extractSubscriptionFromProfile,
  getIrdHorizonHours,
  getRequiredPlanForFeature,
  isTrialPlanActive,
  normalizePlanTier,
  normalizeSaasPlan,
  resolveAnnualReportQuota,
  resolveEffectivePlan,
  type SaasFeatureKey
} from '../../config/saas-gating.config.ts';

const NOW_MS = Date.UTC(2026, 10, 25, 12, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;

describe('Matriz de Gating SaaS 5 Escalões (Offline-First) — DATERRA Smart', () => {
  it('1. Valida os 5 planos, limites de entidades, quotas anuais e NIFs', () => {
    assert.deepEqual([...SAAS_PLANS], ['free', 'starter', 'pro', 'ultra', 'enterprise']);
    assert.equal(SAAS_GATING_MATRIX.free.baseAnnualReports, 0);
    assert.equal(SAAS_GATING_MATRIX.free.maxAllowedNifs, 0);
    assert.equal(SAAS_GATING_MATRIX.free.maxCrops, 1);
    assert.equal(getIrdHorizonHours('free'), 24);
    assert.equal(canCreateEntity('free', 'crop', 1), false);

    assert.equal(SAAS_GATING_MATRIX.starter.baseAnnualReports, 1);
    assert.equal(SAAS_GATING_MATRIX.starter.maxAllowedNifs, 1);
    assert.equal(SAAS_GATING_MATRIX.starter.multiNif, false);

    assert.equal(SAAS_GATING_MATRIX.pro.baseAnnualReports, 3);
    assert.equal(SAAS_GATING_MATRIX.pro.maxAllowedNifs, 2);
    assert.equal(SAAS_GATING_MATRIX.pro.multiNif, false);

    assert.equal(SAAS_GATING_MATRIX.ultra.baseAnnualReports, 20);
    assert.deepEqual([...SAAS_GATING_MATRIX.ultra.scalableReportTiers], [20, 50, 100, 250, 500]);
    assert.deepEqual([...ULTRA_SCALABLE_REPORT_TIERS], [20, 50, 100, 250, 500]);
    assert.equal(SAAS_GATING_MATRIX.ultra.multiNif, true);
    assert.equal(SAAS_GATING_MATRIX.ultra.multiUserTeam, false);
    assert.equal(SAAS_GATING_MATRIX.ultra.customPdfBranding, true);

    assert.equal(SAAS_GATING_MATRIX.enterprise.baseAnnualReports, 100);
    assert.equal(SAAS_GATING_MATRIX.enterprise.multiNif, true);
    assert.equal(SAAS_GATING_MATRIX.enterprise.multiUserTeam, true);
    assert.equal(SAAS_GATING_MATRIX.enterprise.customPdfBranding, true);

    for (const plan of ['starter', 'pro', 'ultra', 'enterprise'] as const) {
      assert.equal(SAAS_GATING_MATRIX[plan].maxCrops, Infinity);
      assert.equal(SAAS_GATING_MATRIX[plan].maxCalibrations, Infinity);
      assert.equal(getIrdHorizonHours(plan), 168);
      assert.equal(canCreateEntity(plan, 'calibration', 50), true);
    }
  });

  it('2. Valida quota anual escalável no Ultra/Enterprise + extraReportCredits e constantes anti-abuso', () => {
    assert.equal(resolveAnnualReportQuota('free', 50, 10), 0);
    assert.equal(resolveAnnualReportQuota('starter', 50, 2), 3);
    assert.equal(resolveAnnualReportQuota('pro', 50, 1), 4);
    assert.equal(resolveAnnualReportQuota('ultra', null, 0), 20);
    assert.equal(resolveAnnualReportQuota('ultra', 250, 15), 265);
    assert.equal(resolveAnnualReportQuota('ultra', 500, 0), 500);
    assert.equal(resolveAnnualReportQuota('enterprise', 350, 25), 375);

    assert.equal(REPORT_CORRECTION_WINDOW_MINUTES, 60);
    assert.deepEqual([...IDENTITY_LOCK_FIELDS], [
      'nif',
      'cropId',
      'parcelarioIsip',
      'equipmentId',
      'serialOrPlate',
      'reportPurpose'
    ]);
  });

  it('3. Valida feature flags nos 5 escalões', () => {
    const starterFeatures: SaasFeatureKey[] = [
      'bioclimaticEvolution24h', 'whatIfSimulator', 'pdfAuditReport', 'offlineFieldInspections'
    ];
    const proFeatures: SaasFeatureKey[] = [
      'multiClientManagement', 'uavFullProfilesAndBufferExport', 'satellitePhenology', 'wspAnalyzerPro'
    ];
    const ultraFeatures: SaasFeatureKey[] = ['postApplicationAudit', 'pulviScoreAssistant', 'customPdfBranding'];

    for (const f of [...starterFeatures, ...proFeatures, ...ultraFeatures]) {
      assert.equal(canAccessFeature('free', f), false);
      assert.equal(canAccessFeature('enterprise', f), true);
    }
    for (const f of starterFeatures) {
      assert.equal(canAccessFeature('starter', f), true);
      assert.equal(getRequiredPlanForFeature(f), 'starter');
    }
    for (const f of proFeatures) {
      assert.equal(canAccessFeature('starter', f), false);
      assert.equal(canAccessFeature('pro', f), true);
      assert.equal(getRequiredPlanForFeature(f), 'pro');
    }
    for (const f of ultraFeatures) {
      assert.equal(canAccessFeature('pro', f), false);
      assert.equal(canAccessFeature('ultra', f), true);
      assert.equal(getRequiredPlanForFeature(f), 'ultra');
    }
  });

  it('4. Valida retrocompatibilidade (pro_plus -> pro), hierarquia, trials e extração de perfil', () => {
    assert.ok(SAAS_PLAN_HIERARCHY.free < SAAS_PLAN_HIERARCHY.starter);
    assert.ok(SAAS_PLAN_HIERARCHY.starter < SAAS_PLAN_HIERARCHY.pro);
    assert.ok(SAAS_PLAN_HIERARCHY.pro < SAAS_PLAN_HIERARCHY.ultra);
    assert.ok(SAAS_PLAN_HIERARCHY.ultra < SAAS_PLAN_HIERARCHY.enterprise);

    assert.equal(normalizePlanTier('pro_plus'), 'pro');
    assert.equal(normalizeSaasPlan('Pro+'), 'pro');
    assert.equal(normalizePlanTier('starter'), 'starter');
    assert.equal(normalizePlanTier('ultra'), 'ultra');
    assert.equal(normalizePlanTier('admin'), 'enterprise');

    const trialEnd = NOW_MS + 30 * DAY_MS;
    assert.equal(resolveEffectivePlan({ basePlan: 'free', trialPlan: 'pro_plus', trialEndsAt: trialEnd, nowMs: NOW_MS }), 'pro');
    assert.equal(resolveEffectivePlan({ basePlan: 'free', trialPlan: 'pro', trialEndsAt: NOW_MS, nowMs: NOW_MS }), 'free');
    assert.equal(isTrialPlanActive('pro', trialEnd, NOW_MS), true);
    assert.equal(isTrialPlanActive('pro', NOW_MS, NOW_MS), false);

    const ultraProfile = extractSubscriptionFromProfile({
      plan: 'ultra',
      customAnnualReportQuota: 250,
      extraReportCredits: 10,
      creditsBalance: 30
    });
    assert.equal(ultraProfile.basePlan, 'ultra');
    assert.equal(ultraProfile.customAnnualReportQuota, 250);
    assert.equal(ultraProfile.extraReportCredits, 10);
    assert.equal(resolveAnnualReportQuota(ultraProfile.basePlan, ultraProfile.customAnnualReportQuota, ultraProfile.extraReportCredits), 260);
  });

  it('5. Governança: <= 200 LOC, UTF-8 sem BOM, zero dark: e zero palavra Insumos', () => {
    const targets = [
      'src/config/saas-gating.matrix.ts',
      'src/config/saas-gating.config.ts',
      'src/hooks/useSubscriptionGate.ts',
      'src/components/gating/FeatureGateBadge.tsx'
    ];
    for (const rel of targets) {
      const buf = fs.readFileSync(path.resolve(rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${rel} não pode ter BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= 200, `${rel} excede 200 LOC (${loc})`);
      assert.ok(!text.includes('dark:'), `${rel} não pode conter classes dark:`);
      assert.ok(!/insumos/i.test(text), `${rel} não pode conter a palavra Insumos`);
    }
  });
});
