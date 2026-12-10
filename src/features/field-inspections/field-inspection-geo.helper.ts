// src/features/field-inspections/field-inspection-geo.helper.ts
// Cálculo geodésico de área (m² / ha) e loader partilhado de maplibre-gl + worker ?url

const EARTH_RADIUS_M = 6378137;
const DEG_TO_RAD = Math.PI / 180;

export const OPENFREEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const FALLBACK_OFFLINE_STYLE = { version: 8 as const, sources: {}, layers: [] };

/**
 * Calcula a área geodésica aproximada (m²) de um polígono definido por pontos [lon, lat].
 * Usa fórmula de excesso esférico (Chamberlain & Duquette), precisa para parcelas agrícolas.
 */
export function computePolygonAreaSqm(lonLatCoords: ReadonlyArray<readonly [number, number]>): number {
  if (lonLatCoords.length < 3) return 0;
  const pts = lonLatCoords;
  const n = pts.length;
  let total = 0;

  for (let i = 0; i < n; i += 1) {
    const [lon1, lat1] = pts[i];
    const [lon2, lat2] = pts[(i + 1) % n];
    total += (lon2 - lon1) * DEG_TO_RAD * (2 + Math.sin(lat1 * DEG_TO_RAD) + Math.sin(lat2 * DEG_TO_RAD));
  }

  return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

export function computePolygonAreaHectares(lonLatCoords: ReadonlyArray<readonly [number, number]>): number {
  return computePolygonAreaSqm(lonLatCoords) / 10000;
}

export function formatAreaPt(areaHectares: number): string {
  if (!Number.isFinite(areaHectares) || areaHectares <= 0) return '0,00 ha';
  const sqm = areaHectares * 10000;
  if (areaHectares < 0.1) return `${Math.round(sqm).toLocaleString('pt-PT')} m²`;
  return `${areaHectares.toFixed(2).replace('.', ',')} ha (${Math.round(sqm).toLocaleString('pt-PT')} m²)`;
}

/**
 * Carrega maplibre-gl, CSS e worker ESM em lazy-load (compatível com Vite base e precache Workbox).
 */
export async function loadMapLibreWithWorker() {
  const [workerMod, mod] = await Promise.all([
    import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
    import('maplibre-gl'),
    import('maplibre-gl/dist/maplibre-gl.css')
  ]);
  const modWithDefault = mod as typeof mod & { default?: typeof mod };
  const maplibregl = modWithDefault.default ?? mod;
  if (typeof maplibregl.setWorkerUrl === 'function' && typeof workerMod?.default === 'string') {
    maplibregl.setWorkerUrl(workerMod.default);
  }
  return maplibregl;
}
