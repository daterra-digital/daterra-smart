// src/lib/__tests__/optical-efficiency.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COLLECTOR_EDGE_EXCLUSION_MM,
  computeCollectorCalibration
} from '../../features/application-efficiency/optical/optical-collector-calibration.helper.ts';
import { runDaterraOpticalAnalysis } from '../../features/application-efficiency/optical/onnx-model-adapter.service.ts';
import {
  EQUIPMENT_SPRAY_PROTOCOLS,
  evaluateSprayEfficiencyDiagnostic
} from '../../features/application-efficiency/equipment-spray-protocol.library.ts';
import { summarizeApplicationEfficiency } from '../../features/application-efficiency/application-efficiency.service.ts';

function buildSyntheticWspRgba(width: number, height: number, spots: Array<{ cx: number; cy: number; r: number }>): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const inSpot = spots.some((s) => Math.hypot(x - s.cx, y - s.cy) <= s.r);
      if (inSpot) {
        rgba[idx] = 18; rgba[idx + 1] = 42; rgba[idx + 2] = 165; rgba[idx + 3] = 255; // Mancha azul
      } else {
        rgba[idx] = 246; rgba[idx + 1] = 228; rgba[idx + 2] = 62; rgba[idx + 3] = 255; // Fundo amarelo WSP
      }
    }
  }
  return rgba;
}

