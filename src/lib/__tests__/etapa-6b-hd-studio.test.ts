// src/lib/__tests__/etapa-6b-hd-studio.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OPTICAL_HD_MAX_EDGE_PX } from '../../features/application-efficiency/optical/optical-image-decode.helper.ts';
import { segmentDropletsFromRgba } from '../../features/application-efficiency/optical/optical-droplet-segmentation.engine.ts';
import {
  HORIZONTAL_PLANTS_12_SLOTS,
  VERTICAL_12_SLOTS,
  VERTICAL_14_WITH_DRIFT_SLOTS,
  computeVerticalSymmetrySummary
} from '../../features/application-efficiency/target-scheme.positions.ts';
import {
  mapBatchFilesToPositions,
  parseBatchCollectorFilename
} from '../../features/application-efficiency/batch-filename-parser.helper.ts';
import {
  computeAirVolumeM3H,
  evaluateAirflowAndNozzleCheck
} from '../../features/application-efficiency/airflow-and-nozzle-check.helper.ts';
import { hydrateCollectorsFromRecord } from '../../features/application-efficiency/efficiency-studio.helper.ts';

function buildDenseShadowedWspRgba(w: number, h: number): Uint8ClampedArray {
  // Cartão 76x26 mm com 480x168 px (~6.3 px/mm -> ROI ~17.76 cm²). Grelha 56x14 = 784 micro-gotas (~44 imp/cm²? -> mais denso!)
  // Para > 250 imp/cm² em 17.76 cm² precisamos de > 4440 gotas: usamos 1200x410 px com grelha 130x42 = 5460 gotas!
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    // Gradiente forte de iluminação/sombra esverdeada da esquerda para a direita (100% -> 58% brilho)
    for (let x = 0; x < w; x += 1) {
      const shade = 1 - 0.42 * (x / Math.max(1, w - 1));
      const idx = (y * w + x) * 4;
      // Grelha regular espaçada 9 px (raio 2 px -> separada em cada célula)
      const gx = x % 9;
      const gy = y % 9;
      const inDot = x >= 24 && x < w - 24 && y >= 24 && y < h - 24 && (gx - 4) * (gx - 4) + (gy - 4) * (gy - 4) <= 4;
      if (inDot) {
        rgba[idx] = Math.round(18 * shade);
        rgba[idx + 1] = Math.round(42 * shade);
        rgba[idx + 2] = Math.round(168 * shade);
        rgba[idx + 3] = 255;
      } else {
        rgba[idx] = Math.round(244 * shade);
        rgba[idx + 1] = Math.round(228 * shade);
        rgba[idx + 2] = Math.round(58 * shade);
        rgba[idx + 3] = 255;
      }
    }
  }
  return rgba;
}

