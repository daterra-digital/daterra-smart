// src/features/drone-buffers/drone-buffer-geometry.service.ts
// Cálculo métrico em EPSG:3763 de zona tampão exterior (+m) e área útil de voo UAV (-m)

import { epsg3763ToWgs84, wgs84ToEpsg3763, type LonLat, type ProjectedXY } from './pt-tm06-projection.helper.ts';

export interface DroneBufferResult {
  parcelName: string;
  bufferMeters: number;
  parcelWgs84: Array<[number, number]>;
  parcelEpsg3763: Array<[number, number]>;
  parcelAreaSqm: number;
  parcelAreaHa: number;
  outerBufferWgs84: Array<[number, number]>;
  outerBufferEpsg3763: Array<[number, number]>;
  outerBufferAreaSqm: number;
  outerBufferAreaHa: number;
  uavUsefulWgs84: Array<[number, number]> | null;
  uavUsefulEpsg3763: Array<[number, number]> | null;
  uavUsefulAreaSqm: number;
  uavUsefulAreaHa: number;
  uavCollapsed: boolean;
}

export function computeSignedAreaPlanar(ring: ReadonlyArray<ProjectedXY>): number {
  const n = ring.length;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % n];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

function cleanOpenRingXY(ring: ReadonlyArray<ProjectedXY>): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (const [x, y] of ring) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const prev = pts[pts.length - 1];
    if (prev && Math.hypot(x - prev[0], y - prev[1]) < 0.01) continue;
    pts.push([x, y]);
  }
  if (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01) pts.pop();
  return pts;
}

function segmentsIntersect(a: ProjectedXY, b: ProjectedXY, c: ProjectedXY, d: ProjectedXY): boolean {
  const ccw = (p1: ProjectedXY, p2: ProjectedXY, p3: ProjectedXY) =>
    (p3[1] - p1[1]) * (p2[0] - p1[0]) > (p2[1] - p1[1]) * (p3[0] - p1[0]);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function hasSelfIntersection(ring: ReadonlyArray<ProjectedXY>): boolean {
  const n = ring.length;
  for (let i = 0; i < n; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsIntersect(a, b, ring[j], ring[(j + 1) % n])) return true;
    }
  }
  return false;
}

/** Desloca polígono CCW por distância em metros (+ exterior, - interior). */
function offsetCcwPolygon(ccwRing: ReadonlyArray<[number, number]>, distance: number): Array<[number, number]> {
  const n = ccwRing.length;
  if (n < 3 || Math.abs(distance) < 1e-6) return ccwRing.map(([x, y]) => [x, y]);

  const normals: Array<[number, number]> = [];
  for (let i = 0; i < n; i += 1) {
    const [x1, y1] = ccwRing[i];
    const [x2, y2] = ccwRing[(i + 1) % n];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    normals.push([dy / len, -dx / len]);
  }

  const maxMiter = Math.abs(distance) * 3.0;
  const result: Array<[number, number]> = [];
  for (let i = 0; i < n; i += 1) {
    const [n1x, n1y] = normals[(i - 1 + n) % n];
    const [n2x, n2y] = normals[i];
    const denom = 1 + n1x * n2x + n1y * n2y;
    let ox = n2x * distance;
    let oy = n2y * distance;
    if (denom > 1e-4) {
      const scale = distance / denom;
      ox = (n1x + n2x) * scale;
      oy = (n1y + n2y) * scale;
      const mag = Math.hypot(ox, oy);
      if (mag > maxMiter) { const clamp = maxMiter / mag; ox *= clamp; oy *= clamp; }
    }
    result.push([ccwRing[i][0] + ox, ccwRing[i][1] + oy]);
  }
  return result;
}

function closeRing(ring: ReadonlyArray<[number, number]>): Array<[number, number]> {
  if (ring.length === 0) return [];
  const first = ring[0];
  const last = ring[ring.length - 1];
  const copy = ring.map(([x, y]): [number, number] => [x, y]);
  return first[0] === last[0] && first[1] === last[1] ? copy : [...copy, [first[0], first[1]]];
}

