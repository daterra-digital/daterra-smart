// src/lib/__tests__/application-efficiency.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDispersionCoefficient,
  computeRelativeSpan,
  enrichCollectorMetrics,
  summarizeApplicationEfficiency
} from '../../features/application-efficiency/application-efficiency.service.ts';
import {
  APPLICATION_EFFICIENCY_TITLE,
  type ApplicationEfficiencyCollector
} from '../../features/application-efficiency/application-efficiency.types.ts';
import {
  IDENTIFICATION_METHODS,
  PHYTOSANITARY_DIAGNOSIS_SECTION_TITLE,
  createEmptyPhytosanitaryDiagnosis
} from '../../features/cultural-operations/phytosanitary-diagnosis.types.ts';
import {
  PRODUCTION_INPUTS_SECTION_TITLE,
  createEmptyProductionInputEntry
} from '../../features/cultural-operations/production-inputs.types.ts';

describe('Etapa 2 — Controlo de Eficiência da Aplicação, Diagnóstico Fitossanitário & Fatores de Produção', () => {
  it('1. Calcula média, desvio padrão, CV %, Amplitude Relativa e Coeficiente de Dispersão', () => {
    const span = computeRelativeSpan(120, 250, 370);
    assert.equal(span, 1);
    const disp = computeDispersionCoefficient(250, 125);
    assert.equal(disp, 2);

    const c1 = enrichCollectorMetrics({
      index: 1, label: 'Coletor 1', coberturaPct: 10, densidadeGotasCm2: 40,
      dv01Um: 120, dmvUm: 250, dv09Um: 370, dmnUm: 125
    });
    const c2 = enrichCollectorMetrics({
      index: 2, label: 'Coletor 2', coberturaPct: 14, densidadeGotasCm2: 60
    });
    assert.equal(c1.amplitudeRelativa, 1);
    assert.equal(c1.coeficienteDispersao, 2);

    const summary = summarizeApplicationEfficiency([c1, c2]);
    assert.equal(summary.collectorCount, 2);
    assert.equal(summary.mediaCoberturaPct, 12);
    assert.equal(summary.mediaDensidadeGotasCm2, 50);
    assert.ok(summary.cvCoberturaPct > 20 && summary.cvCoberturaPct < 25);
    assert.equal(summary.coalescenceWarning, false);
    assert.equal(summary.saturationAlert, false);
    assert.equal(summary.sprayers101Flags.length, 0);
  });

  it('2. Aciona bandeiras Sprayers101 de coalescência (> 20%) e saturação (> 50%)', () => {
    const collectors: ApplicationEfficiencyCollector[] = [
      { index: 1, label: 'Coletor 1', coberturaPct: 24, densidadeGotasCm2: 85 },
      { index: 2, label: 'Coletor 2', coberturaPct: 55, densidadeGotasCm2: 110 }
    ];
    const summary = summarizeApplicationEfficiency(collectors, { loteDentroValidade: false });
    assert.equal(summary.coalescenceWarning, true);
    assert.equal(summary.saturationAlert, true);

    const codes = summary.sprayers101Flags.map((f) => f.code);
    assert.ok(codes.includes('COALESCENCE_GT_20'));
    assert.ok(codes.includes('SATURATION_GT_50'));
    assert.ok(codes.includes('EXPIRED_COLLECTOR_LOT'));
  });

  it('3. Valida contratos Diagnóstico Fitossanitário (sem "Fenologia" no título) e Fatores de Produção (sem "Insumos")', () => {
    assert.equal(APPLICATION_EFFICIENCY_TITLE, 'Controlo de Eficiência da Aplicação');
    assert.equal(PHYTOSANITARY_DIAGNOSIS_SECTION_TITLE, 'Diagnóstico Fitossanitário');
    assert.ok(!/fenologia/i.test(PHYTOSANITARY_DIAGNOSIS_SECTION_TITLE));
    assert.equal(PRODUCTION_INPUTS_SECTION_TITLE, 'Fatores de Produção');
    assert.ok(!/insumos/i.test(PRODUCTION_INPUTS_SECTION_TITLE));

    assert.equal(IDENTIFICATION_METHODS.length, 5);
    const diag = createEmptyPhytosanitaryDiagnosis('Vinha');
    assert.equal(diag.cultura, 'Vinha');
    assert.equal(diag.metodoIdentificacao, 'observacao_visual');

    const inp = createEmptyProductionInputEntry('BIOPROTECAO_BASE_BIOESTIMULACAO');
    assert.equal(inp.catalogSource, 'BIOPROTECAO_BASE_BIOESTIMULACAO');
    assert.ok(inp.id.length > 0);
  });

  it('4. Governança: <= 200 LOC, UTF-8 sem BOM, zero dark:, zero termos proibidos e zero select/date nativos', () => {
    const forbiddenPtBr = /\b(insumos|safra|umidade|ponta|autopropelido)\b/i;
    const targets = [
      'src/features/application-efficiency/application-efficiency.types.ts',
      'src/features/application-efficiency/application-efficiency.service.ts',
      'src/features/application-efficiency/ApplicationEfficiencyModal.tsx',
      'src/features/cultural-operations/phytosanitary-diagnosis.types.ts',
      'src/features/cultural-operations/production-inputs.types.ts',
      'src/features/cultural-operations/ProductionInputsSelector.tsx',
      'src/features/cultural-operations/CulturalOperationModal.tsx',
      'src/features/field-inspections/FieldInspectionsView.tsx',
      'src/features/drone-buffers/DroneBuffersView.tsx',
      'src/db/db.ts',
      'src/db/dbCultureMigration.ts',
      'src/services/auth/sessionCleanupService.ts'
    ];

    for (const rel of targets) {
      const buf = fs.readFileSync(path.resolve(rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${rel} não pode ter BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= 200, `${rel} excede 200 LOC (${loc})`);
      assert.ok(!text.includes('dark:'), `${rel} não pode conter classes dark:`);
      assert.ok(!forbiddenPtBr.test(text), `${rel} contém termo PT-BR proibido`);
      assert.ok(!/<select[\s>]/i.test(text), `${rel} não pode usar <select> nativo`);
      assert.ok(!/type=["']date["']/i.test(text), `${rel} não pode usar <input type="date"> nativo`);
    }
  });
});
