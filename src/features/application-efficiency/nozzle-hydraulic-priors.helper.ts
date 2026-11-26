// src/features/application-efficiency/nozzle-hydraulic-priors.helper.ts
// Priors físicos opcionais: Atomização Hidráulica (bar) vs. Centrífuga CDA (RPM / VMD / Voo UAV) (<= 175 LOC)

import {
  resolveNozzleAtomizationType,
  type AtomizationType,
  type NozzleProfile
} from '../../schemas/nozzle-profile.schema.ts';

export interface NozzleSpectrumReference {
  readonly label: string;
  readonly atomizationType: AtomizationType;
  readonly referencePressureBar: number;
  readonly referenceRpm?: number;
  readonly pumpFlowRateLMin?: number;
  readonly dv10Um: number;
  readonly dv50Um: number;
  readonly dv90Um: number;
}

export interface UavFlightEnvironmentParams {
  actualRotorRpm?: number | null;
  targetVmdOverrideUm?: number | null;
  flightHeightM?: number | null;
  flightSpeedMs?: number | null;
  humidadeRelativaPct?: number | null;
}

export interface NozzleHydraulicPrior {
  sourceLabel: string;
  atomizationType: AtomizationType;
  referencePressureBar: number;
  workingPressureBar: number;
  rotorRpm?: number;
  configuredVmdUm?: number;
  flightHeightM?: number;
  flightSpeedMs?: number;
  evaporationLossPct?: number;
  fanEnabled: boolean;
  expectedDv10Um: number;
  expectedDv50Um: number;
  expectedDv90Um: number;
  /** Fator de ajuste do raio de separação Watershed (0.70..1.35) conforme espetro esperado. */
  watershedRadiusScale: number;
}

const KNOWN_NOZZLE_SPECTRA: ReadonlyArray<{ pattern: RegExp; spec: Omit<NozzleSpectrumReference, 'atomizationType'> }> = [
  { pattern: /\bATR\b.*(lil[aá]s|60|branco)/i, spec: { label: 'Albuz ATR (Fino)', referencePressureBar: 10, dv10Um: 65, dv50Um: 135, dv90Um: 240 } },
  { pattern: /\bATR\b.*(amarel|laranj|castanh)/i, spec: { label: 'Albuz ATR (Cone Oco)', referencePressureBar: 10, dv10Um: 75, dv50Um: 155, dv90Um: 270 } },
  { pattern: /\bATR\b/i, spec: { label: 'Albuz ATR (Cone Oco)', referencePressureBar: 10, dv10Um: 80, dv50Um: 165, dv90Um: 285 } },
  { pattern: /\bTVI\b|\bAVI\b|\bIDK\b|\bID3\b|\bAIXR\b|\bTTI\b/i, spec: { label: 'Indução de Ar (Anti-Deriva)', referencePressureBar: 5, dv10Um: 195, dv50Um: 390, dv90Um: 640 } },
  { pattern: /\bXR\b|\bAXI\b|\bLU\b/i, spec: { label: 'Leque Plano Padrão', referencePressureBar: 3, dv10Um: 115, dv50Um: 245, dv90Um: 410 } }
];

export function resolveNozzleReferenceFromProfile(profile: NozzleProfile): NozzleSpectrumReference {
  const atomizationType = resolveNozzleAtomizationType(profile);
  const explicitVmd = profile.targetVmdUm ?? profile.uavTargetDv50Um;

  if (atomizationType === 'centrifugal_cda') {
    const d50 = Math.max(50, Math.min(600, Math.round(explicitVmd || 180)));
    return {
      label: `${profile.name} (CDA Centrífugo)`,
      atomizationType: 'centrifugal_cda',
      referencePressureBar: 0,
      referenceRpm: Math.max(1000, Math.round(profile.rotorRpm ?? profile.uavRotaryRpm ?? 9500)),
      pumpFlowRateLMin: profile.pumpFlowRateLMin ?? profile.totalActiveFlowLMin,
      dv10Um: profile.nominalDv10Um ? Math.round(profile.nominalDv10Um) : Math.round(d50 * 0.56),
      dv50Um: d50,
      dv90Um: profile.nominalDv90Um ? Math.round(profile.nominalDv90Um) : Math.round(d50 * 1.46)
    };
  }

  if (explicitVmd && explicitVmd > 0) {
    const d50 = Math.round(explicitVmd);
    return {
      label: profile.name,
      atomizationType: 'hydraulic',
      referencePressureBar: Math.max(1, profile.referencePressureBar || 3),
      dv10Um: profile.nominalDv10Um ? Math.round(profile.nominalDv10Um) : Math.round(d50 * 0.48),
      dv50Um: d50,
      dv90Um: profile.nominalDv90Um ? Math.round(profile.nominalDv90Um) : Math.round(d50 * 1.65)
    };
  }

  const activeSlot = profile.slots.find((s) => s.isActive) ?? profile.slots[0];
  const signature = `${activeSlot?.brand ?? ''} ${activeSlot?.model ?? ''} ${activeSlot?.color ?? ''} ${profile.name}`;
  const matched = KNOWN_NOZZLE_SPECTRA.find((k) => k.pattern.test(signature));
  if (matched) return { ...matched.spec, atomizationType: 'hydraulic', label: `${profile.name} (${matched.spec.label})` };
  return {
    label: profile.name,
    atomizationType: 'hydraulic',
    referencePressureBar: Math.max(1, profile.referencePressureBar || 3),
    dv10Um: 110,
    dv50Um: 240,
    dv90Um: 420
  };
}

