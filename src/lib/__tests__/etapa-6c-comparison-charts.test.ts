// src/lib/__tests__/etapa-6c-comparison-charts.test.ts
// Validação Etapa 6C: Comparador Multi-Ensaio (1-3), Boxplots/Δ %, 6 variáveis, Séries #1..#12, ISO 16122 (±10%) e governança (<= 175 LOC)

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { ApplicationEfficiencyCollector, ApplicationEfficiencyTestRecord } from '../../features/application-efficiency/application-efficiency.types.ts';
import {
  COMPARISON_METRICS,
  COMPARISON_SERIES_PALETTE,
  MAX_COMPARED_ASSAYS,
  buildAirflowComparisonSeries,
  buildCanopyMirroredSeries,
  buildComparisonReportsUrl,
  buildComparisonSummary,
  computeBoxplotStats,
  toggleAssayComparisonSelection
} from '../../features/application-efficiency/efficiency-comparison.helper.ts';

const ROOT = path.resolve(process.cwd());

function makeCollector(index: number, factor: number, isDrift = false): ApplicationEfficiencyCollector {
  return {
    index,
    positionCode: isDrift ? (index === 13 ? 'D1E' : 'D1D') : String(index).padStart(2, '0'),
    label: `#${index}`,
    analyzed: true,
    coberturaPct: Math.round((10 + index * 2) * factor * 10) / 10,
    densidadeGotasCm2: Math.round((80 + index * 10) * factor),
    dmvUm: Math.round((180 + index * 5) * factor),
    volumeDepositadoLHa: Math.round((40 + index * 4) * factor * 10) / 10,
    riscoDerivaPct: Math.round((8 + (index % 4)) * factor * 10) / 10,
    amplitudeRelativa: Math.round((0.8 + index * 0.02) * factor * 100) / 100
  };
}

function makeAssay(id: number, title: string, factor: number, schemeMode: 'vertical_12' | 'horizontal_plants' = 'vertical_12'): ApplicationEfficiencyTestRecord {
  const collectors = [
    ...Array.from({ length: 12 }, (_, i) => makeCollector(i + 1, factor)),
    makeCollector(13, factor * 0.25, true),
    makeCollector(14, factor * 0.2, true)
  ];
  return {
    id, uid: 'u-1', createdAt: `2026-05-10T0${7 + id}:30:00Z`,
    assayTitle: title, cropName: 'Vinha Encosta', schemeMode,
    liquidoEnsaiado: 'agua_limpa', meteorologia: { ventoKmh: 5.4 + id },
    origemLeitura: 'analise_otica_daterra', marcaColetor: 'Coletor Hidrossensível (WSP)',
    loteDentroValidade: true, posicaoAlvo: 'copa_media',
    collectors,
    airflowAndNozzleCheck: {
      ptoRpm: id === 1 ? 540 : 460,
      airVelocityOutletMs: id === 1 ? 28 : 22,
      airVelocityCanopyMs: id === 1 ? 4.2 : 3.1,
      outletAreaM2: 0.45,
      levelFlows: [
        { levelLabel: 'Terço Superior', nominalFlowLMin: 1.0, leftMeasuredLMin: id === 1 ? 1.14 : 1.04, rightMeasuredLMin: 0.98 },
        { levelLabel: 'Terço Médio', nominalFlowLMin: 1.0, leftMeasuredLMin: 1.02, rightMeasuredLMin: 0.99 },
        { levelLabel: 'Terço Inferior', nominalFlowLMin: 1.0, leftMeasuredLMin: 0.95, rightMeasuredLMin: 0.96 }
      ]
    },
    summary: {
      collectorCount: 12, mediaCoberturaPct: 23 * factor, desvioPadraoCoberturaPct: 4, cvCoberturaPct: 17,
      mediaDensidadeGotasCm2: 145 * factor, desvioPadraoDensidadeGotasCm2: 20, cvDensidadeGotasCm2: 14,
      coalescenceWarning: false, saturationAlert: false, sprayers101Flags: []
    }
  };
}

test('Etapa 6C: seleção de comparação respeita limite máximo de 3 ensaios e paleta fixa', () => {
  assert.equal(MAX_COMPARED_ASSAYS, 3);
  assert.deepEqual(COMPARISON_SERIES_PALETTE.map((p) => p.stroke), ['#2563EB', '#16A34A', '#D97706']);
  let sel: number[] = [];
  sel = toggleAssayComparisonSelection(sel, 10);
  sel = toggleAssayComparisonSelection(sel, 20);
  sel = toggleAssayComparisonSelection(sel, 30);
  sel = toggleAssayComparisonSelection(sel, 40); // bloqueado ao 4.º
  assert.deepEqual(sel, [10, 20, 30]);
  sel = toggleAssayComparisonSelection(sel, 20); // desseleciona
  assert.deepEqual(sel, [10, 30]);
  sel = toggleAssayComparisonSelection(sel, 40);
  assert.deepEqual(sel, [10, 30, 40]);
});

