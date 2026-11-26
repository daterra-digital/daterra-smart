// src/features/drone-buffers/drone-buffer-export.service.ts
// Exportação KML 2.2 (DJI Pilot 2 / Terra), GeoJSON EPSG:3763 e Shapefile ZIP EPSG:3763

import { escapeXml } from '../field-inspections/field-inspection-kml.service.ts';
import type { DroneBufferResult } from './drone-buffer-geometry.service.ts';
import { buildShapefileZipEpsg3763, type ShapefilePolygonRecord } from './shapefile-zip.writer.ts';

function formatIsoDate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function formatKmlCoords(ring: ReadonlyArray<readonly [number, number]>): string {
  return ring.map(([lon, lat]) => `${lon.toFixed(6)},${lat.toFixed(6)},0`).join(' ');
}

function formatPtMetric(val: number, decimals = 2): string {
  return val.toFixed(decimals).replace('.', ',');
}

/**
 * Gera KML 2.2 compatível com DJI Pilot 2, DJI Terra e Google Earth com camadas distintas:
 * Limite da Parcela, Zona Tampão Exterior e Área Útil de Voo UAV.
 */
export function buildDroneBuffersKml(result: DroneBufferResult): string {
  const parcelTitle = escapeXml(result.parcelName);
  const bufStr = `${formatPtMetric(result.bufferMeters, 1)} m`;

  const layers: string[] = [
    [
      '    <Placemark>',
      `      <name>${parcelTitle} — Limite da Parcela</name>`,
      `      <description>${escapeXml(`Área da Parcela: ${formatPtMetric(result.parcelAreaHa)} ha (${Math.round(result.parcelAreaSqm)} m²)`)}</description>`,
      '      <styleUrl>#styleParcel</styleUrl>',
      '      <Polygon><outerBoundaryIs><LinearRing><coordinates>',
      `        ${formatKmlCoords(result.parcelWgs84)}`,
      '      </coordinates></LinearRing></outerBoundaryIs></Polygon>',
      '    </Placemark>'
    ].join('\n'),
    [
      '    <Placemark>',
      `      <name>${parcelTitle} — Zona Tampão (+${bufStr})</name>`,
      `      <description>${escapeXml(`Faixa de segurança exterior de ${bufStr}. Área total envolvente: ${formatPtMetric(result.outerBufferAreaHa)} ha.`)}</description>`,
      '      <styleUrl>#styleOuterBuffer</styleUrl>',
      '      <Polygon><outerBoundaryIs><LinearRing><coordinates>',
      `        ${formatKmlCoords(result.outerBufferWgs84)}`,
      '      </coordinates></LinearRing></outerBoundaryIs></Polygon>',
      '    </Placemark>'
    ].join('\n')
  ];

  if (result.uavUsefulWgs84 && !result.uavCollapsed) {
    layers.push([
      '    <Placemark>',
      `      <name>${parcelTitle} — Área Útil de Voo UAV (-${bufStr})</name>`,
      `      <description>${escapeXml(`Polígono interior útil de voo com recuo de ${bufStr}. Área útil: ${formatPtMetric(result.uavUsefulAreaHa)} ha (${Math.round(result.uavUsefulAreaSqm)} m²).`)}</description>`,
      '      <styleUrl>#styleUavUseful</styleUrl>',
      '      <Polygon><outerBoundaryIs><LinearRing><coordinates>',
      `        ${formatKmlCoords(result.uavUsefulWgs84)}`,
      '      </coordinates></LinearRing></outerBoundaryIs></Polygon>',
      '    </Placemark>'
    ].join('\n'));
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    `    <name>${escapeXml(`DATERRA Smart — Zonas Tampão & UAV (${result.parcelName})`)}</name>`,
    '    <Style id="styleParcel"><LineStyle><color>ff374011</color><width>2.5</width></LineStyle><PolyStyle><color>22374011</color></PolyStyle></Style>',
    '    <Style id="styleOuterBuffer"><LineStyle><color>ff2626dc</color><width>2</width></LineStyle><PolyStyle><color>330b9ef5</color></PolyStyle></Style>',
    '    <Style id="styleUavUseful"><LineStyle><color>ff4ca63c</color><width>3</width></LineStyle><PolyStyle><color>444ca63c</color></PolyStyle></Style>',
    ...layers,
    '  </Document>',
    '</kml>'
  ].join('\n');
}

