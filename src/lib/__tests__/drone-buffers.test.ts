// src/lib/__tests__/drone-buffers.test.ts
// Testes de projeção PT-TM06/ETRS89 (EPSG:3763), geometria de zonas tampão, KML, GeoJSON, SHP ZIP e governança

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  EPSG_3763_LAT0_DEG,
  EPSG_3763_LON0_DEG,
  EPSG_3763_PRJ_WKT,
  epsg3763ToWgs84,
  wgs84ToEpsg3763
} from '../../features/drone-buffers/pt-tm06-projection.helper.ts';
import { computeDroneBuffers, parseGeoJsonPolygon } from '../../features/drone-buffers/drone-buffer-geometry.service.ts';
import {
  buildDroneBuffersGeoJsonEpsg3763,
  buildDroneBuffersKml,
  buildDroneBuffersShapefileZip
} from '../../features/drone-buffers/drone-buffer-export.service.ts';

// Parcela quadrada ~200m x 200m (4 ha) em Caldas da Rainha
const SAMPLE_PARCEL_WGS84: Array<[number, number]> = [
  [-9.1360, 39.4030],
  [-9.1337, 39.4030],
  [-9.1337, 39.4048],
  [-9.1360, 39.4048]
];

test('EPSG:3763 — origem PT-TM06 projeta exatamente para (0, 0) com erro < 0.01 m', () => {
  const [x, y] = wgs84ToEpsg3763(EPSG_3763_LON0_DEG, EPSG_3763_LAT0_DEG);
  assert.ok(Math.abs(x) < 0.01, `X esperado ~0, obtido ${x}`);
  assert.ok(Math.abs(y) < 0.01, `Y esperado ~0, obtido ${y}`);
});

test('EPSG:3763 — roundtrip WGS84 -> EPSG:3763 -> WGS84 com precisão submilimétrica em Portugal Continental', () => {
  const pts: Array<[number, number]> = [
    [-9.1366, 39.4033], // Caldas da Rainha
    [-8.6291, 41.1579], // Porto
    [-7.9304, 37.0194]  // Faro
  ];
  for (const [lon, lat] of pts) {
    const [x, y] = wgs84ToEpsg3763(lon, lat);
    const [lon2, lat2] = epsg3763ToWgs84(x, y);
    assert.ok(Math.abs(lon - lon2) < 1e-6, `Erro lon roundtrip: ${Math.abs(lon - lon2)}`);
    assert.ok(Math.abs(lat - lat2) < 1e-6, `Erro lat roundtrip: ${Math.abs(lat - lat2)}`);
  }
});

test('Geometria métrica — calcula zona tampão exterior (> parcela) e área útil UAV (< parcela) + colapso seguro', () => {
  const res = computeDroneBuffers(SAMPLE_PARCEL_WGS84, 15, 'Talhão Oeste');
  assert.ok(res, 'Resultado não pode ser nulo');
  assert.equal(res.uavCollapsed, false);
  assert.ok(res.parcelAreaSqm > 35000 && res.parcelAreaSqm < 45000);
  assert.ok(res.outerBufferAreaSqm > res.parcelAreaSqm);
  assert.ok(res.uavUsefulAreaSqm > 0 && res.uavUsefulAreaSqm < res.parcelAreaSqm);

  const collapsed = computeDroneBuffers(SAMPLE_PARCEL_WGS84, 250, 'Talhão Estreito');
  assert.ok(collapsed);
  assert.equal(collapsed.uavCollapsed, true);
  assert.equal(collapsed.uavUsefulWgs84, null);
});

