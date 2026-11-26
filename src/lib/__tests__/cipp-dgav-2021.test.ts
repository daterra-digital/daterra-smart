// src/lib/__tests__/cipp-dgav-2021.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CIPP_DEFECT_STATUSES,
  CIPP_DGAV_2021_ANEXO_1,
  CIPP_DGAV_2021_ANEXO_2,
  CIPP_DGAV_2021_ANEXO_3,
  CIPP_DGAV_2021_ANNEXES,
  resolveCippAnnexForEquipmentType,
  type CippAnnexMatrix
} from '../../features/profiles/data/cipp-dgav-2021.ts';

function assertAnnexIntegrity(annex: CippAnnexMatrix, expectedRubrics: number) {
  assert.equal(annex.rubrics.length, expectedRubrics, `${annex.annexId} deve ter ${expectedRubrics} rubricas`);
  const validStatuses = new Set<string>(CIPP_DEFECT_STATUSES);

  annex.rubrics.forEach((rubric, idx) => {
    assert.equal(rubric.number, idx + 1, `${annex.annexId} rubrica #${idx + 1} numerada sequencialmente`);
    assert.ok(rubric.items.length > 0, `${annex.annexId} rubrica ${rubric.number} deve ter itens`);
    for (const item of rubric.items) {
      assert.ok(item.allowedStates.length > 0, `${item.code} deve definir estados permitidos`);
      for (const st of item.allowedStates) {
        assert.ok(validStatuses.has(st), `${item.code} contém estado inválido: ${st}`);
      }
      if (item.maxDefectSeverity === 'pequeno') {
        assert.ok(!item.allowedStates.includes('grave'), `${item.code} (max pequeno) não pode permitir grave`);
      }
    }
  });
}

describe('Matrizes Oficiais CIPP — Boletim Técnico DGAV 2021 (DL n.º 78/2020 + ISO 16122:2015)', () => {
  it('1. Valida integridade estrutural das 12 rubricas do Anexo 1 (Culturas Baixas)', () => {
    assertAnnexIntegrity(CIPP_DGAV_2021_ANEXO_1, 12);
    assert.match(CIPP_DGAV_2021_ANEXO_1.rubrics[0].title, /Estado geral/i);
    assert.match(CIPP_DGAV_2021_ANEXO_1.rubrics[8].title, /Barra de pulverização/i);
    assert.match(CIPP_DGAV_2021_ANEXO_1.rubrics[10].title, /Distribuição transversal/i);
    assert.match(CIPP_DGAV_2021_ANEXO_1.rubrics[11].title, /Ventilador/i);

    const barraTolerances = CIPP_DGAV_2021_ANEXO_1.rubrics[8].items.map((i) => i.tolerance ?? '').join(' ');
    assert.match(barraTolerances, /10 cm/);
    assert.match(barraTolerances, /2,5%/);

    const distTolerances = CIPP_DGAV_2021_ANEXO_1.rubrics[10].items.map((i) => i.tolerance ?? '').join(' ');
    assert.match(distTolerances, /CV <= 10%/);
    assert.match(distTolerances, /<= 15%/);
  });

  it('2. Valida integridade estrutural das 12 rubricas do Anexo 2 (Arbustivas e Arbóreas)', () => {
    assertAnnexIntegrity(CIPP_DGAV_2021_ANEXO_2, 12);
    assert.match(CIPP_DGAV_2021_ANEXO_2.rubrics[8].title, /Bicos \/ Barra/i);
    assert.match(CIPP_DGAV_2021_ANEXO_2.rubrics[9].title, /Quebra de pressão/i);
    assert.match(CIPP_DGAV_2021_ANEXO_2.rubrics[10].title, /Distribuição/i);
    assert.match(CIPP_DGAV_2021_ANEXO_2.rubrics[11].title, /Ventilador/i);

    const qPressao = CIPP_DGAV_2021_ANEXO_2.rubrics[9].items.map((i) => i.tolerance ?? '').join(' ');
    assert.match(qPressao, /<= 15%/);
    assert.match(qPressao, /<= 10%/);
  });

  it('3. Valida integridade estrutural das 11 rubricas do Anexo 3 (Pulverização Manual / Pistolas e Lanças)', () => {
    assertAnnexIntegrity(CIPP_DGAV_2021_ANEXO_3, 11);
    assert.match(CIPP_DGAV_2021_ANEXO_3.rubrics[8].title, /Gatilho da pistola/i);
    assert.match(CIPP_DGAV_2021_ANEXO_3.rubrics[9].title, /Regulação do débito/i);
    assert.match(CIPP_DGAV_2021_ANEXO_3.rubrics[10].title, /Medição de débito/i);

    const medicao = CIPP_DGAV_2021_ANEXO_3.rubrics[10].items[0].tolerance ?? '';
    assert.match(medicao, /L\/min/);
    assert.match(medicao, /bar/);
    assert.match(medicao, /tubagem/i);
  });

  it('4. Seleciona automaticamente o Anexo 1, 2 ou 3 conforme a tipologia do equipamento', () => {
    assert.equal(Object.keys(CIPP_DGAV_2021_ANNEXES).length, 3);
    assert.equal(resolveCippAnnexForEquipmentType('2D_HORIZONTAL').annexId, 'ANEXO_1');
    assert.equal(resolveCippAnnexForEquipmentType('3D_AXIAL').annexId, 'ANEXO_2');
    assert.equal(resolveCippAnnexForEquipmentType('3D_TANGENTIAL').annexId, 'ANEXO_2');
    assert.equal(resolveCippAnnexForEquipmentType('MANUAL_LANCE').annexId, 'ANEXO_3');
  });

  it('5. Governança: <= 200 LOC, UTF-8 sem BOM, zero dark:, zero Insumos e zero select/date nativos', () => {
    const targets = [
      'src/features/profiles/data/cipp-dgav-2021-types.ts',
      'src/features/profiles/data/cipp-dgav-2021-anexo1.ts',
      'src/features/profiles/data/cipp-dgav-2021-anexo2.ts',
      'src/features/profiles/data/cipp-dgav-2021-anexo3.ts',
      'src/features/profiles/data/cipp-dgav-2021.ts',
      'src/features/settings/profile/UserProfileRegulatorySection.tsx',
      'src/features/perfis/components/CultureRegulatoryFields.tsx',
      'src/features/settings/equipment/EquipmentCippRegulatoryFields.tsx',
      'src/features/perfis/components/calibration/CalibrationReportChecklistModal.tsx',
      'src/features/perfis/components/calibration/CalibrationParamsCard.tsx',
      'src/features/perfis/components/calibration/CalibrationResultsBento.tsx',
      'src/features/perfis/components/calibration/CalibrationSection.tsx'
    ];

    for (const rel of targets) {
      const buf = fs.readFileSync(path.resolve(rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${rel} não pode ter BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= 200, `${rel} excede 200 LOC (${loc})`);
      assert.ok(!text.includes('dark:'), `${rel} não pode conter classes dark:`);
      assert.ok(!/insumos/i.test(text), `${rel} não pode conter a palavra Insumos`);
      assert.ok(!/<select[\s>]/i.test(text), `${rel} não pode usar <select> nativo`);
      assert.ok(!/type=["']date["']/i.test(text), `${rel} não pode usar <input type="date"> nativo`);
    }
  });
});
