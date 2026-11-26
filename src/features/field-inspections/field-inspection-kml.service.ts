// src/features/field-inspections/field-inspection-kml.service.ts
// Gerador KML 2.2 puro (vistorias + pins + áreas poligonais) + parser de overlay KML

import {
  FIELD_INSPECTION_CATEGORY_META,
  type FieldInspectionRecord,
  type FieldMapFeatureRecord,
  type KmlOverlayShape
} from './field-inspection.types.ts';
import { formatAreaPt } from './field-inspection-geo.helper.ts';

const REVOKE_DELAY_MS = 1000;
const pad2 = (n: number) => String(n).padStart(2, '0');

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export function formatKmlDateTimePt(iso: string): string {
  const d = new Date(iso);
  const safe = Number.isFinite(d.getTime()) ? d : new Date(0);
  return `${pad2(safe.getDate())}/${pad2(safe.getMonth() + 1)}/${safe.getFullYear()} ${pad2(safe.getHours())}:${pad2(safe.getMinutes())}`;
}

export function formatPtDecimalKml(val: number | null | undefined, decimals = 1): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'N/D';
  return val.toFixed(decimals).replace('.', ',');
}

function buildFeaturePlacemark(feat: FieldMapFeatureRecord): string | null {
  if (feat.type === 'pin' && feat.latitude != null && feat.longitude != null) {
    const desc = [
      `Tipo: Pin de Localização`,
      `Parcela: ${feat.cropName}`,
      `Data/Hora: ${formatKmlDateTimePt(feat.createdAt)}`,
      `Coordenadas: ${formatPtDecimalKml(feat.latitude, 5)} N, ${formatPtDecimalKml(feat.longitude, 5)} E`,
      feat.notes ? `Notas: ${feat.notes}` : null
    ].filter(Boolean).join('\n');
    return [
      '    <Placemark>',
      `      <name>${escapeXml(feat.name)}</name>`,
      `      <description>${escapeXml(desc)}</description>`,
      '      <Point>',
      `        <coordinates>${feat.longitude.toFixed(6)},${feat.latitude.toFixed(6)},0</coordinates>`,
      '      </Point>',
      '    </Placemark>'
    ].join('\n');
  }

  if (feat.type === 'area' && feat.coordinates && feat.coordinates.length >= 3) {
    const first = feat.coordinates[0];
    const last = feat.coordinates[feat.coordinates.length - 1];
    const closed = first[0] === last[0] && first[1] === last[1] ? feat.coordinates : [...feat.coordinates, first];
    const coordsStr = closed.map(([lon, lat]) => `${lon.toFixed(6)},${lat.toFixed(6)},0`).join(' ');
    const desc = [
      `Tipo: Área Delimitada`,
      `Parcela: ${feat.cropName}`,
      feat.areaHectares != null ? `Área: ${formatAreaPt(feat.areaHectares)}` : null,
      `Data/Hora: ${formatKmlDateTimePt(feat.createdAt)}`,
      feat.notes ? `Notas: ${feat.notes}` : null
    ].filter(Boolean).join('\n');
    return [
      '    <Placemark>',
      `      <name>${escapeXml(feat.name)}</name>`,
      `      <description>${escapeXml(desc)}</description>`,
      '      <Polygon>',
      '        <outerBoundaryIs>',
      '          <LinearRing>',
      `            <coordinates>${coordsStr}</coordinates>`,
      '          </LinearRing>',
      '        </outerBoundaryIs>',
      '      </Polygon>',
      '    </Placemark>'
    ].join('\n');
  }

  return null;
}

/**
 * Gera documento KML 2.2 válido (UTF-8) com vistorias, pins guardados e áreas poligonais.
 */
export function buildFieldInspectionsKml(
  records: readonly FieldInspectionRecord[],
  documentName = 'DATERRA Smart — Vistorias de Campo',
  mapFeatures: readonly FieldMapFeatureRecord[] = []
): string {
  const inspectionPlacemarks = records.map((rec) => {
    const catLabel = FIELD_INSPECTION_CATEGORY_META[rec.category]?.label ?? rec.category;
    const accText = rec.accuracyMeters !== null ? `±${formatPtDecimalKml(rec.accuracyMeters, 1)} m` : 'N/D';
    const desc = [
      `Parcela: ${rec.cropName}`,
      `Categoria: ${catLabel}`,
      `Data/Hora: ${formatKmlDateTimePt(rec.capturedAt)}`,
      `Precisão GNSS: ${accText}`,
      `Coordenadas: ${formatPtDecimalKml(rec.latitude, 5)} N, ${formatPtDecimalKml(rec.longitude, 5)} E`,
      rec.notes ? `Notas: ${rec.notes}` : null
    ].filter(Boolean).join('\n');

    return [
      '    <Placemark>',
      `      <name>${escapeXml(rec.title)}</name>`,
      `      <description>${escapeXml(desc)}</description>`,
      '      <Point>',
      `        <coordinates>${rec.longitude.toFixed(6)},${rec.latitude.toFixed(6)},0</coordinates>`,
      '      </Point>',
      '    </Placemark>'
    ].join('\n');
  });

  const featurePlacemarks = mapFeatures.map(buildFeaturePlacemark).filter((x): x is string => x !== null);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    `    <name>${escapeXml(documentName)}</name>`,
    ...inspectionPlacemarks,
    ...featurePlacemarks,
    '  </Document>',
    '</kml>'
  ].join('\n');
}

export function downloadFieldInspectionsKml(
  records: readonly FieldInspectionRecord[],
  documentName?: string,
  mapFeatures: readonly FieldMapFeatureRecord[] = [],
  refDate = new Date()
): string {
  const kml = buildFieldInspectionsKml(records, documentName, mapFeatures);
  const isoDate = `${refDate.getFullYear()}-${pad2(refDate.getMonth() + 1)}-${pad2(refDate.getDate())}`;
  const filename = `daterra-vistorias-${isoDate}.kml`;
  const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  return filename;
}

function parseCoordinatesBlock(raw: string): Array<[number, number]> {
  return raw.trim().split(/\s+/).map((tuple) => {
    const [lonStr, latStr] = tuple.split(',');
    const lon = Number(lonStr), lat = Number(latStr);
    return Number.isFinite(lat) && Number.isFinite(lon) ? ([lat, lon] as [number, number]) : null;
  }).filter((pt): pt is [number, number] => pt !== null);
}

export function parseKmlOverlayShapes(kmlText: string): KmlOverlayShape[] {
  if (typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(kmlText, 'application/xml');
  const shapes: KmlOverlayShape[] = [];
  for (const pm of Array.from(doc.getElementsByTagName('Placemark'))) {
    const name = pm.getElementsByTagName('name')[0]?.textContent?.trim() || 'Limite KML';
    for (const poly of Array.from(pm.getElementsByTagName('Polygon'))) {
      const latLngs = parseCoordinatesBlock(poly.getElementsByTagName('coordinates')[0]?.textContent ?? '');
      if (latLngs.length >= 3) shapes.push({ name, kind: 'polygon', latLngs });
    }
    for (const line of Array.from(pm.getElementsByTagName('LineString'))) {
      const latLngs = parseCoordinatesBlock(line.getElementsByTagName('coordinates')[0]?.textContent ?? '');
      if (latLngs.length >= 2) shapes.push({ name, kind: 'polyline', latLngs });
    }
  }
  return shapes;
}
