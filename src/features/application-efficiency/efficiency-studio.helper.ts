// src/features/application-efficiency/efficiency-studio.helper.ts
// Helpers puros de hidratação de ensaios guardados e construção de slots para o Estúdio de 4 Passos (<= 80 LOC)

import type { ApplicationEfficiencyCollector, ApplicationEfficiencyTestRecord, ApplicationEfficiencyUavTelemetry } from './application-efficiency.types.ts';
import type { AirflowAndNozzleCheckData } from './airflow-and-nozzle-check.helper.ts';
import { computeVerticalSymmetrySummary, getSlotsForSchemeMode, type TargetSchemeMode, type TargetSchemeSlot } from './target-scheme.positions.ts';
import { computeNozzleHydraulicPrior, resolveNozzleReferenceFromProfile, type NozzleHydraulicPrior } from './nozzle-hydraulic-priors.helper.ts';
import type { AtomizationType, NozzleProfile } from '../../schemas/nozzle-profile.schema.ts';

export interface UavFlightTelemetryDraft {
  atomizationType: AtomizationType;
  targetVmdUm: string;
  rotorRpm: string;
  pressureBar: string;
  targetRateLHa: string;
  pumpFlowLMin: string;
  flightHeightM: string;
  flightSpeedMs: string;
  swathWidthM: string;
  sprayedAreaHa: string;
  actualConsumptionLHa: string;
  rtkActive: boolean;
}

export const DEFAULT_UAV_FLIGHT_DRAFT: UavFlightTelemetryDraft = {
  atomizationType: 'centrifugal_cda', targetVmdUm: '180', rotorRpm: '9500', pressureBar: '3',
  targetRateLHa: '25', pumpFlowLMin: '16', flightHeightM: '2.5', flightSpeedMs: '6.0',
  swathWidthM: '7.0', sprayedAreaHa: '', actualConsumptionLHa: '', rtkActive: true
};

export function formatMsToKmhPt(speedMsStr: string): string | null {
  const v = Number(speedMsStr);
  if (!speedMsStr.trim() || !Number.isFinite(v) || v <= 0) return null;
  return `${(v * 3.6).toFixed(1).replace('.', ',')} km/h`;
}

export function buildUavTelemetryFromDraft(draft: UavFlightTelemetryDraft): ApplicationEfficiencyUavTelemetry {
  const num = (s: string): number | null => { const n = Number(s); return s.trim() && Number.isFinite(n) && n > 0 ? n : null; };
  const speedMs = num(draft.flightSpeedMs);
  return {
    atomizationType: draft.atomizationType, targetVmdUm: num(draft.targetVmdUm),
    rotorRpm: draft.atomizationType === 'centrifugal_cda' ? num(draft.rotorRpm) : null,
    pressureBar: draft.atomizationType === 'hydraulic' ? num(draft.pressureBar) : null,
    targetRateLHa: num(draft.targetRateLHa), pumpFlowLMin: num(draft.pumpFlowLMin),
    flightHeightM: num(draft.flightHeightM), flightSpeedMs: speedMs,
    flightSpeedKmh: speedMs ? Math.round(speedMs * 36) / 10 : null, swathWidthM: num(draft.swathWidthM),
    sprayedAreaHa: num(draft.sprayedAreaHa), actualConsumptionLHa: num(draft.actualConsumptionLHa), rtkActive: draft.rtkActive
  };
}

export const DEFAULT_AIRFLOW_CHECK: AirflowAndNozzleCheckData = {
  ptoRpm: null,
  airVelocityOutletMs: null,
  airVelocityCanopyMs: null,
  outletAreaM2: null,
  computedAirVolumeM3H: null,
  levelFlows: [
    { levelLabel: 'Terço Superior', nominalFlowLMin: 1.2, leftMeasuredLMin: null, rightMeasuredLMin: null },
    { levelLabel: 'Terço Médio', nominalFlowLMin: 1.2, leftMeasuredLMin: null, rightMeasuredLMin: null },
    { levelLabel: 'Terço Inferior', nominalFlowLMin: 1.2, leftMeasuredLMin: null, rightMeasuredLMin: null }
  ]
};

export function buildCollectorsForSlots(slots: readonly TargetSchemeSlot[]): ApplicationEfficiencyCollector[] {
  return slots.map((s) => ({
    index: s.index, positionCode: s.code, label: s.fullLabel, posicaoAlvo: s.targetPosition,
    coberturaPct: 0, densidadeGotasCm2: 0, dmvUm: null, dmnUm: null, dv01Um: null, dv09Um: null,
    photoBlob: null, overlayDataUrl: null, analyzed: false
  }));
}

export function hydrateCollectorsFromRecord(
  record: ApplicationEfficiencyTestRecord | null | undefined,
  mode: TargetSchemeMode
): ApplicationEfficiencyCollector[] {
  const base = buildCollectorsForSlots(getSlotsForSchemeMode(mode, true));
  if (!record?.collectors?.length) return base;
  const byIdx = new Map(record.collectors.map((c) => [c.index, c]));
  const byCode = new Map(record.collectors.filter((c) => c.positionCode).map((c) => [c.positionCode!, c]));
  return base.map((slotCol) => {
    const found = (slotCol.positionCode ? byCode.get(slotCol.positionCode) : undefined) ?? byIdx.get(slotCol.index);
    return found ? { ...slotCol, ...found, index: slotCol.index, positionCode: slotCol.positionCode } : slotCol;
  });
}

