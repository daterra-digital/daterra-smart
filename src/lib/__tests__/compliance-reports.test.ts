// src/lib/__tests__/compliance-reports.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canIssueOfficialReport,
  computeAnnualQuotaStatus,
  computeComplianceSha256,
  getRevisionRemainingMinutes,
  validateReportRevision
} from '../../features/compliance-reports/report-quota.service.ts';
import { validateComplianceGaps } from '../../features/compliance-reports/report-validator.service.ts';
import type { ComplianceIdentityLock, ComplianceReportRecord } from '../../features/compliance-reports/compliance-reports.types.ts';

const NOW_MS = Date.UTC(2026, 5, 15, 12, 0, 0);

const BASE_LOCK: ComplianceIdentityLock = {
  nif: '501234567',
  entityName: 'Quinta DATERRA Lda',
  cropId: '101',
  parcelarioIsip: '123456789-01',
  equipmentId: 'eq-uav-1',
  serialOrPlate: 'PT-UAV-001',
  finality: 'dgav_paa_pre'
};

function makeIssuedReport(overrides: Partial<ComplianceReportRecord> = {}): ComplianceReportRecord {
  const issuedAt = new Date(NOW_MS).toISOString();
  return {
    id: 1, uid: 'user-1', reportRef: 'DT-2026-0001', planTier: 'starter', finality: 'dgav_paa_pre',
    moment: 'pre_operacao', nif: BASE_LOCK.nif, cropId: BASE_LOCK.cropId, equipmentId: BASE_LOCK.equipmentId,
    identityLock: { ...BASE_LOCK }, includeAccessoryTechReport: false,
    selectedSections: ['identificacao_entidade', 'parcela_cultura'], payloadSnapshotJson: '{}',
    issuedAt, revisedAt: null, revisionCount: 0, status: 'issued', hashSha256: 'a'.repeat(64),
    createdAt: issuedAt, updatedAt: issuedAt, ...overrides
  };
}