/**
 * Gera GeoJSON projetado em PT-TM06 / ETRS89 (EPSG:3763) com coordenadas métricas reais.
 */
export function buildDroneBuffersGeoJsonEpsg3763(result: DroneBufferResult): string {
  const roundRing = (ring: ReadonlyArray<readonly [number, number]>) =>
    ring.map(([x, y]) => [Number(x.toFixed(3)), Number(y.toFixed(3))]);

  const features: Array<Record<string, unknown>> = [
    {
      type: 'Feature',
      properties: {
        nome: result.parcelName,
        tipo: 'parcela_original',
        buffer_m: result.bufferMeters,
        area_ha: Number(result.parcelAreaHa.toFixed(4))
      },
      geometry: { type: 'Polygon', coordinates: [roundRing(result.parcelEpsg3763)] }
    },
    {
      type: 'Feature',
      properties: {
        nome: `${result.parcelName} (Tampão +${result.bufferMeters}m)`,
        tipo: 'zona_tampao_exterior',
        buffer_m: result.bufferMeters,
        area_ha: Number(result.outerBufferAreaHa.toFixed(4))
      },
      geometry: { type: 'Polygon', coordinates: [roundRing(result.outerBufferEpsg3763)] }
    }
  ];

  if (result.uavUsefulEpsg3763 && !result.uavCollapsed) {
    features.push({
      type: 'Feature',
      properties: {
        nome: `${result.parcelName} (Voo UAV -${result.bufferMeters}m)`,
        tipo: 'area_util_uav',
        buffer_m: -result.bufferMeters,
        area_ha: Number(result.uavUsefulAreaHa.toFixed(4))
      },
      geometry: { type: 'Polygon', coordinates: [roundRing(result.uavUsefulEpsg3763)] }
    });
  }

  return JSON.stringify({
    type: 'FeatureCollection',
    name: `DATERRA_ZonasTampao_${result.parcelName}`,
    crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:EPSG::3763' } },
    features
  }, null, 2);
}

/**
 * Gera Shapefile ZIP binário (.shp + .shx + .dbf + .prj) em PT-TM06 / ETRS89 (EPSG:3763).
 */
export function buildDroneBuffersShapefileZip(result: DroneBufferResult): Uint8Array {
  const records: ShapefilePolygonRecord[] = [
    { ring: result.parcelEpsg3763, nome: result.parcelName, tipo: 'PARCELA', bufferM: result.bufferMeters, areaHa: result.parcelAreaHa },
    { ring: result.outerBufferEpsg3763, nome: `${result.parcelName} TAMPAO`, tipo: 'ZONA_TAMPAO', bufferM: result.bufferMeters, areaHa: result.outerBufferAreaHa }
  ];
  if (result.uavUsefulEpsg3763 && !result.uavCollapsed) {
    records.push({ ring: result.uavUsefulEpsg3763, nome: `${result.parcelName} UAV`, tipo: 'AREA_UTIL_UAV', bufferM: -result.bufferMeters, areaHa: result.uavUsefulAreaHa });
  }
  return buildShapefileZipEpsg3763(records, 'daterra_zonas_tampao_3763');
}

function triggerDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadDroneBuffersKml(result: DroneBufferResult): void {
  const xml = buildDroneBuffersKml(result);
  triggerDownloadBlob(
    new Blob([xml], { type: 'application/vnd.google-earth.kml+xml;charset=utf-8' }),
    `daterra-zona-tampao-${formatIsoDate()}.kml`
  );
}

export function downloadDroneBuffersGeoJson(result: DroneBufferResult): void {
  const json = buildDroneBuffersGeoJsonEpsg3763(result);
  triggerDownloadBlob(
    new Blob([json], { type: 'application/geo+json;charset=utf-8' }),
    `daterra-epsg3763-${formatIsoDate()}.geojson`
  );
}

export function downloadDroneBuffersShpZip(result: DroneBufferResult): void {
  const zipBytes = buildDroneBuffersShapefileZip(result);
  const buffer = new ArrayBuffer(zipBytes.byteLength);
  new Uint8Array(buffer).set(zipBytes);
  triggerDownloadBlob(
    new Blob([buffer], { type: 'application/zip' }),
    `daterra-shp-epsg3763-${formatIsoDate()}.zip`
  );
}
