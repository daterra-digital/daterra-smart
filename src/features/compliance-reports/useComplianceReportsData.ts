// src/features/compliance-reports/useComplianceReportsData.ts
// Hook de leitura Dexie reativa para Relatórios & Conformidade (<= 65 LOC)

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db.ts';
import type { ComplianceReportRecord } from './compliance-reports.types.ts';

export function useComplianceReportsData(userId: string) {
  const cultures = useLiveQuery(() => (userId ? db.profiles_cultures.where('userId').equals(userId).toArray() : []), [userId]) ?? [];
  const equipments = useLiveQuery(() => (userId ? db.equipments.where('userId').equals(userId).toArray() : []), [userId]) ?? [];
  const calibrations = useLiveQuery(() => (userId ? db.profiles_calibrations.where('userId').equals(userId).toArray() : []), [userId]) ?? [];
  const inspections = useLiveQuery(() => (userId ? db.field_inspections.where('uid').equals(userId).toArray() : []), [userId]) ?? [];
  const mapFeatures = useLiveQuery(() => (userId ? db.field_map_features.where('uid').equals(userId).toArray() : []), [userId]) ?? [];
  const efficiencyTests = useLiveQuery(() => (userId ? db.application_efficiency_tests.where('uid').equals(userId).toArray() : []), [userId]) ?? [];
  const operationDrafts = useLiveQuery(() => (userId ? db.cultural_operation_drafts.where('uid').equals(userId).toArray() : []), [userId]) ?? [];
  const reports = useLiveQuery<ComplianceReportRecord[]>(
    async () => (userId ? (await db.compliance_reports.where('uid').equals(userId).toArray()).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)) : []),
    [userId]
  ) ?? [];

  return {
    cultures,
    equipments,
    calibrations,
    inspections,
    mapFeatures,
    efficiencyTests,
    operationDrafts,
    reports
  };
}
