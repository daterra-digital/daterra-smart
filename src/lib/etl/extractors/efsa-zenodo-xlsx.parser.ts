import { inflateRawSync } from 'node:zlib';
import { EcotoxicologiaEfsaSchema, type EcotoxicologiaEfsa } from '../../models/enriquecimento-cientifico.schema.ts';

function decodeXmlStr(s: string): string {
  return s
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
}

export function unzipXlsxXmlFiles(buf: Buffer): Map<string, string> {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd -= 1;
  if (eocd < 0) return new Map();

  const cdOff = buf.readUInt32LE(eocd + 16);
  const total = buf.readUInt16LE(eocd + 10);
  const files = new Map<string, string>();
  let p = cdOff;

  for (let i = 0; i < total && p + 46 <= buf.length; i += 1) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const comp = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    p += 46 + nameLen + extraLen + commLen;
    if (!name.endsWith('.xml')) continue;
    const dStart = localOff + 30 + buf.readUInt16LE(localOff + 26) + buf.readUInt16LE(localOff + 28);
    const raw = buf.subarray(dStart, dStart + compSize);
    files.set(name, comp === 8 ? inflateRawSync(raw).toString('utf8') : raw.toString('utf8'));
  }
  return files;
}

export function parseXlsxSheet1Rows(buf: Buffer): Array<Record<string, string>> {
  const xmlMap = unzipXlsxXmlFiles(buf);
  const ssXml = xmlMap.get('xl/sharedStrings.xml') ?? '';
  const strings = [...ssXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => decodeXmlStr(m[1].replace(/<[^>]+>/g, '')));
  const sheetXml = xmlMap.get('xl/worksheets/sheet1.xml') ?? '';
  const headers: Record<string, string> = {};
  const rows: Array<Record<string, string>> = [];
  let rowIndex = 0;

  for (const rm of sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: Record<string, string> = {};
    for (const cm of rm[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*)>([\s\S]*?)<\/c>/g)) {
      const col = cm[1];
      const attrs = cm[2];
      const vm = /<v>([\s\S]*?)<\/v>/.exec(cm[3]);
      if (!vm) continue;
      cells[col] = /t="s"/.test(attrs) ? (strings[Number(vm[1])] ?? '') : decodeXmlStr(vm[1]);
    }
    if (rowIndex === 0) {
      Object.assign(headers, cells);
    } else {
      const mapped: Record<string, string> = {};
      for (const [col, val] of Object.entries(cells)) {
        const key = headers[col];
        if (key) mapped[key] = val.trim();
      }
      if (Object.keys(mapped).length > 0) rows.push(mapped);
    }
    rowIndex += 1;
  }
  return rows;
}

function toMgPerKg(valueStr: string, unitStr: string): number | undefined {
  const num = Number(valueStr.replace(',', '.'));
  if (!Number.isFinite(num) || num < 0) return undefined;
  return /µg|ug|μg/i.test(unitStr) ? num / 1000 : num;
}

export function aggregateEfsaOpenFoodToxXlsx(params: {
  readonly charBuf?: Buffer;
  readonly refValBuf?: Buffer;
  readonly refPtBuf?: Buffer;
}): { readonly ecotoxicologia: EcotoxicologiaEfsa[]; readonly quarentena: number; readonly nameToCas: Map<string, string> } {
  const nameToCas = new Map<string, string>();
  const casBySub = new Map<string, string>();
  const casRx = /^\d{2,7}-\d{2}-\d$/;

  if (params.charBuf) {
    for (const r of parseXlsxSheet1Rows(params.charBuf)) {
      const cas = r.CASNumber ?? '';
      const sub = (r.Substance ?? '').trim();
      const comp = (r.Component ?? '').trim();
      if (!casRx.test(cas)) continue;
      if (sub && (!casBySub.has(sub.toLowerCase()) || r.has === 'as such')) casBySub.set(sub.toLowerCase(), cas);
      if (sub) nameToCas.set(sub.toLowerCase(), cas);
      if (comp) nameToCas.set(comp.toLowerCase(), cas);
    }
  }

  const acc = new Map<string, { adi?: number; arfd?: number; aoel?: number; bee?: number; aq?: number }>();
  const ensure = (cas: string) => {
    const cur = acc.get(cas) ?? {};
    acc.set(cas, cur);
    return cur;
  };

  if (params.refValBuf) {
    for (const r of parseXlsxSheet1Rows(params.refValBuf)) {
      const cas = casBySub.get((r.Substance ?? '').toLowerCase());
      const v = toMgPerKg(r.value ?? '', r.unit ?? '');
      if (!cas || v === undefined) continue;
      const assess = (r.Assessment ?? '').toUpperCase();
      const entry = ensure(cas);
      if (assess === 'ADI' || assess.startsWith('ADI ')) entry.adi ??= v;
      else if (assess === 'ARFD' || assess.startsWith('ARFD')) entry.arfd ??= v;
      else if (assess === 'AOEL' || assess.startsWith('AOEL')) entry.aoel ??= v;
    }
  }

  if (params.refPtBuf) {
    for (const r of parseXlsxSheet1Rows(params.refPtBuf)) {
      const cas = casBySub.get((r.Substance ?? '').toLowerCase());
      const v = Number((r.value ?? '').replace(',', '.'));
      if (!cas || !Number.isFinite(v) || v < 0) continue;
      const sp = `${r.Species ?? ''} ${r.Study ?? ''}`.toLowerCase();
      const ep = (r.Endpoint ?? '').toUpperCase();
      if ((sp.includes('apis') || sp.includes('bee')) && ep.includes('LD50')) ensure(cas).bee ??= v;
      else if ((sp.includes('fish') || sp.includes('oncorhynchus') || sp.includes('daphnia')) && (ep.includes('LC50') || ep.includes('EC50'))) ensure(cas).aq ??= v;
    }
  }

  const ecotoxicologia: EcotoxicologiaEfsa[] = [];
  let quarentena = 0;
  for (const [cas, d] of acc.entries()) {
    const parsed = EcotoxicologiaEfsaSchema.safeParse({
      cas_number: cas,
      adi: d.adi ?? 0,
      arfd: d.arfd ?? 0,
      aoel: d.aoel ?? 0,
      apis_tox_ld50: d.bee ?? 100,
      indice_gus: 0,
      ecotox_aquatica_lc50_mg_l: d.aq,
    });
    if (parsed.success) ecotoxicologia.push(parsed.data);
    else quarentena += 1;
  }

  return { ecotoxicologia, quarentena, nameToCas };
}