export function hydrateUavDraftFromRecord(
  record: ApplicationEfficiencyTestRecord | null | undefined
): UavFlightTelemetryDraft {
  const u = record?.uavTelemetry;
  if (!u) return DEFAULT_UAV_FLIGHT_DRAFT;
  const s = (n?: number | null, fallback = '') => (typeof n === 'number' && Number.isFinite(n) ? String(n) : fallback);
  return {
    atomizationType: u.atomizationType ?? 'centrifugal_cda',
    targetVmdUm: s(u.targetVmdUm, '180'),
    rotorRpm: s(u.rotorRpm, '9500'),
    pressureBar: s(u.pressureBar, '3'),
    targetRateLHa: s(u.targetRateLHa, '25'),
    pumpFlowLMin: s(u.pumpFlowLMin, '16'),
    flightHeightM: s(u.flightHeightM, '2.5'),
    flightSpeedMs: s(u.flightSpeedMs, '6.0'),
    swathWidthM: s(u.swathWidthM, '7.0'),
    sprayedAreaHa: s(u.sprayedAreaHa, ''),
    actualConsumptionLHa: s(u.actualConsumptionLHa, ''),
    rtkActive: u.rtkActive ?? true
  };
}

export function resolveStudioActivePrior(params: {
  selectedProfile: NozzleProfile | null; showUavParamsCard: boolean; uavDraft: UavFlightTelemetryDraft;
  workingPressureBar: string; fanEnabled: boolean; rhVal: number | null;
}): NozzleHydraulicPrior | null {
  const num = (s: string): number | null => { const n = Number(s); return s.trim() && Number.isFinite(n) && n > 0 ? n : null; };
  const uavEnv = params.showUavParamsCard ? { actualRotorRpm: num(params.uavDraft.rotorRpm), targetVmdOverrideUm: num(params.uavDraft.targetVmdUm), flightHeightM: num(params.uavDraft.flightHeightM), flightSpeedMs: num(params.uavDraft.flightSpeedMs), humidadeRelativaPct: params.rhVal } : undefined;
  if (params.selectedProfile) {
    const ref = resolveNozzleReferenceFromProfile(params.selectedProfile);
    const pBar = params.showUavParamsCard && params.uavDraft.atomizationType === 'hydraulic' ? (num(params.uavDraft.pressureBar) ?? 3) : (Number(params.workingPressureBar) || params.selectedProfile.referencePressureBar);
    return computeNozzleHydraulicPrior(ref, pBar, params.fanEnabled, uavEnv);
  }
  if (!params.showUavParamsCard) return null;
  const vmd = num(params.uavDraft.targetVmdUm) ?? 180;
  const isCda = params.uavDraft.atomizationType === 'centrifugal_cda';
  return computeNozzleHydraulicPrior(
    { label: isCda ? 'Drone UAV (CDA Centrífugo)' : 'Drone UAV (Hidráulico)', atomizationType: params.uavDraft.atomizationType, referencePressureBar: isCda ? 0 : (num(params.uavDraft.pressureBar) ?? 3), referenceRpm: num(params.uavDraft.rotorRpm) ?? 9500, dv10Um: Math.round(vmd * 0.56), dv50Um: Math.round(vmd), dv90Um: Math.round(vmd * 1.46) },
    num(params.uavDraft.pressureBar) ?? 3, false, uavEnv
  );
}

export function formatStudioPriorSummary(prior: NozzleHydraulicPrior | null): string | null {
  if (!prior) return null;
  return prior.atomizationType === 'centrifugal_cda'
    ? `${prior.sourceLabel} · ${prior.rotorRpm ?? 'N/D'} RPM · VMD ${prior.configuredVmdUm ?? prior.expectedDv50Um} µm`
    : `${prior.sourceLabel} @ ${prior.workingPressureBar} bar (Dv50 nom. ${prior.expectedDv50Um} µm)`;
}

export function formatStudioSymmetrySummary(mode: TargetSchemeMode, collectors: readonly ApplicationEfficiencyCollector[]): string | null {
  if (mode !== 'vertical_12') return null;
  const sym = computeVerticalSymmetrySummary(collectors);
  if (sym.leftAvgCovPct === null || sym.rightAvgCovPct === null) return null;
  const driftPart = sym.driftLeftCovPct != null || sym.driftRightCovPct != null ? ` · Solo D1E ${sym.driftLeftCovPct ?? '—'}% / D1D ${sym.driftRightCovPct ?? '—'}%` : '';
  return `Esq. ${sym.leftAvgCovPct}% vs. Dir. ${sym.rightAvgCovPct}% · Ext. ${sym.exteriorAvgCovPct ?? 'N/D'}% / Int. ${sym.interiorAvgCovPct ?? 'N/D'}%${driftPart}`;
}
