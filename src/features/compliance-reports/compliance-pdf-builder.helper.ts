// src/features/compliance-reports/compliance-pdf-builder.helper.ts
// Construtor de CompliancePdfInput a partir do estado ativo ou snapshot imutável do histórico (<= 110 LOC)

import type { Profile } from '../../types/profile.ts';
import type { ProfileCalibration, ProfileCulture } from '../../db/types.ts';
import type { EquipmentRecord } from '../../schemas/equipment.schema.ts';
import type { FieldInspectionRecord, FieldMapFeatureRecord } from '../field-inspections/field-inspection.types.ts';
import type { ApplicationEfficiencyTestRecord } from '../application-efficiency/application-efficiency.types.ts';
import { computeVerticalSymmetrySummary } from '../application-efficiency/target-scheme.positions.ts';
import type { CulturalOperationDraftRecord } from '../cultural-operations/production-inputs.types.ts';
import type { CompliancePdfInput, CompliancePdfVersion } from '../../services/pdf/compliance-pdf.types.ts';
import {
  resolveMomentFromFinality,
  type ComplianceIdentityLock,
  type ComplianceReportFinality,
  type ComplianceReportRecord,
  type ComplianceSectionKey
} from './compliance-reports.types.ts';

export interface BuildCompliancePdfParams {
  reportRef: string;
  issuedAt: Date;
  isDraft: boolean;
  versionLabel: CompliancePdfVersion;
  hashSha256?: string | null;
  finality: ComplianceReportFinality;
  identityLock: ComplianceIdentityLock;
  selectedSections: readonly ComplianceSectionKey[];
  includeAnalyticalAnnex: boolean;
  customBrandingEnabled: boolean;
  profile: Partial<Profile> | null;
  culture: ProfileCulture | null;
  equipment: EquipmentRecord | null;
  calibration: ProfileCalibration | null;
  inspections: readonly FieldInspectionRecord[];
  mapFeatures: readonly FieldMapFeatureRecord[];
  efficiencyTests: readonly ApplicationEfficiencyTestRecord[];
  operationDrafts: readonly CulturalOperationDraftRecord[];
  revisionNotes?: string | null;
}

