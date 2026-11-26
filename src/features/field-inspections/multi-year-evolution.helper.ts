// src/features/field-inspections/multi-year-evolution.helper.ts
// Agregador plurianual de eventos fitossanitários (vistorias/pins) cruzado com Eficiência da Aplicação (<= 110 LOC)

import type { ApplicationEfficiencyTestRecord } from '../application-efficiency/application-efficiency.types.ts';
import type { FieldInspectionRecord, FieldMapFeatureRecord } from './field-inspection.types.ts';

export interface MultiYearCampaignSummary {
  campaignYear: number;
  totalEvents: number;
  pragasCount: number;
  doencasCount: number;
  infestantesCount: number;
  otherEventsCount: number;
  highSeverityCount: number;
  mediumSeverityCount: number;
  bbchStages: string[];
  topEnemies: string[];
  efficiencyTestsCount: number;
  avgCoveragePct: number | null;
  avgDensityImpCm2: number | null;
  avgCvPct: number | null;
}

function extractYear(explicitYear?: number | null, campanhaStr?: string | null, isoDate?: string | null): number {
  if (typeof explicitYear === 'number' && explicitYear >= 2000 && explicitYear <= 2100) return explicitYear;
  if (campanhaStr) {
    const m = campanhaStr.match(/(20\d{2})/);
    if (m) return Number(m[1]);
  }
  if (isoDate) {
    const y = Number(isoDate.slice(0, 4));
    if (Number.isFinite(y) && y >= 2000 && y <= 2100) return y;
  }
  return new Date().getFullYear();
}

export function aggregateMultiYearCropEvolution(params: {
  inspections: readonly FieldInspectionRecord[];
  features: readonly FieldMapFeatureRecord[];
  efficiencyTests: readonly ApplicationEfficiencyTestRecord[];
  cropProfileId?: number | null;
}): MultiYearCampaignSummary[] {
  const { cropProfileId } = params;
  const matchCrop = (cId?: number | null, cpId?: number | null) =>
    !cropProfileId || cId === cropProfileId || cpId === cropProfileId;

  const byYear = new Map<
    number,
    {
      pragas: number; doencas: number; infestantes: number; outros: number;
      high: number; med: number; bbch: Set<string>; enemies: Map<string, number>;
      covs: number[]; dens: number[]; cvs: number[];
    }
  >();

  const ensure = (year: number) => {
    let bucket = byYear.get(year);
    if (!bucket) {
      bucket = { pragas: 0, doencas: 0, infestantes: 0, outros: 0, high: 0, med: 0, bbch: new Set(), enemies: new Map(), covs: [], dens: [], cvs: [] };
      byYear.set(year, bucket);
    }
    return bucket;
  };

  for (const rec of params.inspections) {
    if (!matchCrop(rec.cropId, rec.cropProfileId)) continue;
    const b = ensure(extractYear(rec.campaignYear, null, rec.capturedAt || rec.createdAt));
    if (rec.category === 'praga') b.pragas += 1;
    else if (rec.category === 'doenca') b.doencas += 1;
    else if (rec.category === 'infestante') b.infestantes += 1;
    else b.outros += 1;
    if (rec.severityLevel === 'alta') b.high += 1;
    if (rec.severityLevel === 'media') b.med += 1;
    if (rec.bbchStage?.trim()) b.bbch.add(rec.bbchStage.trim());
    const enemy = rec.targetEnemyName?.trim() || (['praga', 'doenca', 'infestante'].includes(rec.category) ? rec.title.trim() : '');
    if (enemy) b.enemies.set(enemy, (b.enemies.get(enemy) ?? 0) + 1);
  }

  for (const feat of params.features) {
    if (feat.type !== 'pin' || !matchCrop(feat.cropId, feat.cropProfileId)) continue;
    const b = ensure(extractYear(feat.campaignYear, null, feat.createdAt));
    b.outros += 1;
    if (feat.severityLevel === 'alta') b.high += 1;
    if (feat.severityLevel === 'media') b.med += 1;
    if (feat.bbchStage?.trim()) b.bbch.add(feat.bbchStage.trim());
    if (feat.targetEnemyName?.trim()) b.enemies.set(feat.targetEnemyName.trim(), (b.enemies.get(feat.targetEnemyName.trim()) ?? 0) + 1);
  }

  for (const test of params.efficiencyTests) {
    if (!matchCrop(test.cropId, null)) continue;
    const b = ensure(extractYear(null, test.campanha, test.dataEnsaio || test.createdAt));
    b.covs.push(test.summary.mediaCoberturaPct);
    b.dens.push(test.summary.mediaDensidadeGotasCm2);
    b.cvs.push(test.summary.cvCoberturaPct);
  }

  const avg = (arr: number[]) => (arr.length ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10 : null);

  return Array.from(byYear.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([campaignYear, b]) => ({
      campaignYear,
      totalEvents: b.pragas + b.doencas + b.infestantes + b.outros,
      pragasCount: b.pragas, doencasCount: b.doencas, infestantesCount: b.infestantes, otherEventsCount: b.outros,
      highSeverityCount: b.high, mediumSeverityCount: b.med,
      bbchStages: Array.from(b.bbch),
      topEnemies: Array.from(b.enemies.entries()).sort((a, c) => c[1] - a[1]).slice(0, 4).map(([k]) => k),
      efficiencyTestsCount: b.covs.length,
      avgCoveragePct: avg(b.covs), avgDensityImpCm2: avg(b.dens), avgCvPct: avg(b.cvs)
    }));
}
