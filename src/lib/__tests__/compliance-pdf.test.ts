// src/lib/__tests__/compliance-pdf.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPLIANCE_SECTION_LABELS,
  getDefaultSectionsForFinality
} from '../../features/compliance-reports/compliance-reports.types.ts';
import { findCalibrationsForEquipment } from '../../features/compliance-reports/report-validator.service.ts';
import { generateCompliancePdfBytes, type CompliancePdfInput } from '../../services/pdf/compliance-pdf.generator.ts';
import type { EquipmentRecord } from '../../schemas/equipment.schema.ts';
import type { ProfileCalibration } from '../../db/types.ts';

const BASE_PDF_INPUT: CompliancePdfInput = {
  reportRef: 'DT-CONF-2026-0001',
  issuedAt: new Date(Date.UTC(2026, 5, 15, 10, 30, 0)),
  isDraft: false,
  versionLabel: 'Original',
  hashSha256: 'a'.repeat(64),
  moment: 'pre_operacao',
  finality: 'dgav_paa_pre',
  identityLock: {
    nif: '501234567',
    entityName: 'Quinta DATERRA Lda',
    cropId: '101',
    parcelarioIsip: '123456789-01',
    equipmentId: 'eq-uav-1',
    serialOrPlate: 'PT-UAV-001',
    finality: 'dgav_paa_pre'
  },
  selectedSections: getDefaultSectionsForFinality('dgav_paa_pre'),
  includeAnalyticalAnnex: false,
  branding: { enabled: true, entityName: 'Quinta DATERRA Lda', subtitle: 'NIF 501234567' },
  holder: {
    entityName: 'Quinta DATERRA Lda',
    nif: '501234567',
    cartaoAplicadorNumero: 'AP-2026-001',
    autorizacaoOperadorAereoDgav: 'DGAV-AER-2026/014',
    registoOperadorUasAnac: 'PRT-OP-999',
    certificadoPilotoRemotoAnac: 'PRT-RP-001'
  },
  parcel: {
    name: 'Parcela Vinha Norte',
    cropType: 'Vinha',
    areaHa: 4.5,
    numeroParcelarioIsip: '123456789-01',
    lwaM2Ha: 14500,
    trvM3Ha: 3200
  },
  equipment: {
    name: 'Aeronave Agrícola T50',
    type: 'UAV_DRONE',
    serialOrPlate: 'PT-UAV-001',
    tankCapacityL: 40,
    mtomKg: 92
  },
  calibration: {
    updatedAtPt: '2026-06-15',
    volumeCalibradoLHa: 35,
    volumeEppoLHa: 35,
    pressaoBar: 3.0,
    velocidadeKmh: 18
  }
};

function assertValidPdfHeader(bytes: Uint8Array, label: string) {
  assert.ok(bytes.byteLength > 1000, `${label} deve gerar PDF não vazio`);
  const header = new TextDecoder('ascii').decode(bytes.slice(0, 5));
  assert.equal(header, '%PDF-', `${label} deve iniciar com %PDF-`);
}

describe('Etapa 4 — Geradores PDF Oficiais (DGAV / ANAC / ISO 16122 CIPP) & UX Refatorada', () => {
  it('1. Valida auto-seleção de secções por Finalidade Regulamentar e ligação Equipamento -> Calibração', () => {
    const dgav = getDefaultSectionsForFinality('dgav_paa_pre');
    assert.ok(dgav.includes('meteorologia_ird'));
    assert.ok(!dgav.includes('checklist_iso16122'));
    assert.equal(COMPLIANCE_SECTION_LABELS.checklist_iso16122, 'Checklist ISO 16122');

    const cipp = getDefaultSectionsForFinality('cipp_iso16122');
    assert.ok(cipp.includes('checklist_iso16122'));
    assert.ok(!cipp.includes('limites_operacionais'));

    const eq = { id: 'eq-tomix-1', legacyProfileId: 7 } as EquipmentRecord;
    const cals = [
      { id: 1, equipmentId: 'eq-tomix-1', updatedAt: '2026-05-01T10:00:00Z', working_speed_kmh: 6, working_pressure_bar: 8, working_width_m: 2.5, total_flow_lmin: 10, calculated_spray_volume_lha: 400 },
      { id: 2, equipmentId: 'eq-tomix-1', updatedAt: '2026-06-10T10:00:00Z', working_speed_kmh: 6, working_pressure_bar: 8, working_width_m: 2.5, total_flow_lmin: 12, calculated_spray_volume_lha: 480 }
    ] as ProfileCalibration[];
    const matched = findCalibrationsForEquipment(cals, eq);
    assert.equal(matched.length, 2);
    assert.equal(matched[0].id, 2);
  });

  it('2. Gera PDF válido (%PDF-) para Rascunho (Marca de Água) e Emissão Oficial DGAV + Anexo Analítico', async () => {
    const draft = await generateCompliancePdfBytes({ ...BASE_PDF_INPUT, isDraft: true });
    assertValidPdfHeader(draft.bytes, 'Rascunho');
    assert.match(draft.fileName, /^DATERRA_RASCUNHO_/);

    const official = await generateCompliancePdfBytes({ ...BASE_PDF_INPUT, includeAnalyticalAnnex: true });
    assertValidPdfHeader(official.bytes, 'Oficial DGAV + Anexo');
    assert.match(official.fileName, /^DATERRA_OFICIAL_/);
    assert.ok(official.bytes.byteLength > draft.bytes.byteLength * 0.8);
  });

  it('3. Gera PDF válido (%PDF-) para Checklist ISO 16122 nos Anexos 1, 2 e 3', async () => {
    for (const eqType of ['2D_HORIZONTAL', '3D_AXIAL', 'MANUAL_LANCE'] as const) {
      const out = await generateCompliancePdfBytes({
        ...BASE_PDF_INPUT,
        finality: 'cipp_iso16122',
        moment: 'inspecao_cipp',
        selectedSections: getDefaultSectionsForFinality('cipp_iso16122'),
        equipment: { ...BASE_PDF_INPUT.equipment!, type: eqType, cippSeloNumero: 'CIPP-2026-01' },
        cippItemStates: { '1.1': 'nenhum', '6.1': 'reparado' }
      });
      assertValidPdfHeader(out.bytes, `CIPP ${eqType}`);
    }
  });

  it('4. Governança & Blindagem de Marca: <= 200 LOC, sem BOM, zero dark:, zero marcas externas e rótulo exato', () => {
    const forbidden = /\b(yolo|dropscan|dropscope|snapcard|insumos)\b/i;
    const targets = [
      'src/services/pdf/compliance-pdf.types.ts',
      'src/services/pdf/compliance-cipp-pdf.sections.ts',
      'src/services/pdf/compliance-regulatory-pdf.sections.ts',
      'src/services/pdf/compliance-pdf.generator.ts',
      'src/features/compliance-reports/ComplianceMissingFieldsAccordion.tsx',
      'src/features/compliance-reports/compliance-pdf-builder.helper.ts',
      'src/features/compliance-reports/ComplianceReportsSection.tsx',
      'src/features/compliance-reports/report-inline-save.service.ts'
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
    const sectionSrc = fs.readFileSync(path.resolve('src/features/compliance-reports/ComplianceReportsSection.tsx'), 'utf8');
    assert.ok(sectionSrc.includes('+ Incluir Anexo Analítico Complementar'));
  });
});
