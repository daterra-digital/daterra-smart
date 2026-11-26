// src/features/drone-buffers/pt-tm06-projection.helper.ts
// Projeção bidirecional pura PT-TM06 / ETRS89 (EPSG:3763, elipsoide GRS80) sem dependências externas

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

// Parâmetros GRS80 + PT-TM06 / ETRS89 (EPSG:3763)
const GRS80_A = 6378137.0;
const GRS80_INV_F = 298.257222101;
const GRS80_F = 1 / GRS80_INV_F;
const E2 = 2 * GRS80_F - GRS80_F * GRS80_F;
const E4 = E2 * E2;
const E6 = E4 * E2;
const EP2 = E2 / (1 - E2);
const E1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));

export const EPSG_3763_LON0_DEG = -8.13310861111111;
export const EPSG_3763_LAT0_DEG = 39.66825833333333;
const LON0_RAD = EPSG_3763_LON0_DEG * DEG_TO_RAD;
const LAT0_RAD = EPSG_3763_LAT0_DEG * DEG_TO_RAD;
const K0 = 1.0;
const FALSE_EASTING = 0.0;
const FALSE_NORTHING = 0.0;

const C_M0 = 1 - E2 / 4 - (3 * E4) / 64 - (5 * E6) / 256;
const C_M2 = (3 * E2) / 8 + (3 * E4) / 32 + (45 * E6) / 1024;
const C_M4 = (15 * E4) / 256 + (45 * E6) / 1024;
const C_M6 = (35 * E6) / 3072;

function meridionalArc(phiRad: number): number {
  return GRS80_A * (
    C_M0 * phiRad -
    C_M2 * Math.sin(2 * phiRad) +
    C_M4 * Math.sin(4 * phiRad) -
    C_M6 * Math.sin(6 * phiRad)
  );
}

const M0 = meridionalArc(LAT0_RAD);

export type LonLat = readonly [number, number];
export type ProjectedXY = readonly [number, number];

/**
 * Converte coordenadas geográficas WGS84/ETRS89 (longitude, latitude em graus)
 * para coordenadas planas métricas PT-TM06 / ETRS89 (EPSG:3763) em metros [X, Y].
 */
export function wgs84ToEpsg3763(lonDeg: number, latDeg: number): [number, number] {
  const phi = latDeg * DEG_TO_RAD;
  const lam = lonDeg * DEG_TO_RAD;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);

  const n = GRS80_A / Math.sqrt(1 - E2 * sinPhi * sinPhi);
  const t = tanPhi * tanPhi;
  const c = EP2 * cosPhi * cosPhi;
  const a = (lam - LON0_RAD) * cosPhi;
  const a2 = a * a;
  const a3 = a2 * a;
  const a4 = a2 * a2;
  const a5 = a4 * a;
  const a6 = a4 * a2;

  const m = meridionalArc(phi);

  const x = FALSE_EASTING + K0 * n * (
    a +
    ((1 - t + c) * a3) / 6 +
    ((5 - 18 * t + t * t + 72 * c - 58 * EP2) * a5) / 120
  );

  const y = FALSE_NORTHING + K0 * (
    m - M0 + n * tanPhi * (
      a2 / 2 +
      ((5 - t + 9 * c + 4 * c * c) * a4) / 24 +
      ((61 - 58 * t + t * t + 600 * c - 330 * EP2) * a6) / 720
    )
  );

  return [x, y];
}

/**
 * Converte coordenadas planas métricas PT-TM06 / ETRS89 (EPSG:3763) [X, Y] em metros
 * para coordenadas geográficas WGS84/ETRS89 [longitude, latitude] em graus decimais.
 */
export function epsg3763ToWgs84(x: number, y: number): [number, number] {
  const m = M0 + (y - FALSE_NORTHING) / K0;
  const mu = m / (GRS80_A * C_M0);

  const e1Sq = E1 * E1;
  const e1Cu = e1Sq * E1;
  const e1Qu = e1Sq * e1Sq;

  const phi1 =
    mu +
    ((3 * E1) / 2 - (27 * e1Cu) / 32) * Math.sin(2 * mu) +
    ((21 * e1Sq) / 16 - (55 * e1Qu) / 32) * Math.sin(4 * mu) +
    ((151 * e1Cu) / 96) * Math.sin(6 * mu) +
    ((1097 * e1Qu) / 512) * Math.sin(8 * mu);

  const sin1 = Math.sin(phi1);
  const cos1 = Math.cos(phi1);
  const tan1 = Math.tan(phi1);

  const sin1Sq = sin1 * sin1;
  const n1 = GRS80_A / Math.sqrt(1 - E2 * sin1Sq);
  const r1 = (GRS80_A * (1 - E2)) / Math.pow(1 - E2 * sin1Sq, 1.5);
  const t1 = tan1 * tan1;
  const c1 = EP2 * cos1 * cos1;
  const d = (x - FALSE_EASTING) / (n1 * K0);
  const d2 = d * d;
  const d3 = d2 * d;
  const d4 = d2 * d2;
  const d5 = d4 * d;
  const d6 = d4 * d2;

  const phi = phi1 - ((n1 * tan1) / r1) * (
    d2 / 2 -
    ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * EP2) * d4) / 24 +
    ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * EP2 - 3 * c1 * c1) * d6) / 720
  );

  const lam = LON0_RAD + (
    d -
    ((1 + 2 * t1 + c1) * d3) / 6 +
    ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * EP2 + 24 * t1 * t1) * d5) / 120
  ) / cos1;

  return [lam * RAD_TO_DEG, phi * RAD_TO_DEG];
}

/**
 * Definição WKT (ESRI / OGC) para ficheiros .prj de Shapefile em PT-TM06 / ETRS89 (EPSG:3763).
 */
export const EPSG_3763_PRJ_WKT =
  'PROJCS["ETRS89_Portugal_TM06",' +
  'GEOGCS["GCS_ETRS_1989",DATUM["D_ETRS_1989",SPHEROID["GRS_1980",6378137.0,298.257222101]],' +
  'PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],' +
  'PROJECTION["Transverse_Mercator"],' +
  'PARAMETER["False_Easting",0.0],PARAMETER["False_Northing",0.0],' +
  'PARAMETER["Central_Meridian",-8.13310861111111],PARAMETER["Scale_Factor",1.0],' +
  'PARAMETER["Latitude_Of_Origin",39.66825833333333],UNIT["Meter",1.0]]';