function buildEfficiencyDetailForPdf(
  eff: ApplicationEfficiencyTestRecord | undefined
): CompliancePdfInput['efficiencyDetail'] {
  if (!eff || eff.collectors.length === 0) return null;
  const avg = (arr: Array<number | null | undefined>) => {
    const valid = arr.filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);
    return valid.length ? Math.round((valid.reduce((s, v) => s + v, 0) / valid.length) * 10) / 10 : null;
  };
  const dv10 = avg(eff.collectors.map((c) => c.dv01Um));
  const dv50 = avg(eff.collectors.map((c) => c.dmvUm));
  const dv90 = avg(eff.collectors.map((c) => c.dv09Um));
  const dmn = avg(eff.collectors.map((c) => c.dmnUm));
  const span = avg(eff.collectors.map((c) => c.amplitudeRelativa));
  const drift = avg(eff.collectors.map((c) => c.riscoDerivaPct));
  const granulometryLinePt = dv50
    ? `Dv10 ${dv10 ?? 'N/D'} um · Dv50 ${dv50} um · Dv90 ${dv90 ?? 'N/D'} um · DMN ${dmn ?? 'N/D'} um · Amplitude Relativa ${span ?? 'N/D'} · Fração Suscetível a Deriva (V<100um) ${drift ?? 0}%`
    : null;
  const sym = eff.schemeMode === 'vertical_12' ? computeVerticalSymmetrySummary(eff.collectors) : null;
  const symmetryLinePt =
    eff.symmetrySummaryPt ??
    (sym && sym.leftAvgCovPct !== null && sym.rightAvgCovPct !== null
      ? `Esquerda ${sym.leftAvgCovPct}% vs. Direita ${sym.rightAvgCovPct}% · Exterior ${sym.exteriorAvgCovPct ?? 'N/D'}% / Interior ${sym.interiorAvgCovPct ?? 'N/D'}%`
      : null);
  const positionRowsPt = eff.collectors.slice(0, 12).map((c) => {
    const code = c.positionCode ?? String(c.index).padStart(2, '0');
    return `${code} (${c.label}): Cob. ${c.coberturaPct}% · ${c.densidadeGotasCm2} imp/cm2 · Dv50 ${c.dmvUm ?? 'N/D'} um · Ampl. Rel. ${c.amplitudeRelativa ?? 'N/D'} · Deriva ${c.riscoDerivaPct ?? 'N/D'}%`;
  });
  const uav = eff.uavTelemetry;
  const uavFlightLinePt = uav
    ? [
        uav.atomizationType === 'centrifugal_cda'
          ? `Atomização Centrífuga CDA (${uav.rotorRpm ?? 'N/D'} RPM · VMD ${uav.targetVmdUm ?? 'N/D'} um)`
          : `Atomização Hidráulica (${uav.pressureBar ?? 'N/D'} bar · VMD ${uav.targetVmdUm ?? 'N/D'} um)`,
        uav.flightHeightM ? `Alt. ${uav.flightHeightM} m` : null,
        uav.flightSpeedMs ? `Vel. ${uav.flightSpeedMs} m/s (${uav.flightSpeedKmh ?? Math.round(uav.flightSpeedMs * 36) / 10} km/h)` : null,
        uav.swathWidthM ? `Faixa ${uav.swathWidthM} m` : null,
        uav.pumpFlowLMin ? `Bombas ${uav.pumpFlowLMin} L/min` : null,
        uav.sprayedAreaHa ? `Área ${uav.sprayedAreaHa} ha` : null,
        uav.actualConsumptionLHa ? `Consumo ${uav.actualConsumptionLHa} L/ha` : null,
        uav.rtkActive ? 'RTK Ativo' : null
      ].filter(Boolean).join(' · ')
    : null;
  return { granulometryLinePt, symmetryLinePt, nozzlePriorLinePt: eff.nozzlePriorSummaryPt ?? null, uavFlightLinePt, positionRowsPt };
}

