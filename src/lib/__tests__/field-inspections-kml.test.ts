// src/lib/__tests__/field-inspections-kml.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFieldInspectionsKml,
  escapeXml,
  formatKmlDateTimePt,
  formatPtDecimalKml
} from '../../features/field-inspections/field-inspection-kml.service.ts';
import {
  FieldInspectionMetaSchema,
  FieldMapFeatureSchema,
  type FieldInspectionRecord,
  type FieldMapFeatureRecord
} from '../../features/field-inspections/field-inspection.types.ts';
import {
  computePolygonAreaHectares,
  formatAreaPt
} from '../../features/field-inspections/field-inspection-geo.helper.ts';
import {
  PORTUGAL_DEFAULT_CENTER,
  resolveFieldMapInitialCenter
} from '../../features/field-inspections/field-inspection-region.helper.ts';

const SAMPLE_RECORDS: FieldInspectionRecord[] = [
  {
    id: 1, uid: 'user-123', cropId: 42, cropName: 'Olival Norte & Sul <3D>',
    title: 'Foco de Traça > 5% & "Alerta"', category: 'praga',
    notes: 'Borda oeste < 10m; aplicar monitorização & registo.',
    latitude: 38.015061, longitude: -7.863234, accuracyMeters: 4.5,
    capturedAt: new Date(2026, 10, 25, 9, 5, 0).toISOString(),
    createdAt: new Date(2026, 10, 25, 9, 5, 0).toISOString(), syncStatus: 'local'
  }
];

// Quadrado aproximado ~100m x 100m (~1 ha) em Caldas da Rainha (lat 39.40)
const SAMPLE_SQUARE_1HA: Array<[number, number]> = [
  [-9.1100, 39.4000],
  [-9.10884, 39.4000],
  [-9.10884, 39.4009],
  [-9.1100, 39.4009]
];

const SAMPLE_FEATURES: FieldMapFeatureRecord[] = [
  {
    id: 10, uid: 'user-123', cropId: 42, cropName: 'Olival Norte', type: 'pin',
    name: 'Armadilha & Ponto #1', latitude: 39.4005, longitude: -9.1095, notes: '',
    createdAt: new Date(2026, 10, 25, 10, 0, 0).toISOString()
  },
  {
    id: 11, uid: 'user-123', cropId: 42, cropName: 'Olival Norte', type: 'area',
    name: 'Talhão <Poente>', coordinates: SAMPLE_SQUARE_1HA, areaHectares: 1.0, notes: '',
    createdAt: new Date(2026, 10, 25, 10, 15, 0).toISOString()
  }
];

