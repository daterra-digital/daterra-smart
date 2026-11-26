// src/features/application-efficiency/airflow-and-nozzle-check.helper.ts
// Validação ISO 16122 (±10%) de débitos por nível (Esq./Dir.) e cálculo de Volume de Ar (m³/h) (<= 95 LOC)

import {
  ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT,
  isNozzleFlowDeviationWithinIso16122
} from '../profiles/data/cipp-dgav-2021.ts';

export interface NozzleLevelFlowEntry {
  levelLabel: string;
  nominalFlowLMin: number;
  leftMeasuredLMin: number | null;
  rightMeasuredLMin: number | null;
}

export interface AirflowAndNozzleCheckData {
  ptoRpm?: number | null;
  airVelocityOutletMs?: number | null;
  airVelocityCanopyMs?: number | null;
  outletAreaM2?: number | null;
  computedAirVolumeM3H?: number | null;
  levelFlows: NozzleLevelFlowEntry[];
}

export interface NozzleLevelFlowEvaluation {
  levelLabel: string;
  leftDeviationPct: number | null;
  rightDeviationPct: number | null;
  leftCompliant: boolean;
  rightCompliant: boolean;
  lrSymmetryDiffPct: number | null;
  lrSymmetryCompliant: boolean;
}

export interface AirflowAndNozzleEvaluation {
  airVolumeM3H: number | null;
  levels: NozzleLevelFlowEvaluation[];
  allLevelsIso16122Compliant: boolean;
  maxAllowedDeviationPct: number;
  nonCompliantCount: number;
}

/** Calcula Volume de Ar em m³/h a partir da velocidade à saída (m/s) e área da secção de saída (m²). */
export function computeAirVolumeM3H(
  airVelocityOutletMs?: number | null,
  outletAreaM2?: number | null
): number | null {
  if (
    typeof airVelocityOutletMs !== 'number' || !Number.isFinite(airVelocityOutletMs) || airVelocityOutletMs <= 0 ||
    typeof outletAreaM2 !== 'number' || !Number.isFinite(outletAreaM2) || outletAreaM2 <= 0
  ) {
    return null;
  }
  return Math.round(airVelocityOutletMs * outletAreaM2 * 3600);
}

function calcDevPct(measured: number | null, nominal: number): number | null {
  if (measured === null || !Number.isFinite(measured) || !Number.isFinite(nominal) || nominal <= 0) return null;
  return Math.round(((measured - nominal) / nominal) * 1000) / 10;
}

/**
 * Avalia desvios individuais por nível e simetria Esquerda/Direita usando estritamente
 * `ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT = 10` (±10%).
 */
export function evaluateAirflowAndNozzleCheck(data: AirflowAndNozzleCheckData): AirflowAndNozzleEvaluation {
  const airVolumeM3H = computeAirVolumeM3H(data.airVelocityOutletMs, data.outletAreaM2);
  let nonCompliantCount = 0;

  const levels: NozzleLevelFlowEvaluation[] = data.levelFlows.map((lv) => {
    const leftDeviationPct = calcDevPct(lv.leftMeasuredLMin, lv.nominalFlowLMin);
    const rightDeviationPct = calcDevPct(lv.rightMeasuredLMin, lv.nominalFlowLMin);
    const leftCompliant = leftDeviationPct === null || isNozzleFlowDeviationWithinIso16122(leftDeviationPct);
    const rightCompliant = rightDeviationPct === null || isNozzleFlowDeviationWithinIso16122(rightDeviationPct);

    let lrSymmetryDiffPct: number | null = null;
    if (lv.leftMeasuredLMin && lv.rightMeasuredLMin && Math.max(lv.leftMeasuredLMin, lv.rightMeasuredLMin) > 0) {
      lrSymmetryDiffPct = Math.round((Math.abs(lv.leftMeasuredLMin - lv.rightMeasuredLMin) / Math.max(lv.leftMeasuredLMin, lv.rightMeasuredLMin)) * 1000) / 10;
    }
    const lrSymmetryCompliant = lrSymmetryDiffPct === null || isNozzleFlowDeviationWithinIso16122(lrSymmetryDiffPct);

    if (!leftCompliant || !rightCompliant || !lrSymmetryCompliant) nonCompliantCount += 1;
    return { levelLabel: lv.levelLabel, leftDeviationPct, rightDeviationPct, leftCompliant, rightCompliant, lrSymmetryDiffPct, lrSymmetryCompliant };
  });

  return {
    airVolumeM3H,
    levels,
    allLevelsIso16122Compliant: nonCompliantCount === 0,
    maxAllowedDeviationPct: ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT,
    nonCompliantCount
  };
}