describe('Etapa 6B — Motor Ótico HD (1800 px + Top-Hat), Esquemas #1..#12 + D1E/D1D & Anemometria ISO 16122 (±10%)', () => {
  it('1. Motor ótico HD (1800 px + normalização Top-Hat) deteta > 250 imp/cm² sob gradiente de sombra', () => {
    assert.equal(OPTICAL_HD_MAX_EDGE_PX, 1800);
    const w = 1200;
    const h = 410;
    const rgba = buildDenseShadowedWspRgba(w, h);
    const res = segmentDropletsFromRgba({ rgba, widthPx: w, heightPx: h, cardPreset: '76x26', testedLiquid: 'agua_limpa' });
    assert.ok(res.pxPerMm >= 14, `Resolução HD esperada >= 14 px/mm, obtida ${res.pxPerMm}`);
    assert.equal(res.lowResolutionWarning, false);
    assert.ok(res.densidadeGotasCm2 > 250, `Esperava > 250 imp/cm² sob sombra, obtido ${res.densidadeGotasCm2}`);
    assert.ok(res.coberturaPct > 10 && res.coberturaPct < 40, `Cobertura inesperada: ${res.coberturaPct}%`);
  });

  it('2. Valida sequência oficial Vertical #1..#12 + D1E/D1D, Horizontal 3 Plantas x 4 papéis e parser de lote', () => {
    assert.equal(VERTICAL_12_SLOTS.length, 12);
    assert.equal(VERTICAL_14_WITH_DRIFT_SLOTS.length, 14);
    // Árvore Esquerda Exterior baixo->cima (#1 Inf., #2 Méd., #3 Sup.) e Interior cima->baixo (#4 Sup., #5 Méd., #6 Inf.)
    assert.equal(VERTICAL_12_SLOTS[0].tier, 'inferior');
    assert.equal(VERTICAL_12_SLOTS[0].depth, 'exterior');
    assert.equal(VERTICAL_12_SLOTS[2].tier, 'superior');
    assert.equal(VERTICAL_12_SLOTS[3].tier, 'superior');
    assert.equal(VERTICAL_12_SLOTS[3].depth, 'interior');
    assert.equal(VERTICAL_12_SLOTS[5].tier, 'inferior');
    // Árvore Direita Exterior cima->baixo (#7 Sup., #8 Méd., #9 Inf.) e Interior cima->baixo (#10 Sup., #11 Méd., #12 Inf.)
    assert.equal(VERTICAL_12_SLOTS[6].side, 'direita');
    assert.equal(VERTICAL_12_SLOTS[6].tier, 'superior');
    assert.equal(VERTICAL_12_SLOTS[8].tier, 'inferior');
    assert.equal(VERTICAL_12_SLOTS[9].depth, 'interior');
    assert.equal(VERTICAL_12_SLOTS[11].tier, 'inferior');

    // Horizontal 3 Plantas x 4 papéis = 12 posições
    assert.equal(HORIZONTAL_PLANTS_12_SLOTS.length, 12);
    assert.equal(HORIZONTAL_PLANTS_12_SLOTS.filter((s) => s.plantGroup === 'A').length, 4);
    assert.equal(HORIZONTAL_PLANTS_12_SLOTS.filter((s) => s.plantGroup === 'B').length, 4);
    assert.equal(HORIZONTAL_PLANTS_12_SLOTS.filter((s) => s.plantGroup === 'C').length, 4);

    // Parser em lote para _01.._12, _D1E e _D1D
    const pD1e = parseBatchCollectorFilename('2026-11-26_D1E.png');
    assert.equal(pD1e.dateIso, '2026-11-26');
    assert.equal(pD1e.positionCode, 'D1E');
    assert.equal(pD1e.positionIndex, 13);
    const pD1d = parseBatchCollectorFilename('ensaio_D1D.webp');
    assert.equal(pD1d.positionCode, 'D1D');
    assert.equal(pD1d.positionIndex, 14);

    const mapped = mapBatchFilesToPositions([{ name: '2026-11-26_03.png' }, { name: '2026-11-26_D1E.png' }, { name: '2026-11-26_D1D.jpg' }]);
    assert.deepEqual(mapped.map((m) => m.assignedIndex), [3, 13, 14]);

    const sym = computeVerticalSymmetrySummary([
      { index: 1, positionCode: '01', label: '#1', coberturaPct: 16, densidadeGotasCm2: 120, analyzed: true },
      { index: 13, positionCode: 'D1E', label: 'D1E', coberturaPct: 2.4, densidadeGotasCm2: 18, analyzed: true },
      { index: 14, positionCode: 'D1D', label: 'D1D', coberturaPct: 3.1, densidadeGotasCm2: 22, analyzed: true }
    ]);
    assert.equal(sym.driftLeftCovPct, 2.4);
    assert.equal(sym.driftRightCovPct, 3.1);

    const hydrated = hydrateCollectorsFromRecord(null, 'vertical_12');
    assert.equal(hydrated.length, 14);
    assert.equal(hydrated[12].positionCode, 'D1E');
  });

  it('3. Valida débitos por nível estritamente ISO 16122 (±10%, rejeita 11% e 14%) e calcula Volume de Ar (m³/h)', () => {
    assert.equal(computeAirVolumeM3H(25, 0.32), 28800);
    assert.equal(computeAirVolumeM3H(null, 0.32), null);

    const okEval = evaluateAirflowAndNozzleCheck({
      ptoRpm: 460, airVelocityOutletMs: 25, outletAreaM2: 0.32,
      levelFlows: [{ levelLabel: 'Médio', nominalFlowLMin: 1.0, leftMeasuredLMin: 1.09, rightMeasuredLMin: 1.05 }]
    });
    assert.equal(okEval.maxAllowedDeviationPct, 10);
    assert.equal(okEval.allLevelsIso16122Compliant, true);
    assert.equal(okEval.airVolumeM3H, 28800);

    const failEval = evaluateAirflowAndNozzleCheck({
      ptoRpm: 540,
      levelFlows: [
        { levelLabel: 'Superior', nominalFlowLMin: 1.0, leftMeasuredLMin: 1.11, rightMeasuredLMin: 1.0 }, // +11% > 10%
        { levelLabel: 'Inferior', nominalFlowLMin: 1.0, leftMeasuredLMin: 1.14, rightMeasuredLMin: 1.02 }  // +14% > 10%
      ]
    });
    assert.equal(failEval.allLevelsIso16122Compliant, false);
    assert.equal(failEval.nonCompliantCount, 2);
    assert.equal(failEval.levels[0].leftCompliant, false);
    assert.equal(failEval.levels[1].leftCompliant, false);
  });

  it('4. Governança Etapa 6B: <= 200 LOC, UTF-8 sem BOM, zero dark:, zero dossel/Dossiê e zero Exportar PDF local', () => {
    const forbidden = /\b(dossiê|dossel|yolo|ultralytics|roboflow|dropscan|dropscope|snapcard|insumos|relative span)\b/i;
    const files = [
      'src/features/application-efficiency/optical/optical-image-decode.helper.ts',
      'src/features/application-efficiency/optical/optical-cielab-overlay.helper.ts',
      'src/features/application-efficiency/optical/optical-droplet-segmentation.engine.ts',
      'src/features/application-efficiency/target-scheme.positions.ts',
      'src/features/application-efficiency/batch-filename-parser.helper.ts',
      'src/features/application-efficiency/airflow-and-nozzle-check.helper.ts',
      'src/features/application-efficiency/AirflowAndNozzleCheckCard.tsx',
      'src/features/application-efficiency/SprayTargetSchemeSvg.tsx',
      'src/features/application-efficiency/EfficiencyStepContext.tsx',
      'src/features/application-efficiency/EfficiencyStepGranulometryTable.tsx',
      'src/features/application-efficiency/EfficiencyStepSynthesis.tsx',
      'src/features/application-efficiency/efficiency-studio.helper.ts',
      'src/features/application-efficiency/useApplicationEfficiencyModal.ts',
      'src/features/application-efficiency/ApplicationEfficiencyInlineEditor.tsx',
      'src/features/application-efficiency/ApplicationEfficiencyTab.tsx',
      'src/features/application-efficiency/application-efficiency.types.ts'
    ];
    for (const rel of files) {
      const buf = fs.readFileSync(path.resolve(rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${rel} tem BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= 200, `${rel} excede 200 LOC (${loc})`);
      assert.ok(!text.includes('dark:'), `${rel} tem dark:`);
      assert.ok(!forbidden.test(text), `${rel} contém termo proibido`);
      assert.ok(!text.includes('Exportar PDF'), `${rel} não pode ter botão local Exportar PDF`);
      assert.ok(!/<select[\s>]/i.test(text), `${rel} usa <select> nativo`);
      assert.ok(!/type=["']date["']/i.test(text), `${rel} usa <input type="date"> nativo`);
    }
  });
});