describe('Vistorias de Campo Offline — KML (Vistorias/Pins/Áreas), Área Geodésica & OpenFreeMap', () => {
  it('1. Calcula área geodésica (~1,00 ha) e formata em PT-PT', () => {
    const ha = computePolygonAreaHectares(SAMPLE_SQUARE_1HA);
    assert.ok(ha > 0.9 && ha < 1.1, `Esperado ~1,0 ha, obtido ${ha}`);
    assert.ok(formatAreaPt(1.25).includes('1,25 ha'));
    assert.ok(formatAreaPt(0.05).includes('m²'));
    assert.equal(computePolygonAreaHectares([[-9.1, 39.4], [-9.2, 39.4]]), 0);
  });

  it('2. Gera KML 2.2 válido com Vistorias, Pins guardados (<Point>) e Áreas (<Polygon><LinearRing>)', () => {
    assert.equal(escapeXml('A & B <C> "D" \'E\''), 'A &amp; B &lt;C&gt; &quot;D&quot; &apos;E&apos;');

    const kml = buildFieldInspectionsKml(SAMPLE_RECORDS, 'Parcela A & B', SAMPLE_FEATURES);
    assert.ok(kml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(kml.includes('<name>Foco de Traça &gt; 5% &amp; &quot;Alerta&quot;</name>'));
    assert.ok(kml.includes('<name>Armadilha &amp; Ponto #1</name>'));
    assert.ok(kml.includes('<coordinates>-9.109500,39.400500,0</coordinates>'));
    assert.ok(kml.includes('<name>Talhão &lt;Poente&gt;</name>'));
    assert.ok(kml.includes('<Polygon>'));
    assert.ok(kml.includes('<outerBoundaryIs>'));
    assert.ok(kml.includes('<LinearRing>'));
    assert.ok(kml.includes('-9.110000,39.400000,0 -9.108840,39.400000,0'));
    assert.ok(kml.includes('</kml>'));
  });

  it('3. Resolve foco regional OpenFreeMap 100% offline (Caldas da Rainha, Leiria + fallback) e schemas Zod', () => {
    const caldas = resolveFieldMapInitialCenter({ distrito: 'Leiria', concelho: 'Caldas da Rainha' });
    assert.equal(caldas.source, 'municipality');
    assert.ok(Math.abs(caldas.latitude - 39.40) < 0.05);
    assert.ok(caldas.label.includes('Caldas da Rainha'));
    assert.deepEqual(resolveFieldMapInitialCenter({}), PORTUGAL_DEFAULT_CENTER);

    assert.equal(formatPtDecimalKml(38.01506, 5), '38,01506');
    assert.equal(formatKmlDateTimePt(new Date(2026, 10, 25, 8, 7, 0).toISOString()), '25/11/2026 08:07');
    assert.equal(FieldInspectionMetaSchema.safeParse(SAMPLE_RECORDS[0]).success, true);
    assert.equal(FieldMapFeatureSchema.safeParse(SAMPLE_FEATURES[1]).success, true);
  });

  it('4. Governança: LOC <= 200, UTF-8 sem BOM, Solar Light Mode, limpeza de memória nos 2 mapas e zero inputs nativos', () => {
    const targets = [
      { rel: 'src/features/field-inspections/field-inspection.types.ts', maxLoc: 150, forbidDark: true },
      { rel: 'src/features/field-inspections/field-inspection-geo.helper.ts', maxLoc: 120, forbidDark: true },
      { rel: 'src/features/field-inspections/field-inspection-kml.service.ts', maxLoc: 180, forbidDark: true },
      { rel: 'src/features/field-inspections/field-inspection-region.helper.ts', maxLoc: 150, forbidDark: true },
      { rel: 'src/features/field-inspections/FieldCoordinatePickerMap.tsx', maxLoc: 120, forbidDark: true },
      { rel: 'src/features/field-inspections/FieldInspectionFormModal.tsx', maxLoc: 200, forbidDark: true },
      { rel: 'src/features/field-inspections/FieldInspectionMap.tsx', maxLoc: 200, forbidDark: true },
      { rel: 'src/features/field-inspections/FieldInspectionsView.tsx', maxLoc: 200, forbidDark: true },
      { rel: 'src/lib/__tests__/field-inspections-kml.test.ts', maxLoc: 160, forbidDark: false }
    ];

    for (const t of targets) {
      const buf = fs.readFileSync(path.resolve(t.rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${t.rel} não pode ter BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= t.maxLoc, `${t.rel} excede ${t.maxLoc} LOC (${loc})`);
      if (t.forbidDark) {
        assert.ok(!text.includes('dark:'), `${t.rel} contém dark:`);
        assert.ok(!text.includes('<select'), `${t.rel} usa <select> nativo`);
        assert.ok(!text.includes('type="date"'), `${t.rel} usa <input type="date"> nativo`);
      }
    }

    const mapSrc = fs.readFileSync(path.resolve('src/features/field-inspections/FieldInspectionMap.tsx'), 'utf8');
    const pickerSrc = fs.readFileSync(path.resolve('src/features/field-inspections/FieldCoordinatePickerMap.tsx'), 'utf8');
    assert.ok(mapSrc.includes('.remove()') && mapSrc.includes('URL.revokeObjectURL'));
    assert.ok(pickerSrc.includes('mapInstance.remove()'));
  });
});