/**
 * Calcula o espectro esperado:
 * - Hidráulico: lei de pressão `(P_ref / P)^0.33` + cisalhamento do ventilador.
 * - Centrífugo CDA: VMD configurado + lei inversa de rotação `(RPM_ref / RPM_real)^0.65` + queda livre (altura, velocidade, HR).
 */
export function computeNozzleHydraulicPrior(
  ref: NozzleSpectrumReference,
  workingPressureBar: number,
  fanEnabled: boolean,
  uavEnv?: UavFlightEnvironmentParams
): NozzleHydraulicPrior {
  if (ref.atomizationType === 'centrifugal_cda') {
    const refRpm = Math.max(1000, ref.referenceRpm ?? 9500);
    const actualRpm = Math.max(1000, Math.min(16000, uavEnv?.actualRotorRpm || refRpm));
    const configuredVmd =
      uavEnv?.targetVmdOverrideUm && uavEnv.targetVmdOverrideUm > 0 ? uavEnv.targetVmdOverrideUm : ref.dv50Um;
    const rpmFactor = uavEnv?.targetVmdOverrideUm ? 1.0 : (refRpm / actualRpm) ** 0.65;
    const heightM = uavEnv?.flightHeightM && uavEnv.flightHeightM > 0 ? uavEnv.flightHeightM : 2.5;
    const speedMs = uavEnv?.flightSpeedMs && uavEnv.flightSpeedMs > 0 ? uavEnv.flightSpeedMs : 5.5;
    const rhPct = typeof uavEnv?.humidadeRelativaPct === 'number' ? uavEnv.humidadeRelativaPct : 60;

    // Perda evaporativa / arrastamento em queda livre (altura > 2 m, velocidade > 5 m/s e HR < 65%)
    const dryness = Math.max(0, (70 - rhPct) / 100);
    const heightPenalty = Math.max(0, (heightM - 1.5) * 0.018);
    const speedPenalty = Math.max(0, (speedMs - 4.5) * 0.008);
    const evapRatio = Math.min(0.18, (heightPenalty + speedPenalty) * (0.6 + dryness));
    const evaporationLossPct = Math.round(evapRatio * 1000) / 10;

    const baseDv50 = configuredVmd * rpmFactor;
    const expectedDv50Um = Math.round(baseDv50 * (1 - evapRatio * 0.45));
    const ratio10 = ref.dv10Um / Math.max(1, ref.dv50Um);
    const ratio90 = ref.dv90Um / Math.max(1, ref.dv50Um);
    const expectedDv10Um = Math.round(expectedDv50Um * ratio10);
    const expectedDv90Um = Math.round(expectedDv50Um * ratio90);
    const watershedRadiusScale = expectedDv50Um < 190 ? 0.78 : expectedDv50Um > 340 ? 1.25 : 1.0;

    return {
      sourceLabel: ref.label, atomizationType: 'centrifugal_cda',
      referencePressureBar: 0, workingPressureBar: 0, rotorRpm: Math.round(actualRpm),
      configuredVmdUm: Math.round(configuredVmd), flightHeightM: heightM, flightSpeedMs: speedMs,
      evaporationLossPct, fanEnabled: false,
      expectedDv10Um, expectedDv50Um, expectedDv90Um, watershedRadiusScale
    };
  }

  const safeRefP = Math.max(0.5, ref.referencePressureBar || 3);
  const safeWorkP = Math.max(0.5, workingPressureBar || safeRefP);
  const totalFactor = (safeRefP / safeWorkP) ** 0.33 * (fanEnabled ? 0.94 : 1.0);
  const expectedDv10Um = Math.round(ref.dv10Um * totalFactor);
  const expectedDv50Um = Math.round(ref.dv50Um * totalFactor);
  const expectedDv90Um = Math.round(ref.dv90Um * totalFactor);
  const watershedRadiusScale = expectedDv50Um < 190 ? 0.78 : expectedDv50Um > 340 ? 1.25 : 1.0;

  return {
    sourceLabel: ref.label, atomizationType: 'hydraulic',
    referencePressureBar: safeRefP, workingPressureBar: safeWorkP, fanEnabled,
    expectedDv10Um, expectedDv50Um, expectedDv90Um, watershedRadiusScale
  };
}

export function compareMeasuredVsNozzlePrior(
  measuredDv50Um: number | null | undefined,
  prior: NozzleHydraulicPrior | null | undefined
): { deviationPct: number; labelPt: string } | null {
  if (!prior || !measuredDv50Um || measuredDv50Um <= 0 || prior.expectedDv50Um <= 0) return null;
  const deviationPct = Math.round(((measuredDv50Um - prior.expectedDv50Um) / prior.expectedDv50Um) * 1000) / 10;
  const absDev = Math.abs(deviationPct);
  const fmtDev = `${deviationPct > 0 ? '+' : ''}${deviationPct.toFixed(1).replace('.', ',')}%`;
  const refPrefix = prior.atomizationType === 'centrifugal_cda'
    ? `VMD Config. ${prior.configuredVmdUm ?? prior.expectedDv50Um} µm vs. Medido ${Math.round(measuredDv50Um)} µm`
    : `Nominal ${prior.expectedDv50Um} µm vs. Medido ${Math.round(measuredDv50Um)} µm`;
  const labelPt =
    absDev <= 15
      ? `${refPrefix} — Alinhado com o bico (${fmtDev})`
      : deviationPct > 15
        ? `${refPrefix} — Mais grosso (${fmtDev}; verificar coalescência / RPM / pressão)`
        : `${refPrefix} — Mais fino (${fmtDev}; atenção à deriva / evaporação)`;
  return { deviationPct, labelPt };
}
