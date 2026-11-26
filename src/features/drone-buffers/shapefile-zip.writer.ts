// src/features/drone-buffers/shapefile-zip.writer.ts
// Escritor binário puro de ESRI Shapefile (.shp, .shx, .dbf, .prj) empacotado em ZIP (STORE)

import { EPSG_3763_PRJ_WKT } from './pt-tm06-projection.helper.ts';

export interface ShapefilePolygonRecord {
  ring: ReadonlyArray<readonly [number, number]>;
  nome: string;
  tipo: string;
  bufferM: number;
  areaHa: number;
}

const enc = new TextEncoder();

function computeBBox(rings: ReadonlyArray<ReadonlyArray<readonly [number, number]>>): [number, number, number, number] {
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x; if (y < minY) minY = y;
      if (x > maxX) maxX = x; if (y > maxY) maxY = y;
    }
  }
  return Number.isFinite(minX) ? [minX, minY, maxX, maxY] : [0, 0, 0, 0];
}

function writeShpHeader(view: DataView, fileLengthBytes: number, bbox: [number, number, number, number]): void {
  view.setInt32(0, 9994, false);
  view.setInt32(24, fileLengthBytes / 2, false);
  view.setInt32(28, 1000, true);
  view.setInt32(32, 5, true); // Polygon
  view.setFloat64(36, bbox[0], true); view.setFloat64(44, bbox[1], true);
  view.setFloat64(52, bbox[2], true); view.setFloat64(60, bbox[3], true);
}

function buildShpAndShx(records: ReadonlyArray<ShapefilePolygonRecord>): { shp: Uint8Array; shx: Uint8Array } {
  const cwRings = records.map((r) => [...r.ring].reverse()); // ESRI exige anel exterior CW
  const globalBBox = computeBBox(cwRings);
  const contentLengths = cwRings.map((ring) => 48 + 16 * ring.length);
  const totalShpBytes = 100 + contentLengths.reduce((acc, len) => acc + 8 + len, 0);
  const totalShxBytes = 100 + records.length * 8;

  const shp = new Uint8Array(totalShpBytes);
  const shx = new Uint8Array(totalShxBytes);
  const shpView = new DataView(shp.buffer);
  const shxView = new DataView(shx.buffer);
  writeShpHeader(shpView, totalShpBytes, globalBBox);
  writeShpHeader(shxView, totalShxBytes, globalBBox);

  let shpOffset = 100;
  for (let i = 0; i < cwRings.length; i += 1) {
    const ring = cwRings[i];
    const contentBytes = contentLengths[i];
    const contentWords = contentBytes / 2;
    const recBBox = computeBBox([ring]);

    shxView.setInt32(100 + i * 8, shpOffset / 2, false);
    shxView.setInt32(100 + i * 8 + 4, contentWords, false);
    shpView.setInt32(shpOffset, i + 1, false);
    shpView.setInt32(shpOffset + 4, contentWords, false);

    let p = shpOffset + 8;
    shpView.setInt32(p, 5, true); p += 4;
    shpView.setFloat64(p, recBBox[0], true); p += 8;
    shpView.setFloat64(p, recBBox[1], true); p += 8;
    shpView.setFloat64(p, recBBox[2], true); p += 8;
    shpView.setFloat64(p, recBBox[3], true); p += 8;
    shpView.setInt32(p, 1, true); p += 4;
    shpView.setInt32(p, ring.length, true); p += 4;
    shpView.setInt32(p, 0, true); p += 4;
    for (const [x, y] of ring) {
      shpView.setFloat64(p, x, true); p += 8;
      shpView.setFloat64(p, y, true); p += 8;
    }
    shpOffset += 8 + contentBytes;
  }
  return { shp, shx };
}

function toAsciiField(value: string, len: number, alignRight = false): Uint8Array {
  const clean = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, ' ').slice(0, len);
  return enc.encode(alignRight ? clean.padStart(len, ' ') : clean.padEnd(len, ' '));
}

function buildDbf(records: ReadonlyArray<ShapefilePolygonRecord>): Uint8Array {
  const fields = [
    { name: 'NOME', type: 'C', len: 24, dec: 0 },
    { name: 'TIPO', type: 'C', len: 16, dec: 0 },
    { name: 'BUFFER_M', type: 'N', len: 10, dec: 2 },
    { name: 'AREA_HA', type: 'N', len: 12, dec: 4 }
  ] as const;
  const headerLen = 32 + fields.length * 32 + 1;
  const recordLen = 1 + fields.reduce((acc, f) => acc + f.len, 0);
  const dbf = new Uint8Array(headerLen + records.length * recordLen + 1);
  const view = new DataView(dbf.buffer);
  const now = new Date();

  dbf[0] = 0x03; dbf[1] = now.getFullYear() - 1900; dbf[2] = now.getMonth() + 1; dbf[3] = now.getDate();
  view.setUint32(4, records.length, true);
  view.setUint16(8, headerLen, true);
  view.setUint16(10, recordLen, true);

  fields.forEach((f, idx) => {
    const base = 32 + idx * 32;
    dbf.set(enc.encode(f.name.slice(0, 10)), base);
    dbf[base + 11] = f.type.charCodeAt(0);
    dbf[base + 16] = f.len;
    dbf[base + 17] = f.dec;
  });
  dbf[headerLen - 1] = 0x0d;

  records.forEach((rec, idx) => {
    let p = headerLen + idx * recordLen;
    dbf[p] = 0x20; p += 1;
    dbf.set(toAsciiField(rec.nome, 24), p); p += 24;
    dbf.set(toAsciiField(rec.tipo, 16), p); p += 16;
    dbf.set(toAsciiField(rec.bufferM.toFixed(2), 10, true), p); p += 10;
    dbf.set(toAsciiField(rec.areaHa.toFixed(4), 12, true), p);
  });
  dbf[dbf.length - 1] = 0x1a;
  return dbf;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function packZipStore(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = enc.encode(file.name);
    const crc = crc32(file.data);
    const local = new Uint8Array(30 + nameBytes.length + file.data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, file.data.length, true); lv.setUint32(22, file.data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30); local.set(file.data, 30 + nameBytes.length);
    locals.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, file.data.length, true); cv.setUint32(24, file.data.length, true);
    cv.setUint16(28, nameBytes.length, true); cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centrals.push(central);
    offset += local.length;
  }

  const centralSize = centrals.reduce((acc, c) => acc + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + centralSize + 22);
  let pos = 0;
  for (const l of locals) { out.set(l, pos); pos += l.length; }
  for (const c of centrals) { out.set(c, pos); pos += c.length; }
  out.set(eocd, pos);
  return out;
}

export function buildShapefileZipEpsg3763(records: ReadonlyArray<ShapefilePolygonRecord>, baseName = 'daterra_epsg3763'): Uint8Array {
  const { shp, shx } = buildShpAndShx(records);
  return packZipStore([
    { name: `${baseName}.shp`, data: shp },
    { name: `${baseName}.shx`, data: shx },
    { name: `${baseName}.dbf`, data: buildDbf(records) },
    { name: `${baseName}.prj`, data: enc.encode(EPSG_3763_PRJ_WKT) }
  ]);
}
