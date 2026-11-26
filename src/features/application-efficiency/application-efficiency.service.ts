// src/features/application-efficiency/application-efficiency.service.ts
// Motor de cálculo consolidado (Média, DP, CV %, Amplitude Relativa, Dispersão) e alertas Sprayers101 (<= 170 LOC)

import type {
  ApplicationEfficiencyCollector,
  ApplicationEfficiencySummary,
  ApplicationEfficiencyTestRecord,
  Sprayers101AlertFlag
} from './application-efficiency.types.ts';

const roundTo = (value: number, decimals = 2): number => {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

/**
 * Amplitude Relativa: (Dv0,9 - Dv0,1) / Dv0,5.
 */
export function computeRelativeSpan(
  dv01Um?: number | null,
  dmvUm?: number | null,
  dv09Um?: number | null
): number | null {
  if (
    typeof dv01Um !== 'number' || !Number.isFinite(dv01Um) ||
    typeof dmvUm !== 'number' || !Number.isFinite(dmvUm) || dmvUm <= 0 ||
    typeof dv09Um !== 'number' || !Number.isFinite(dv09Um) || dv09Um < dv01Um
  ) {
    return null;
  }
  return roundTo((dv09Um - dv01Um) / dmvUm, 3);
}

/**
 * Coeficiente de Dispersão (r): DMV / DMN.
 */
export function computeDispersionCoefficient(
  dmvUm?: number | null,
  dmnUm?: number | null
): number | null {
  if (
    typeof dmvUm !== 'number' || !Number.isFinite(dmvUm) || dmvUm <= 0 ||
    typeof dmnUm !== 'number' || !Number.isFinite(dmnUm) || dmnUm <= 0
  ) {
    return null;
  }
  return roundTo(dmvUm / dmnUm, 3);
}

export function enrichCollectorMetrics(
  collector: ApplicationEfficiencyCollector
): ApplicationEfficiencyCollector {
  const amplitudeRelativa =
    collector.amplitudeRelativa ?? computeRelativeSpan(collector.dv01Um, collector.dmvUm, collector.dv09Um);
  const coeficienteDispersao =
    collector.coeficienteDispersao ?? computeDispersionCoefficient(collector.dmvUm, collector.dmnUm);
  return {
    ...collector,
    coberturaPct: roundTo(Math.max(0, Math.min(100, collector.coberturaPct)), 2),
    densidadeGotasCm2: roundTo(Math.max(0, collector.densidadeGotasCm2), 1),
    amplitudeRelativa,
    coeficienteDispersao
  };
}

function computeStats(values: readonly number[]): { mean: number; stdDev: number; cvPct: number } {
  if (values.length === 0) return { mean: 0, stdDev: 0, cvPct: 0 };
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  if (values.length === 1) {
    return { mean: roundTo(mean, 2), stdDev: 0, cvPct: 0 };
  }
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (values.length - 1);
  const stdDev = Math.sqrt(variance);
  const cvPct = mean > 0 ? (stdDev / mean) * 100 : 0;
  return {
    mean: roundTo(mean, 2),
    stdDev: roundTo(stdDev, 2),
    cvPct: roundTo(cvPct, 2)
  };
}

export interface SummarizeEfficiencyOptions {
  loteDentroValidade?: boolean;
}

/**
 * Calcula o consolidado estatístico de N coletores e aplica automaticamente as regras Sprayers101:
 * - Coalescência / sobreposição sempre que `coberturaPct > 20%`
 * - Saturação severa sempre que `coberturaPct > 50%`
 */
export function summarizeApplicationEfficiency(
  rawCollectors: readonly ApplicationEfficiencyCollector[],
  options: SummarizeEfficiencyOptions = {}
): ApplicationEfficiencySummary {
  const collectors = rawCollectors.map(enrichCollectorMetrics);
  const covStats = computeStats(collectors.map((c) => c.coberturaPct));
  const densStats = computeStats(collectors.map((c) => c.densidadeGotasCm2));

  const coalescenceCollectors = collectors
    .filter((c) => c.coberturaPct > 20)
    .map((c) => c.index);
  const saturationCollectors = collectors
    .filter((c) => c.coberturaPct > 50)
    .map((c) => c.index);

  const coalescenceWarning = coalescenceCollectors.length > 0;
  const saturationAlert = saturationCollectors.length > 0;
  const sprayers101Flags: Sprayers101AlertFlag[] = [];

  if (saturationAlert) {
    sprayers101Flags.push({
      code: 'SATURATION_GT_50',
      severity: 'critical',
      messagePt:
        'Saturação detetada (> 50% de cobertura): sobreposição severa de impactos impede contagem fiável de gotas individuais (Sprayers101).',
      affectedCollectors: saturationCollectors
    });
  }

  if (coalescenceWarning) {
    sprayers101Flags.push({
      code: 'COALESCENCE_GT_20',
      severity: 'warning',
      messagePt:
        'Alerta de coalescência/sobreposição (> 20% de cobertura): a densidade (gotas/cm²) e o Dv0,5 podem estar distorcidos; reduza o tempo de exposição ou avalie escorrimento (Sprayers101).',
      affectedCollectors: coalescenceCollectors
    });
  }

  if (collectors.length >= 2 && covStats.cvPct > 25) {
    sprayers101Flags.push({
      code: 'HIGH_CV_COVERAGE',
      severity: 'warning',
      messagePt: `Elevada variabilidade entre coletores (CV de cobertura ${covStats.cvPct.toFixed(1).replace('.', ',')}% > 25%): verifique alinhamento, pressão e bicos.`,
      affectedCollectors: collectors.map((c) => c.index)
    });
  }

  if (options.loteDentroValidade === false) {
    sprayers101Flags.push({
      code: 'EXPIRED_COLLECTOR_LOT',
      severity: 'warning',
      messagePt: 'Lote de coletores fora de validade ou exposto à humidade relativa ambiente: resultados meramente indicativos.',
      affectedCollectors: collectors.map((c) => c.index)
    });
  }

  return {
    collectorCount: collectors.length,
    mediaCoberturaPct: covStats.mean,
    desvioPadraoCoberturaPct: covStats.stdDev,
    cvCoberturaPct: covStats.cvPct,
    mediaDensidadeGotasCm2: densStats.mean,
    desvioPadraoDensidadeGotasCm2: densStats.stdDev,
    cvDensidadeGotasCm2: densStats.cvPct,
    coalescenceWarning,
    saturationAlert,
    sprayers101Flags
  };
}

/** Calcula os 2 indicadores da faixa secundária do cartão de 1.º plano (Volume Depositado e Deriva). */
export function computeSecondaryCardMetrics(test: ApplicationEfficiencyTestRecord): {
  avgVolumeLHa: number | null;
  avgDriftPct: number | null;
} {
  const vols = test.collectors.map((c) => c.volumeDepositadoLHa).filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0);
  const drifts = test.collectors.map((c) => c.riscoDerivaPct).filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0);
  const avg = (a: number[]) => (a.length ? Math.round((a.reduce((s, v) => s + v, 0) / a.length) * 10) / 10 : null);
  return { avgVolumeLHa: avg(vols), avgDriftPct: avg(drifts) };
}