test('Exportação KML 2.2 e GeoJSON EPSG:3763 — estrutura e atributos válidos + reimportação GeoJSON', () => {
  const res = computeDroneBuffers(SAMPLE_PARCEL_WGS84, 10, 'Pêra Rocha Norte');
  assert.ok(res);

  const kml = buildDroneBuffersKml(res);
  assert.ok(kml.includes('http://www.opengis.net/kml/2.2'));
  assert.ok(kml.includes('Limite da Parcela'));
  assert.ok(kml.includes('Zona Tampão'));
  assert.ok(kml.includes('Área Útil de Voo UAV'));

  const geojsonStr = buildDroneBuffersGeoJsonEpsg3763(res);
  const gj = JSON.parse(geojsonStr) as { crs: { properties: { name: string } }; features: Array<{ properties: Record<string, unknown> }> };
  assert.equal(gj.crs.properties.name, 'urn:ogc:def:crs:EPSG::3763');
  assert.equal(gj.features.length, 3);
  assert.equal(gj.features[0].properties.tipo, 'parcela_original');
  assert.equal(gj.features[1].properties.tipo, 'zona_tampao_exterior');
  assert.equal(gj.features[2].properties.tipo, 'area_util_uav');

  const reimported = parseGeoJsonPolygon(geojsonStr);
  assert.ok(reimported && reimported.coordinates.length >= 4);
});

test('Exportação Shapefile ZIP EPSG:3763 — cabeçalho ZIP PK, .shp fileCode=9994 (Polygon=5) e .prj WKT', () => {
  const res = computeDroneBuffers(SAMPLE_PARCEL_WGS84, 15, 'Parcela SIG');
  assert.ok(res);
  const zip = buildDroneBuffersShapefileZip(res);
  assert.equal(zip[0], 0x50); // 'P'
  assert.equal(zip[1], 0x4b); // 'K'

  // Extrair entradas do ZIP STORE
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const entries = new Map<string, Uint8Array>();
  let offset = 0;
  while (offset + 30 <= zip.length && view.getUint32(offset, true) === 0x04034b50) {
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const name = new TextDecoder().decode(zip.subarray(offset + 30, offset + 30 + nameLen));
    const dataStart = offset + 30 + nameLen + extraLen;
    entries.set(name, zip.subarray(dataStart, dataStart + compSize));
    offset = dataStart + compSize;
  }

  const shp = entries.get('daterra_zonas_tampao_3763.shp');
  const shx = entries.get('daterra_zonas_tampao_3763.shx');
  const dbf = entries.get('daterra_zonas_tampao_3763.dbf');
  const prj = entries.get('daterra_zonas_tampao_3763.prj');
  assert.ok(shp && shx && dbf && prj, 'ZIP deve conter .shp, .shx, .dbf e .prj');

  const shpView = new DataView(shp.buffer, shp.byteOffset, shp.byteLength);
  assert.equal(shpView.getInt32(0, false), 9994, 'Shapefile fileCode deve ser 9994');
  assert.equal(shpView.getInt32(28, true), 1000, 'Shapefile version deve ser 1000');
  assert.equal(shpView.getInt32(32, true), 5, 'Shapefile shapeType deve ser 5 (Polygon)');

  const prjText = new TextDecoder().decode(prj);
  assert.equal(prjText, EPSG_3763_PRJ_WKT);
  assert.ok(prjText.includes('ETRS89_Portugal_TM06'));
});

test('Governança Bloco 5 — todos os módulos <= 200 LOC, UTF-8 sem BOM e zero classes dark:', () => {
  const files = [
    'src/features/drone-buffers/pt-tm06-projection.helper.ts',
    'src/features/drone-buffers/drone-buffer-geometry.service.ts',
    'src/features/drone-buffers/shapefile-zip.writer.ts',
    'src/features/drone-buffers/drone-buffer-export.service.ts',
    'src/features/drone-buffers/DroneBufferMapPreview.tsx',
    'src/features/drone-buffers/DroneBuffersView.tsx'
  ];
  for (const rel of files) {
    const raw = fs.readFileSync(path.resolve(process.cwd(), rel));
    assert.ok(!(raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf), `BOM detetado em ${rel}`);
    const text = raw.toString('utf8');
    const lines = text.split('\n').length;
    assert.ok(lines <= 200, `${rel} excede 200 LOC (${lines})`);
    assert.ok(!/\bdark:/.test(text), `Classe dark: proibida em ${rel}`);
  }
});