describe('Etapa 3 — Relatórios & Conformidade (Quotas, Identity Lock, 60 min & Validador)', () => {
  it('1. Valida quotas anuais por escalão (Free 0, Starter 1 c/ trava NIF, Pro 3, Ultra 20..500, Enterprise)', () => {
    const freeQ = computeAnnualQuotaStatus({ planTier: 'free', reports: [], nowMs: NOW_MS });
    assert.equal(freeQ.annualQuota, 0);
    assert.equal(canIssueOfficialReport(freeQ, '501234567').allowed, false);

    // Starter: 1 relatório/ano + trava de 1 único NIF
    const starterEmpty = computeAnnualQuotaStatus({ planTier: 'starter', reports: [], nowMs: NOW_MS });
    assert.equal(starterEmpty.annualQuota, 1);
    assert.equal(canIssueOfficialReport(starterEmpty, '501234567').allowed, true);

    const starterWith1 = computeAnnualQuotaStatus({
      planTier: 'starter',
      extraReportCredits: 2,
      reports: [makeIssuedReport()],
      nowMs: NOW_MS
    });
    assert.equal(canIssueOfficialReport(starterWith1, '501234567').allowed, true);
    const nifBlocked = canIssueOfficialReport(starterWith1, '509999999');
    assert.equal(nifBlocked.allowed, false);
    assert.equal(nifBlocked.code, 'NIF_LIMIT_EXCEEDED');

    // Pro: 3/ano, até 2 NIFs
    const proQ = computeAnnualQuotaStatus({ planTier: 'pro', reports: [makeIssuedReport()], nowMs: NOW_MS });
    assert.equal(proQ.annualQuota, 3);
    assert.equal(canIssueOfficialReport(proQ, '509999999').allowed, true);

    // Ultra escalável (250/ano) + Multi-NIF
    const ultraQ = computeAnnualQuotaStatus({
      planTier: 'ultra',
      customAnnualReportQuota: 250,
      extraReportCredits: 15,
      reports: [makeIssuedReport()],
      nowMs: NOW_MS
    });
    assert.equal(ultraQ.annualQuota, 265);
    assert.equal(ultraQ.multiNif, true);
    assert.equal(ultraQ.multiUserTeam, false);

    // Enterprise: Multi-NIF + Multi-Equipa
    const entQ = computeAnnualQuotaStatus({ planTier: 'enterprise', customAnnualReportQuota: 500, reports: [], nowMs: NOW_MS });
    assert.equal(entQ.annualQuota, 500);
    assert.equal(entQ.multiNif, true);
    assert.equal(entQ.multiUserTeam, true);
  });

  it('2. Valida Identity Lock, janela única de 60 min para Rev. 1, bloqueio aos 61 min e Rev. 2 + SHA-256', async () => {
    const rep = makeIssuedReport();
    // Aos 30 minutos sem alterar Identity Lock -> permitido
    const ok30 = validateReportRevision(rep, { ...BASE_LOCK }, NOW_MS + 30 * 60_000);
    assert.equal(ok30.allowed, true);
    assert.equal(getRevisionRemainingMinutes(rep, NOW_MS + 30 * 60_000), 30);

    // Alteração de NIF, cropId, equipmentId ou finality -> rejeitado
    const badLock = validateReportRevision(rep, { ...BASE_LOCK, nif: '509999999', finality: 'anac_uas' }, NOW_MS + 10 * 60_000);
    assert.equal(badLock.allowed, false);
    assert.equal(badLock.code, 'IDENTITY_LOCK_VIOLATION');
    assert.ok(badLock.violatedFields?.includes('nif'));
    assert.ok(badLock.violatedFields?.includes('finality'));

    // Aos 61 minutos -> janela expirada
    const expired61 = validateReportRevision(rep, { ...BASE_LOCK }, NOW_MS + 61 * 60_000);
    assert.equal(expired61.allowed, false);
    assert.equal(expired61.code, 'WINDOW_EXPIRED');

    // Tentativa de Rev. 2 -> bloqueada
    const rev2 = validateReportRevision(makeIssuedReport({ revisionCount: 1, status: 'revised' }), { ...BASE_LOCK }, NOW_MS + 5 * 60_000);
    assert.equal(rev2.allowed, false);
    assert.equal(rev2.code, 'MAX_REVISIONS_REACHED');

    const sha = await computeComplianceSha256({ ref: rep.reportRef, lock: BASE_LOCK });
    assert.match(sha, /^[a-f0-9]{64}$/);
  });

  it('3. Valida detetor de lacunas regulamentares para DGAV, ANAC e CIPP (DL n.º 78/2020)', () => {
    const emptyBase = {
      moment: 'pre_operacao' as const,
      profile: {},
      culture: null,
      equipment: null,
      calibration: null,
      inspections: [],
      mapFeatures: [],
      efficiencyTests: [],
      operationDrafts: []
    };
    const dgavGaps = validateComplianceGaps({ ...emptyBase, finality: 'dgav_paa_pre' });
    assert.equal(dgavGaps.isReadyForOfficialIssue, false);
    assert.ok(dgavGaps.missingRequired.some((g) => g.fieldKey === 'autorizacaoOperadorAereoDgav'));

    const anacGaps = validateComplianceGaps({ ...emptyBase, finality: 'anac_uas' });
    assert.ok(anacGaps.missingRequired.some((g) => g.fieldKey === 'registoOperadorUasAnac'));

    const cippGaps = validateComplianceGaps({
      ...emptyBase,
      finality: 'cipp_iso16122',
      equipment: {
        id: 'eq-1', name: 'Pulverizador', type: '3D_AXIAL', tankCapacityL: 1000, workingWidthM: 12,
        nozzleSpacingCm: 50, defaultPressureBar: 8, defaultSpeedKmh: 6,
        iso16122Inspection: { pressureGaugeOk: false, antiDripValveOk: false, nozzleWearWithin10Pct: false }
      }
    });
    assert.ok(cippGaps.missingRequired.some((g) => g.fieldKey === 'cippSeloNumero'));
    assert.ok(cippGaps.missingRequired.some((g) => g.fieldKey === 'cippChecklistOk'));
  });

  it('4. Governança & Blindagem de Marca: <= 200 LOC, sem BOM, zero dark:, zero YOLO/DropScan/DropScope/SnapCard/Insumos', () => {
    const forbidden = /\b(yolo|dropscan|dropscope|snapcard|insumos)\b/i;
    const targets = [
      'src/features/compliance-reports/compliance-reports.types.ts',
      'src/features/compliance-reports/report-quota.service.ts',
      'src/features/compliance-reports/report-validator.service.ts',
      'src/features/compliance-reports/ComplianceReportModals.tsx',
      'src/features/compliance-reports/ComplianceReportHistoryList.tsx',
      'src/features/compliance-reports/ComplianceReportsSection.tsx',
      'src/features/application-efficiency/application-efficiency.types.ts',
      'src/features/application-efficiency/application-efficiency.service.ts',
      'src/features/application-efficiency/ApplicationEfficiencyModal.tsx',
      'src/features/settings/SettingsSubmenuNav.tsx'
    ];
    for (const rel of targets) {
      const buf = fs.readFileSync(path.resolve(rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${rel} não pode ter BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= 200, `${rel} excede 200 LOC (${loc})`);
      assert.ok(!text.includes('dark:'), `${rel} não pode conter classes dark:`);
      assert.ok(!forbidden.test(text), `${rel} contém marca externa ou termo proibido`);
      assert.ok(!/<select[\s>]/i.test(text), `${rel} não pode usar <select> nativo`);
      assert.ok(!/type=["']date["']/i.test(text), `${rel} não pode usar <input type="date"> nativo`);
    }
  });
});