export function computeDroneBuffers(
  lonLatRing: ReadonlyArray<LonLat>,
  bufferMeters: number,
  parcelName = 'Parcela Agrícola'
): DroneBufferResult | null {
  const safeBuffer = Math.max(0, Math.min(500, Number.isFinite(bufferMeters) ? bufferMeters : 0));
  let ccw = cleanOpenRingXY(lonLatRing.map(([lon, lat]) => wgs84ToEpsg3763(lon, lat)));
  if (ccw.length < 3) return null;

  let origSignedArea = computeSignedAreaPlanar(ccw);
  if (Math.abs(origSignedArea) < 1) return null;
  if (origSignedArea < 0) { ccw = [...ccw].reverse(); origSignedArea = -origSignedArea; }

  const outerOpen = offsetCcwPolygon(ccw, safeBuffer);
  const outerAreaSqm = Math.abs(computeSignedAreaPlanar(outerOpen));
  const insetOpen = safeBuffer > 0 ? offsetCcwPolygon(ccw, -safeBuffer) : ccw;
  const insetSignedArea = computeSignedAreaPlanar(insetOpen);
  const insetValid = insetSignedArea > 1 && insetSignedArea <= origSignedArea + 0.5 && !hasSelfIntersection(insetOpen);

  const parcelEpsg3763 = closeRing(ccw);
  const outerBufferEpsg3763 = closeRing(outerOpen);
  const uavUsefulEpsg3763 = insetValid ? closeRing(insetOpen) : null;

  return {
    parcelName,
    bufferMeters: safeBuffer,
    parcelWgs84: parcelEpsg3763.map(([x, y]) => epsg3763ToWgs84(x, y)),
    parcelEpsg3763,
    parcelAreaSqm: origSignedArea,
    parcelAreaHa: origSignedArea / 10000,
    outerBufferWgs84: outerBufferEpsg3763.map(([x, y]) => epsg3763ToWgs84(x, y)),
    outerBufferEpsg3763,
    outerBufferAreaSqm: outerAreaSqm,
    outerBufferAreaHa: outerAreaSqm / 10000,
    uavUsefulWgs84: uavUsefulEpsg3763 ? uavUsefulEpsg3763.map(([x, y]) => epsg3763ToWgs84(x, y)) : null,
    uavUsefulEpsg3763,
    uavUsefulAreaSqm: insetValid ? insetSignedArea : 0,
    uavUsefulAreaHa: insetValid ? insetSignedArea / 10000 : 0,
    uavCollapsed: !insetValid
  };
}

export function parseGeoJsonPolygon(text: string): { name: string; coordinates: Array<[number, number]> } | null {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const extractGeom = (node: Record<string, unknown>): { name: string; ring: unknown } | null => {
      if (node.type === 'FeatureCollection' && Array.isArray(node.features)) {
        for (const f of node.features) {
          if (f && typeof f === 'object') { const hit = extractGeom(f as Record<string, unknown>); if (hit) return hit; }
        }
      }
      if (node.type === 'Feature' && node.geometry && typeof node.geometry === 'object') {
        const props = (node.properties && typeof node.properties === 'object' ? node.properties : {}) as Record<string, unknown>;
        const hit = extractGeom(node.geometry as Record<string, unknown>);
        if (hit) return { name: String(props.name || props.nome || hit.name), ring: hit.ring };
      }
      if (node.type === 'Polygon' && Array.isArray(node.coordinates) && Array.isArray(node.coordinates[0])) {
        return { name: 'Parcela GeoJSON', ring: node.coordinates[0] };
      }
      if (node.type === 'MultiPolygon' && Array.isArray(node.coordinates) && Array.isArray(node.coordinates[0]?.[0])) {
        return { name: 'Parcela GeoJSON', ring: node.coordinates[0][0] };
      }
      return null;
    };
    const found = extractGeom(parsed);
    if (!found || !Array.isArray(found.ring)) return null;
    const coords = found.ring
      .filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1]))
      .map(([a, b]): [number, number] => (Math.abs(a) > 180 || Math.abs(b) > 90 ? epsg3763ToWgs84(a, b) : [a, b]));
    return coords.length >= 3 ? { name: found.name, coordinates: coords } : null;
  } catch {
    return null;
  }
}