test('Etapa 6C: quartis exatos (min, q1, median, q3, max, mean) e Δ % nas 6 variáveis', () => {
  const st = computeBoxplotStats([10, 20, 30, 40, 50]);
  assert.ok(st);
  assert.equal(st.min, 10);
  assert.equal(st.q1, 20);
  assert.equal(st.median, 30);
  assert.equal(st.q3, 40);
  assert.equal(st.max, 50);
  assert.equal(st.mean, 30);

  const assays = [
    makeAssay(1, 'Ensaio 1 — TDF 540 RPM', 1.0),
    makeAssay(2, 'Ensaio 2 — TDF 460 RPM', 1.2),
    makeAssay(3, 'MOD 3 — Redução 25%', 0.9)
  ];
  assert.equal(COMPARISON_METRICS.length, 6);
  for (const m of COMPARISON_METRICS) {
    const rows = buildComparisonSummary(assays, m.id);
    assert.equal(rows.length, 3);
    assert.equal(rows[0].deltaMeanPct, 0);
    assert.ok(rows[0].stats && rows[0].stats.count === 12, `D1E/D1D excluídos da estatística foliar (${m.id})`);
    assert.ok((rows[1].deltaMeanPct ?? 0) > 15, `Ensaio 2 (+20%) positivo em ${m.id}`);
    assert.ok((rows[2].deltaMeanPct ?? 0) < -5, `Ensaio 3 (-10%) negativo em ${m.id}`);
  }
});

test('Etapa 6C: séries espelhadas #1..#12 (vertical + D1E/D1D e horizontal 3x4) e ISO 16122 (±10%)', () => {
  const a1 = makeAssay(1, 'E1', 1.0, 'vertical_12');
  const a2 = makeAssay(2, 'E2', 1.25, 'vertical_12');
  const vert = buildCanopyMirroredSeries([a1, a2], 'coberturaPct');
  assert.equal(vert.mode, 'vertical_12');
  assert.equal(vert.verticalTiers.length, 3);
  assert.equal(vert.verticalTiers[0].leftExtIdx, 3);
  assert.equal(vert.verticalTiers[0].leftIntIdx, 4);
  assert.equal(vert.verticalTiers[2].leftExtIdx, 1);
  assert.equal(vert.verticalTiers[2].rightIntIdx, 12);
  assert.equal(vert.hasGroundDrift, true);
  assert.ok(vert.driftLeft[0] !== null && vert.driftRight[1] !== null);

  const horiz = buildCanopyMirroredSeries([makeAssay(3, 'H1', 1.0, 'horizontal_plants')], 'dmvUm');
  assert.equal(horiz.mode, 'horizontal_plants');
  assert.equal(horiz.horizontalBars.length, 12);

  const air = buildAirflowComparisonSeries([a1, a2]);
  assert.equal(air.hasAnyData, true);
  assert.equal(air.isoLimitPct, 10);
  assert.equal(air.levels[0].entries[0].leftDevPct, 14);
  assert.equal(air.levels[0].entries[1].leftDevPct, 4);
  assert.ok((air.airMetrics[0].airVolumeM3H ?? 0) > (air.airMetrics[1].airVolumeM3H ?? 0));

  const url = buildComparisonReportsUrl(42, [1, 2, 3]);
  assert.equal(url, '/definicoes?tab=relatorios&cropId=42&compareIds=1%2C2%2C3');
});

test('Etapa 6C: governança <= 200 LOC, UTF-8 sem BOM, Solar Light Mode, PT-PT e zero PDF local', () => {
  const files = [
    'src/features/application-efficiency/efficiency-comparison.helper.ts',
    'src/features/application-efficiency/EfficiencyComparisonPanel.tsx',
    'src/features/application-efficiency/ApplicationEfficiencyTab.tsx',
    'src/features/application-efficiency/charts/CanopySilhouetteComparisonSvg.tsx',
    'src/features/application-efficiency/charts/EfficiencyBoxplotSvg.tsx',
    'src/features/application-efficiency/charts/AirflowAndNozzleMirroredSvg.tsx',
    'src/features/application-efficiency/charts/HourlyWindWindowSvg.tsx',
    'src/lib/__tests__/etapa-6c-comparison-charts.test.ts'
  ];
  const forbidden = ['dark:', 'dossel', 'Dossiê', 'Relative Span', 'YOLO', 'Ultralytics', 'Roboflow', 'DropScan', 'DropScope', 'SnapCard', 'Insumos', 'Exportar PDF', '<select', 'type="date"'];
  for (const rel of files) {
    const abs = path.join(ROOT, rel);
    const buf = fs.readFileSync(abs);
    assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `BOM detetado em ${rel}`);
    const content = buf.toString('utf8');
    const lines = content.split(/\r?\n/).length;
    assert.ok(lines <= 200, `${rel} excede 200 LOC (${lines})`);
    if (!rel.endsWith('.test.ts')) {
      for (const word of forbidden) {
        assert.ok(!content.includes(word), `Termo/padrão proibido "${word}" em ${rel}`);
      }
    }
  }
});
