// src/lib/__tests__/field-inspection-pdf.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  buildFieldInspectionPdfPayload,
  generateFieldInspectionPdfBytes,
  type FieldInspectionPdfInput
} from '../../services/pdf/field-inspection-pdf.generator.ts';

// JPEG mínimo válido 1x1 pixel (base64) para testar embedJpg real em Node
const TINY_VALID_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64'
);

const BASE_INPUT: FieldInspectionPdfInput = {
  issuedAt: new Date(2026, 10, 26, 10, 15, 0),
  appVersion: '1.001-rc',
  branding: { enabled: false, entityName: 'DATERRA Smart', subtitle: '' },
  holder: {
    name: 'Pedro Silva', companyName: 'Quinta da Oliveira Lda.', nif: '509123456',
    email: 'pedro@quinta.pt', phone: '+351 912 345 678', locationName: 'Caldas da Rainha, Leiria'
  },
  parcel: { name: 'Parcela Poente', crop: 'Pera Rocha', variety: 'Rocha', areaHa: 8.45 },
  records: [
    {
      id: 1, uid: 'u1', cropId: 10, cropName: 'Parcela Poente', title: 'Foco de Psila',
      category: 'praga', notes: 'Presença moderada nas rebentações novas.',
      latitude: 39.40061, longitude: -9.10914, accuracyMeters: 3.8,
      capturedAt: new Date(2026, 10, 26, 9, 45, 0).toISOString(),
      createdAt: new Date(2026, 10, 26, 9, 45, 0).toISOString(),
      syncStatus: 'local', photoBytes: new Uint8Array(TINY_VALID_JPEG)
    },
    {
      id: 2, uid: 'u1', cropId: 10, cropName: 'Parcela Poente', title: 'WSP Linha 3 (foto inválida)',
      category: 'wsp', notes: 'Teste de resiliência se JPEG estiver corrompido.',
      latitude: 39.40120, longitude: -9.10850, accuracyMeters: null,
      capturedAt: new Date(2026, 10, 26, 9, 55, 0).toISOString(),
      createdAt: new Date(2026, 10, 26, 9, 55, 0).toISOString(),
      syncStatus: 'local', photoBytes: new Uint8Array([0, 1, 2, 3, 4])
    }
  ],
  mapFeatures: [
    {
      id: 10, uid: 'u1', cropId: 10, cropName: 'Parcela Poente', type: 'pin',
      name: 'Armadilha Norte', latitude: 39.4015, longitude: -9.1090, notes: '',
      createdAt: new Date(2026, 10, 26, 9, 30, 0).toISOString()
    },
    {
      id: 11, uid: 'u1', cropId: 10, cropName: 'Parcela Poente', type: 'area',
      name: 'Mancha Pedrado', coordinates: [[-9.11, 39.40], [-9.109, 39.40], [-9.109, 39.401], [-9.11, 39.401]],
      areaHectares: 0.85, notes: '', createdAt: new Date(2026, 10, 26, 9, 40, 0).toISOString()
    }
  ]
};

describe('Relatório PDF de Vistorias de Campo (Fotos JPEG, Pins/Áreas & Branding Gated)', () => {
  it('1. Gera PDF válido (%PDF-) com foto JPEG embutida, fallback seguro para foto corrompida e branding gated', async () => {
    const payload = await buildFieldInspectionPdfPayload(BASE_INPUT);
    assert.ok(payload.reportId.startsWith('DT-VIS-'));
    assert.equal(payload.parcel.totalInspections, 2);
    assert.equal(payload.parcel.totalPins, 1);
    assert.equal(payload.parcel.totalAreas, 1);
    assert.ok(payload.parcel.totalDelimitedAreaText.includes('0,85 ha'));

    const bytesDefault = await generateFieldInspectionPdfBytes(BASE_INPUT);
    assert.equal(Buffer.from(bytesDefault.slice(0, 5)).toString('ascii'), '%PDF-');
    const docDefault = await PDFDocument.load(bytesDefault);
    assert.ok(docDefault.getPageCount() >= 1);

    const bytesBranded = await generateFieldInspectionPdfBytes({
      ...BASE_INPUT,
      branding: { enabled: true, entityName: 'Cooperativa Oeste', subtitle: 'NIF 509123456' }
    });
    assert.equal(Buffer.from(bytesBranded.slice(0, 5)).toString('ascii'), '%PDF-');

    const bytesNoPhoto = await generateFieldInspectionPdfBytes({
      ...BASE_INPUT,
      records: [{ ...BASE_INPUT.records[0], photoBytes: null }]
    });
    assert.equal(Buffer.from(bytesNoPhoto.slice(0, 5)).toString('ascii'), '%PDF-');
  });

  it('2. Governança: LOC <= 200, UTF-8 sem BOM, zero dark:, zero GlobalG.A.P., lazy-load pdf-lib e URLs DATERRA', () => {
    const targets = [
      { rel: 'src/services/pdf/field-inspection-pdf.types.ts', maxLoc: 120, forbidDark: true },
      { rel: 'src/services/pdf/field-inspection-pdf.sections.ts', maxLoc: 190, forbidDark: true },
      { rel: 'src/services/pdf/field-inspection-pdf.generator.ts', maxLoc: 160, forbidDark: true },
      { rel: 'src/features/field-inspections/FieldMapFeaturesList.tsx', maxLoc: 150, forbidDark: true },
      { rel: 'src/features/field-inspections/FieldInspectionsView.tsx', maxLoc: 200, forbidDark: true },
      { rel: 'src/lib/__tests__/field-inspection-pdf.test.ts', maxLoc: 160, forbidDark: false }
    ];

    for (const t of targets) {
      const buf = fs.readFileSync(path.resolve(t.rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${t.rel} não pode ter BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= t.maxLoc, `${t.rel} excede ${t.maxLoc} LOC (${loc})`);
      if (t.forbidDark) assert.ok(!text.includes('dark:'), `${t.rel} contém dark:`);
      if (!t.rel.includes('__tests__')) {
        assert.ok(!text.toLowerCase().includes('globalg.a.p'), `${t.rel} não pode conter GlobalG.A.P.`);
      }
    }

    const genSrc = fs.readFileSync(path.resolve('src/services/pdf/field-inspection-pdf.generator.ts'), 'utf8');
    const layoutSrc = fs.readFileSync(path.resolve('src/services/pdf/spray-audit-pdf.layout.ts'), 'utf8');
    assert.ok(genSrc.includes("await import('pdf-lib')"));
    assert.ok(genSrc.includes('setTimeout(() => URL.revokeObjectURL(url)'));
    assert.ok(layoutSrc.includes('https://smart.daterra.com.pt') && layoutSrc.includes('https://daterra.com.pt'));
  });
});
