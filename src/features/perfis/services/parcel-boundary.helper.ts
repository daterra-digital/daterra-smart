// src/features/perfis/services/parcel-boundary.helper.ts
// Helpers puros de delimitação geográfica da parcela (GeoJSON / KML + cálculo métrico em EPSG:3763) (<= 115 LOC)

import { wgs84ToEpsg3763 } from '../../drone-buffers/pt-tm06-projection.helper.ts';
import { computeSignedAreaPlanar, parseGeoJsonPolygon } from '../../drone-buffers/drone-buffer-geometry.service.ts';
import { parseKmlOverlayShapes } from '../../field-inspections/field-inspection-kml.service.ts';
import type { KmlOverlayShape } from '../../field-inspections/field-inspection.types.ts';

/** Calcula a área métrica exata em hectares (ha) via projeção oficial ETRS89 / PT-TM06 (EPSG:3763). */
export function computeParcelAreaHaEpsg3763(lonLatRing: ReadonlyArray<readonly [number, number]>): number {
  if (lonLatRing.length < 3) return 0;
  const projected = lonLatRing.map(([lon, lat]) => wgs84ToEpsg3763(lon, lat));
  const sqm = Math.abs(computeSignedAreaPlanar(projected));
  return Math.round((sqm / 10_000) * 1000) / 1000;
}

/** Serializa um anel de coordenadas `[lon, lat]` para GeoJSON Polygon fechado (WGS84). */
export function serializeLonLatRingToGeoJson(
  lonLatRing: ReadonlyArray<readonly [number, number]>,
  name?: string
): string {
  if (lonLatRing.length < 3) return '';
  const ring = lonLatRing.map(([lon, lat]) => [Number(lon.toFixed(7)), Number(lat.toFixed(7))]);
  const [firstLon, firstLat] = ring[0];
  const [lastLon, lastLat] = ring[ring.length - 1];
  if (firstLon !== lastLon || firstLat !== lastLat) ring.push([firstLon, firstLat]);
  return JSON.stringify({
    type: 'Feature',
    properties: name ? { name } : {},
    geometry: { type: 'Polygon', coordinates: [ring] }
  });
}

/** Extrai o anel `[lon, lat]` de uma string `boundaryGeoJson` guardada no Perfil Cultura. */
export function parseParcelBoundaryRing(boundaryGeoJson?: string | null): Array<[number, number]> {
  if (!boundaryGeoJson?.trim()) return [];
  const parsed = parseGeoJsonPolygon(boundaryGeoJson);
  if (!parsed || parsed.coordinates.length < 3) return [];
  const coords = [...parsed.coordinates];
  if (coords.length > 3) {
    const first = coords[0];
    const last = coords[coords.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) coords.pop();
  }
  return coords;
}

/** Calcula o centroide geográfico `{ latitude, longitude }` de um anel `[lon, lat]`. */
export function computeRingCentroidLatLon(
  lonLatRing: ReadonlyArray<readonly [number, number]>
): { latitude: number; longitude: number } | null {
  if (lonLatRing.length === 0) return null;
  let sumLon = 0;
  let sumLat = 0;
  for (const [lon, lat] of lonLatRing) {
    sumLon += lon;
    sumLat += lat;
  }
  return {
    latitude: Number((sumLat / lonLatRing.length).toFixed(6)),
    longitude: Number((sumLon / lonLatRing.length).toFixed(6))
  };
}

/** Importa KML ou GeoJSON devolvendo coordenadas `[lon, lat]`, área EPSG:3763 (ha) e GeoJSON normalizado. */
export function parseKmlOrGeoJsonBoundary(
  content: string,
  fileName: string
): { name: string; coordinates: Array<[number, number]>; areaHa: number; geoJson: string } | null {
  const cleanName = fileName.replace(/\.(kml|geojson|json)$/i, '').trim() || 'Parcela';
  if (fileName.toLowerCase().endsWith('.kml')) {
    const poly = parseKmlOverlayShapes(content).find((s) => s.kind === 'polygon' && s.latLngs.length >= 3);
    if (!poly) return null;
    // KmlOverlayShape.latLngs usa [lat, lon] -> converter para [lon, lat]
    const coords: Array<[number, number]> = poly.latLngs.map(([lat, lon]) => [lon, lat]);
    return {
      name: poly.name || cleanName,
      coordinates: coords,
      areaHa: computeParcelAreaHaEpsg3763(coords),
      geoJson: serializeLonLatRingToGeoJson(coords, poly.name || cleanName)
    };
  }
  const parsed = parseGeoJsonPolygon(content);
  if (!parsed || parsed.coordinates.length < 3) return null;
  return {
    name: parsed.name || cleanName,
    coordinates: parsed.coordinates,
    areaHa: computeParcelAreaHaEpsg3763(parsed.coordinates),
    geoJson: serializeLonLatRingToGeoJson(parsed.coordinates, parsed.name || cleanName)
  };
}

/** Converte `boundaryGeoJson` do Perfil Cultura para camada overlay compatível com `FieldInspectionMap`. */
export function boundaryGeoJsonToKmlOverlay(
  boundaryGeoJson?: string | null,
  parcelName = 'Limite da Parcela'
): KmlOverlayShape | null {
  const ring = parseParcelBoundaryRing(boundaryGeoJson);
  if (ring.length < 3) return null;
  return {
    name: parcelName,
    kind: 'polygon',
    latLngs: ring.map(([lon, lat]) => [lat, lon])
  };
}
