// src/features/application-efficiency/efficiency-comparison.helper.ts
// Motor puro de estatística (Boxplots, Δ %), séries espelhadas #1..#12 e aerodinâmica ISO 16122 (±10%) (<= 185 LOC)

import { ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT } from '../profiles/data/cipp-dgav-2021.ts';
import type { ApplicationEfficiencyCollector, ApplicationEfficiencyTestRecord } from './application-efficiency.types.ts';
import { evaluateAirflowAndNozzleCheck } from './airflow-and-nozzle-check.helper.ts';
import { HORIZONTAL_PLANTS_12_SLOTS, type TargetSchemeMode, buildHorizontalSlots } from './target-scheme.positions.ts';

export const MAX_COMPARED_ASSAYS = 3;
export const COMPARE_SESSION_STORAGE_KEY = 'daterra_compare_assay_ids';

export interface ComparisonSeriesColor {
  readonly slotLabel: string; readonly shortTag: string; readonly stroke: string; readonly fill: string; readonly badgeClass: string;
}

export const COMPARISON_SERIES_PALETTE: readonly ComparisonSeriesColor[] = [
  { slotLabel: 'Ensaio 1 (Base)', shortTag: 'E1', stroke: '#2563EB', fill: '#DBEAFE', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
  { slotLabel: 'Ensaio 2 (Ajuste 1)', shortTag: 'E2', stroke: '#16A34A', fill: '#DCFCE7', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { slotLabel: 'Ensaio 3 (Ajuste 2)', shortTag: 'E3', stroke: '#D97706', fill: '#FEF3C7', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' }
];

export type ComparisonMetricId = 'coberturaPct' | 'densidadeGotasCm2' | 'dmvUm' | 'volumeDepositadoLHa' | 'riscoDerivaPct' | 'amplitudeRelativa';

export interface ComparisonMetricDef {
  readonly id: ComparisonMetricId; readonly label: string; readonly shortLabel: string; readonly unit: string; readonly decimals: number;
}

export const COMPARISON_METRICS: readonly ComparisonMetricDef[] = [
  { id: 'coberturaPct', label: 'Cobertura (%)', shortLabel: 'Cobertura (%)', unit: '%', decimals: 1 },
  { id: 'densidadeGotasCm2', label: 'Densidade (imp/cm²)', shortLabel: 'Densidade (imp/cm²)', unit: 'imp/cm²', decimals: 0 },
  { id: 'dmvUm', label: 'Dv50 / DMV (µm)', shortLabel: 'Dv50 / DMV (µm)', unit: 'µm', decimals: 0 },
  { id: 'volumeDepositadoLHa', label: 'Volume Depositado (L/ha)', shortLabel: 'Volume (L/ha)', unit: 'L/ha', decimals: 1 },
  { id: 'riscoDerivaPct', label: 'Fração Suscetível a Deriva (V<100µm %)', shortLabel: 'Deriva V<100µm (%)', unit: '%', decimals: 1 },
  { id: 'amplitudeRelativa', label: 'Amplitude Relativa', shortLabel: 'Amplitude Relativa', unit: '', decimals: 2 }
];

export const getComparisonMetricDef = (id: ComparisonMetricId): ComparisonMetricDef =>
  COMPARISON_METRICS.find((m) => m.id === id) ?? COMPARISON_METRICS[0];

export const roundTo = (v: number, dec = 2): number => Math.round(v * (10 ** dec)) / (10 ** dec);

export function toggleAssayComparisonSelection(selectedIds: readonly number[], targetId: number, max = MAX_COMPARED_ASSAYS): number[] {
  if (selectedIds.includes(targetId)) return selectedIds.filter((id) => id !== targetId);
  return selectedIds.length >= max ? [...selectedIds] : [...selectedIds, targetId];
}

export const isGroundDriftCollector = (c: ApplicationEfficiencyCollector): boolean =>
  c.index === 13 || c.index === 14 || c.positionCode === 'D1E' || c.positionCode === 'D1D';

export function extractCollectorMetricValue(c: ApplicationEfficiencyCollector | undefined, metricId: ComparisonMetricId): number | null {
  if (!c || !(c.analyzed || c.coberturaPct > 0 || c.densidadeGotasCm2 > 0)) return null;
  const raw = c[metricId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  if (metricId === 'dmvUm' || metricId === 'amplitudeRelativa' || metricId === 'volumeDepositadoLHa') return raw > 0 ? raw : null;
  return raw >= 0 ? raw : null;
}

export interface BoxplotStats { count: number; min: number; q1: number; median: number; q3: number; max: number; mean: number; }

function linearQuantile(sorted: readonly number[], p: number): number {
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function computeBoxplotStats(values: readonly number[]): BoxplotStats | null {
  const valid = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (valid.length === 0) return null;
  const mean = valid.reduce((acc, v) => acc + v, 0) / valid.length;
  return {
    count: valid.length, min: roundTo(valid[0], 2), q1: roundTo(linearQuantile(valid, 0.25), 2),
    median: roundTo(linearQuantile(valid, 0.5), 2), q3: roundTo(linearQuantile(valid, 0.75), 2),
    max: roundTo(valid[valid.length - 1], 2), mean: roundTo(mean, 2)
  };
}

export const computeDeltaPctVsBase = (current: number | null, base: number | null): number | null =>
  current !== null && base !== null && base > 0 ? roundTo(((current - base) / base) * 100, 1) : null;

export const getAssayDisplayLabel = (assay: ApplicationEfficiencyTestRecord, idx: number): string =>
  assay.assayTitle?.trim() || `${assay.cropName || 'Ensaio'} #${idx + 1}`;

export interface AssayComparisonRow {
  assayId: number; slotIndex: number; label: string; color: ComparisonSeriesColor;
  stats: BoxplotStats | null; deltaMeanPct: number | null; deltaMedianPct: number | null;
}

const getFoliarValues = (assay: ApplicationEfficiencyTestRecord, metricId: ComparisonMetricId): number[] =>
  assay.collectors.filter((c) => !isGroundDriftCollector(c)).map((c) => extractCollectorMetricValue(c, metricId)).filter((v): v is number => v !== null);

export function buildComparisonSummary(assays: readonly ApplicationEfficiencyTestRecord[], metricId: ComparisonMetricId): AssayComparisonRow[] {
  const limited = assays.slice(0, MAX_COMPARED_ASSAYS);
  const baseStats = limited[0] ? computeBoxplotStats(getFoliarValues(limited[0], metricId)) : null;
  return limited.map((assay, idx) => {
    const stats = computeBoxplotStats(getFoliarValues(assay, metricId));
    return {
      assayId: assay.id ?? idx + 1, slotIndex: idx, label: getAssayDisplayLabel(assay, idx),
      color: COMPARISON_SERIES_PALETTE[idx] ?? COMPARISON_SERIES_PALETTE[0], stats,
      deltaMeanPct: idx === 0 ? 0 : computeDeltaPctVsBase(stats?.mean ?? null, baseStats?.mean ?? null),
      deltaMedianPct: idx === 0 ? 0 : computeDeltaPctVsBase(stats?.median ?? null, baseStats?.median ?? null)
    };
  });
}

export interface VerticalTierComparison {
  tier: 'superior' | 'medio' | 'inferior'; tierLabel: string;
  leftExtIdx: number; leftIntIdx: number; rightExtIdx: number; rightIntIdx: number;
  leftExt: Array<number | null>; leftInt: Array<number | null>; rightExt: Array<number | null>; rightInt: Array<number | null>;
}

export interface CanopyMirroredSeries {
  mode: TargetSchemeMode; maxValue: number; verticalTiers: VerticalTierComparison[];
  driftLeft: Array<number | null>; driftRight: Array<number | null>; hasGroundDrift: boolean;
  horizontalBars: Array<{ index: number; shortLabel: string; values: Array<number | null> }>;
}

const VERTICAL_TIER_MAP = [
  { tier: 'superior' as const, tierLabel: 'Superior', leftExtIdx: 3, leftIntIdx: 4, rightExtIdx: 7, rightIntIdx: 10 },
  { tier: 'medio' as const, tierLabel: 'Médio', leftExtIdx: 2, leftIntIdx: 5, rightExtIdx: 8, rightIntIdx: 11 },
  { tier: 'inferior' as const, tierLabel: 'Inferior', leftExtIdx: 1, leftIntIdx: 6, rightExtIdx: 9, rightIntIdx: 12 }
];

export function buildCanopyMirroredSeries(assays: readonly ApplicationEfficiencyTestRecord[], metricId: ComparisonMetricId): CanopyMirroredSeries {
  const limited = assays.slice(0, MAX_COMPARED_ASSAYS);
  const mode: TargetSchemeMode = limited.some((a) => a.schemeMode === 'horizontal_plants') ? 'horizontal_plants'
    : limited.some((a) => a.schemeMode === 'horizontal_strip') ? 'horizontal_strip' : 'vertical_12';
  const maps = limited.map((a) => new Map(a.collectors.map((c) => [c.index, c])));
  const getAt = (idx: number): Array<number | null> => maps.map((m) => extractCollectorMetricValue(m.get(idx), metricId));

  const verticalTiers = VERTICAL_TIER_MAP.map((t) => ({
    ...t, leftExt: getAt(t.leftExtIdx), leftInt: getAt(t.leftIntIdx), rightExt: getAt(t.rightExtIdx), rightInt: getAt(t.rightIntIdx)
  }));
  const driftLeft = getAt(13);
  const driftRight = getAt(14);
  const hasGroundDrift = [...driftLeft, ...driftRight].some((v) => v !== null);
  const hSlots = mode === 'horizontal_plants' ? HORIZONTAL_PLANTS_12_SLOTS : buildHorizontalSlots(12);
  const horizontalBars = hSlots.map((s) => ({ index: s.index, shortLabel: s.shortLabel, values: getAt(s.index) }));
  const allVals = mode === 'vertical_12'
    ? [...verticalTiers.flatMap((t) => [...t.leftExt, ...t.leftInt, ...t.rightExt, ...t.rightInt]), ...driftLeft, ...driftRight]
    : horizontalBars.flatMap((b) => b.values);
  return { mode, maxValue: Math.max(1, ...allVals.filter((v): v is number => v !== null)), verticalTiers, driftLeft, driftRight, hasGroundDrift, horizontalBars };
}

export interface AirflowComparisonData {
  hasAnyData: boolean; isoLimitPct: number;
  levels: Array<{ levelLabel: string; entries: Array<{ slotIndex: number; color: string; leftDevPct: number | null; rightDevPct: number | null }> }>;
  airMetrics: Array<{ slotIndex: number; label: string; color: string; ptoRpm: number | null; outletMs: number | null; canopyMs: number | null; airVolumeM3H: number | null }>;
}

export function buildAirflowComparisonSeries(assays: readonly ApplicationEfficiencyTestRecord[]): AirflowComparisonData {
  const limited = assays.slice(0, MAX_COMPARED_ASSAYS);
  const evals = limited.map((a) => (a.airflowAndNozzleCheck ? evaluateAirflowAndNozzleCheck(a.airflowAndNozzleCheck) : null));
  const levels = ['Terço Superior', 'Terço Médio', 'Terço Inferior'].map((levelLabel) => ({
    levelLabel,
    entries: limited.map((_, idx) => {
      const ev = evals[idx]?.levels.find((l) => l.levelLabel === levelLabel);
      return { slotIndex: idx, color: COMPARISON_SERIES_PALETTE[idx].stroke, leftDevPct: ev?.leftDeviationPct ?? null, rightDevPct: ev?.rightDeviationPct ?? null };
    })
  }));
  const airMetrics = limited.map((a, idx) => ({
    slotIndex: idx, label: getAssayDisplayLabel(a, idx), color: COMPARISON_SERIES_PALETTE[idx].stroke,
    ptoRpm: a.airflowAndNozzleCheck?.ptoRpm ?? null, outletMs: a.airflowAndNozzleCheck?.airVelocityOutletMs ?? null,
    canopyMs: a.airflowAndNozzleCheck?.airVelocityCanopyMs ?? null, airVolumeM3H: evals[idx]?.airVolumeM3H ?? a.airflowAndNozzleCheck?.computedAirVolumeM3H ?? null
  }));
  const hasAnyData = levels.some((l) => l.entries.some((e) => e.leftDevPct !== null || e.rightDevPct !== null)) || airMetrics.some((m) => m.outletMs !== null || m.airVolumeM3H !== null);
  return { hasAnyData, isoLimitPct: ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT, levels, airMetrics };
}

export function buildComparisonReportsUrl(cropId: number | null, assayIds: readonly number[]): string {
  const params = new URLSearchParams({ tab: 'relatorios' });
  if (cropId) params.set('cropId', String(cropId));
  if (assayIds.length > 0) params.set('compareIds', assayIds.slice(0, MAX_COMPARED_ASSAYS).join(','));
  return `/definicoes?${params.toString()}`;
}