describe('Etapa 5 — Análise Ótica DATERRA Smart (CIELAB/Watershed) & Bibliotecas por Equipamento', () => {
  it('1. Valida calibração métrica (76x26 mm e 52x76 mm) com margem de exclusão de 1,0 mm', () => {
    assert.equal(COLLECTOR_EDGE_EXCLUSION_MM, 1.0);
    const c76 = computeCollectorCalibration('76x26', 760, 260);
    assert.equal(c76.effectiveWidthMm, 74);
    assert.equal(c76.effectiveHeightMm, 24);
    assert.equal(c76.effectiveAreaCm2, 17.76);
    assert.equal(c76.umPerPxAvg, 100);

    const c52 = computeCollectorCalibration('52x76', 520, 760);
    assert.equal(c52.effectiveWidthMm, 50);
    assert.equal(c52.effectiveHeightMm, 74);
    assert.equal(c52.effectiveAreaCm2, 37);
  });

  it('2. Segmenta imagem sintética CIELAB/Watershed e extrai Cobertura %, gotas/cm², DMV, DMN, Span e Dispersão', async () => {
    const spots = [
      { cx: 80, cy: 60, r: 5 },
      { cx: 140, cy: 60, r: 6 },
      { cx: 200, cy: 65, r: 5 },
      { cx: 260, cy: 70, r: 7 },
      { cx: 320, cy: 65, r: 4 },
      // Par adjacente tocando-se para testar separação Watershed
      { cx: 120, cy: 130, r: 6 },
      { cx: 130, cy: 130, r: 6 }
    ];
    const rgba = buildSyntheticWspRgba(380, 180, spots);
    const res = await runDaterraOpticalAnalysis({
      rgba, widthPx: 380, heightPx: 180, cardPreset: '76x26', testedLiquid: 'agua_limpa'
    });

    assert.equal(res.engineUsed, 'daterra_optical_cielab_watershed');
    assert.ok(res.dropletCount >= 6, `Esperava >= 6 gotas detetadas, obtido ${res.dropletCount}`);
    assert.ok(res.coberturaPct > 0.5 && res.coberturaPct < 10);
    assert.ok(res.densidadeGotasCm2 > 0);
    assert.ok(res.dmvUm !== null && res.dmvUm > 0);
    assert.ok(res.dmnUm !== null && res.dmnUm > 0);
    assert.ok(res.amplitudeRelativa !== null && res.amplitudeRelativa >= 0);
    assert.ok(res.coeficienteDispersao !== null && res.coeficienteDispersao >= 1);
    assert.ok(res.volumeDepositadoLHa !== null && res.volumeDepositadoLHa > 0);
  });

  it('3. Valida aferição contra os 5 perfis reais de referência e os 4 protocolos de equipamento', () => {
    assert.equal(Object.keys(EQUIPMENT_SPRAY_PROTOCOLS).length, 4);

    // 1. Alta densidade 22,74% -> alerta coalescência
    const sHigh = summarizeApplicationEfficiency([{ index: 1, label: 'C1', coberturaPct: 22.74, densidadeGotasCm2: 140 }]);
    const dHigh = evaluateSprayEfficiencyDiagnostic(sHigh, 'arboreal_airblast', 'contacto');
    assert.ok(dHigh.findings.some((f) => f.code === 'COALESCENCE_ALERT'));
    assert.ok(dHigh.findings.some((f) => f.code === 'RUNOFF_RISK'));

    // 2. Sub-dosagem 1,59% -> sub-cobertura
    const sLow = summarizeApplicationEfficiency([{ index: 1, label: 'C1', coberturaPct: 1.59, densidadeGotasCm2: 12 }]);
    const dLow = evaluateSprayEfficiencyDiagnostic(sLow, 'horizontal_boom', 'contacto');
    assert.ok(dLow.findings.some((f) => f.code === 'UNDER_COVERAGE'));
    assert.ok(dLow.findings.some((f) => f.code === 'LOW_DENSITY'));

    // 3. Gota fina DMV 201 µm -> risco deriva
    const sFine = summarizeApplicationEfficiency([{ index: 1, label: 'C1', coberturaPct: 12, densidadeGotasCm2: 65 }]);
    const dFine = evaluateSprayEfficiencyDiagnostic(sFine, 'uav_drone', 'contacto', { dmvUm: 201, riscoDerivaPct: 22 });
    assert.ok(dFine.findings.some((f) => f.code === 'DRIFT_RISK_FINE_DROPLETS'));

    // 4. Aplicação equilibrada 7,39% (UAV sistémico) -> ótimo
    const sBal = summarizeApplicationEfficiency([{ index: 1, label: 'C1', coberturaPct: 7.39, densidadeGotasCm2: 40 }]);
    const dBal = evaluateSprayEfficiencyDiagnostic(sBal, 'uav_drone', 'sistemico', { dmvUm: 275, riscoDerivaPct: 4 });
    assert.equal(dBal.status, 'otimo');
    assert.ok(dBal.findings.some((f) => f.code === 'OPTIMAL_DEPOSITION'));

    // 5. Gota grossa DMV 400 µm -> dispersão alta + manual_lance sobre-molhamento
    const sCoarse = summarizeApplicationEfficiency([{ index: 1, label: 'C1', coberturaPct: 27, densidadeGotasCm2: 45 }]);
    const dCoarse = evaluateSprayEfficiencyDiagnostic(sCoarse, 'manual_lance', 'sistemico', { dmvUm: 400, coeficienteDispersao: 2.5 });
    assert.ok(dCoarse.findings.some((f) => f.code === 'HIGH_DISPERSION_COARSE'));
    assert.ok(dCoarse.findings.some((f) => f.code === 'RUNOFF_RISK'));
  });

  it('4. Governança & Blindagem de Marca: <= 200 LOC, sem BOM, zero dark:, zero marcas proibidas e zero select/date nativos', () => {
    const forbidden = /\b(yolo|ultralytics|roboflow|dropscan|dropscope|snapcard|insumos)\b/i;
    const targets = [
      'src/features/application-efficiency/equipment-spray-protocol.library.ts',
      'src/features/application-efficiency/optical/optical-collector-calibration.helper.ts',
      'src/features/application-efficiency/optical/optical-cielab-overlay.helper.ts',
      'src/features/application-efficiency/optical/optical-droplet-segmentation.engine.ts',
      'src/features/application-efficiency/optical/onnx-model-adapter.service.ts',
      'src/features/application-efficiency/optical/OpticalCollectorAnalyzerModal.tsx',
      'src/features/application-efficiency/ApplicationEfficiencyModal.tsx',
      'src/features/application-efficiency/application-efficiency.types.ts',
      'src/services/pdf/compliance-regulatory-pdf.sections.ts'
    ];
    for (const rel of targets) {
      const buf = fs.readFileSync(path.resolve(rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${rel} não pode ter BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= 200, `${rel} excede 200 LOC (${loc})`);
      assert.ok(!text.includes('dark:'), `${rel} não pode conter classes dark:`);
      assert.ok(!forbidden.test(text), `${rel} contém marca externa ou termo proibido`);
      assert.ok(!/<select[\s>]/i.test(text), `${rel} não pode usar <select> nativo`);
      assert.ok(!/type=["']date["']/i.test(text), `${rel} não pode usar <input type="date"> nativo`);
    }
  });
});