export function buildCompliancePdfInput(p: BuildCompliancePdfParams): CompliancePdfInput {
  const latestEff = p.efficiencyTests[0];
  const latestOp = p.operationDrafts[0];
  const entityName = p.profile?.company_name?.trim() || p.identityLock.entityName;
  return {
    reportRef: p.reportRef,
    issuedAt: p.issuedAt,
    isDraft: p.isDraft,
    versionLabel: p.versionLabel,
    hashSha256: p.hashSha256 ?? null,
    moment: resolveMomentFromFinality(p.finality),
    finality: p.finality,
    identityLock: p.identityLock,
    selectedSections: [...p.selectedSections],
    includeAnalyticalAnnex: p.includeAnalyticalAnnex,
    branding: {
      enabled: p.customBrandingEnabled,
      entityName: p.profile?.co_branding?.companyName || entityName,
      subtitle: p.profile?.co_branding?.technicianName || (p.identityLock.nif ? `NIF ${p.identityLock.nif}` : '')
    },
    holder: {
      entityName,
      nif: p.identityLock.nif,
      email: p.profile?.email,
      phone: p.profile?.phone,
      cartaoAplicadorNumero: p.profile?.cartaoAplicadorNumero,
      cedulaTecnicoResponsavel: p.profile?.cedulaTecnicoResponsavel,
      registoOperadorUasAnac: p.profile?.registoOperadorUasAnac,
      certificadoPilotoRemotoAnac: p.profile?.certificadoPilotoRemotoAnac,
      autorizacaoOperadorAereoDgav: p.profile?.autorizacaoOperadorAereoDgav
    },
    parcel: p.culture
      ? {
          name: p.culture.name,
          cropType: p.culture.crop_type,
          variety: p.culture.variety,
          areaHa: p.culture.area_ha,
          locationLabel: [p.culture.municipality, p.culture.parish].filter(Boolean).join(' · ') || p.culture.location,
          numeroParcelarioIsip: p.culture.numeroParcelarioIsip,
          lwaM2Ha: p.culture.last_lwa_m2_ha,
          trvM3Ha: p.culture.last_trv_m3_ha,
          redeNatura2000: p.culture.redeNatura2000
        }
      : null,
    equipment: p.equipment
      ? {
          name: p.equipment.name,
          type: p.equipment.type,
          manufacturer: p.equipment.manufacturer,
          model: p.equipment.model,
          serialOrPlate: p.identityLock.serialOrPlate,
          tankCapacityL: p.equipment.tankCapacityL,
          mtomKg: p.equipment.uavDetails?.mtomKg,
          cippSeloNumero: p.equipment.iso16122Inspection.cippSeloNumero,
          cippEntidade: p.equipment.iso16122Inspection.cippEntidade,
          cippValidade: p.equipment.iso16122Inspection.cippValidade
        }
      : null,
    calibration: p.calibration
      ? {
          updatedAtPt: (p.calibration.updatedAt || p.calibration.createdAt || '').slice(0, 10),
          volumeCalibradoLHa: p.calibration.volumeCalibradoLHa ?? p.calibration.calculated_spray_volume_lha,
          volumeEppoLHa: p.calibration.volumeRecomendadoEppoLHa,
          pressaoBar: p.calibration.pressaoBar ?? p.calibration.working_pressure_bar,
          velocidadeKmh: p.calibration.velocidadeKmh ?? p.calibration.working_speed_kmh,
          debitoTotalLMin: p.calibration.debitoTotalLMin ?? p.calibration.total_flow_lmin,
          numBicosAtivos: p.calibration.numBicosAtivos ?? p.calibration.active_nozzles_count
        }
      : null,
    inspectionsCount: p.inspections.length,
    mapAreasCount: p.mapFeatures.filter((f) => f.type === 'area').length,
    efficiencySummaryText: latestEff
      ? `Cobertura média ${latestEff.summary.mediaCoberturaPct}% (CV ${latestEff.summary.cvCoberturaPct}%) · ${latestEff.summary.mediaDensidadeGotasCm2} imp/cm2`
      : null,
    efficiencyDiagnosticText: latestEff?.diagnosticHeadlinePt ?? null,
    efficiencyDetail: buildEfficiencyDetailForPdf(latestEff),
    diagnosisSummaryText: latestOp
      ? `${latestOp.diagnosis.cultura} (${latestOp.diagnosis.estadoFenologicoBbch}) · ${latestOp.diagnosis.inimigoCultural}`
      : null,
    productionInputsSummary: latestOp ? latestOp.inputs.map((i) => `${i.nomeComercial} (${i.numeroAutorizacao})`) : [],
    revisionNotes: p.revisionNotes ?? null
  };
}

export function restorePdfInputFromRecord(rep: ComplianceReportRecord): CompliancePdfInput {
  try {
    const parsed = JSON.parse(rep.payloadSnapshotJson) as Partial<CompliancePdfInput>;
    if (parsed && parsed.holder && parsed.identityLock) {
      return {
        ...(parsed as CompliancePdfInput),
        reportRef: rep.reportRef,
        issuedAt: new Date(rep.issuedAt),
        isDraft: false,
        versionLabel: rep.revisionCount > 0 ? 'Rev. 1' : 'Original',
        hashSha256: rep.hashSha256,
        revisionNotes: rep.notes ?? null
      };
    }
  } catch { /* fallback abaixo */ }
  return {
    reportRef: rep.reportRef, issuedAt: new Date(rep.issuedAt), isDraft: false,
    versionLabel: rep.revisionCount > 0 ? 'Rev. 1' : 'Original', hashSha256: rep.hashSha256,
    moment: rep.moment, finality: rep.finality, identityLock: rep.identityLock,
    selectedSections: rep.selectedSections, includeAnalyticalAnnex: rep.includeAccessoryTechReport,
    branding: { enabled: false, entityName: rep.identityLock.entityName, subtitle: '' },
    holder: { entityName: rep.identityLock.entityName, nif: rep.identityLock.nif },
    parcel: null, equipment: null, calibration: null, revisionNotes: rep.notes ?? null
  };
}
