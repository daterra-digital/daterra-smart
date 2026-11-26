import {
  ParametrosFisicoQuimicosSchema,
  type ParametrosFisicoQuimicos,
} from '../../models/enriquecimento-cientifico.schema.ts';
import {
  DimensaoIdentidadeProdutoSchema,
  type DimensaoIdentidadeProduto,
} from '../../models/identidade-core.schema.ts';
import {
  PrescricaoNacionalSchema,
  type PrescricaoNacional,
} from '../../models/prescricao-nacional.schema.ts';
import { buildDeterministicUuidV4 } from './eu-pesticides-active.extractor.ts';

export interface ImporterResult<T> {
  readonly validos: T[];
  readonly quarentena: number;
}

function detectDelimiter(headerLine: string): string {
  if (headerLine.includes('\t')) return '\t';
  if (headerLine.includes(';')) return ';';
  return ',';
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseTabularText(texto: string): Array<Record<string, string>> {
  const clean = texto.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  if (clean.startsWith('[') || clean.startsWith('{')) {
    const parsed = JSON.parse(clean) as unknown;
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list.filter((item): item is Record<string, string> => Boolean(item && typeof item === 'object'));
  }

  const lines = clean.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) return [];
  const delimiter = detectDelimiter(lines[0]);
  const headers = splitDelimitedLine(lines[0], delimiter);

  return lines.slice(1).map((line) => {
    const values = splitDelimitedLine(line, delimiter);
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] ?? '';
    });
    return row;
  });
}

function toNum(val: unknown): number | undefined {
  if (typeof val === 'number') return Number.isFinite(val) ? val : undefined;
  if (typeof val !== 'string') return undefined;
  const cleaned = val.replace(/^[<>]=?\s*/g, '').replace(/,/g, '.').trim();
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

function toBool(val: unknown): boolean | undefined {
  if (typeof val === 'boolean') return val;
  if (typeof val !== 'string') return undefined;
  const norm = val.trim().toLowerCase();
  if (norm === 'true' || norm === '1' || norm === 'sim') return true;
  if (norm === 'false' || norm === '0' || norm === 'nao' || norm === 'não') return false;
  return undefined;
}

function toList(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((item) => String(item).trim()).filter(Boolean);
  if (typeof val === 'string') return val.split(/[|,]/).map((item) => item.trim()).filter(Boolean);
  return [];
}

function normalizeRows(input: string | readonly Record<string, unknown>[]): readonly Record<string, unknown>[] {
  return typeof input === 'string' ? parseTabularText(input) : input;
}

export function importarProdutosSifito(
  input: string | readonly Record<string, unknown>[],
): ImporterResult<DimensaoIdentidadeProduto> {
  const validos: DimensaoIdentidadeProduto[] = [];
  let quarentena = 0;

  for (const row of normalizeRows(input)) {
    const substancias = Array.isArray(row.substancias_ativas)
      ? row.substancias_ativas
      : [
          {
            substancia: {
              id_interno: buildDeterministicUuidV4(`${String(row.cas_number ?? '')}|${String(row.substancia_ativa ?? '')}`),
              nome_comum_iso: String(row.substancia_ativa ?? '').trim(),
              cas_number: typeof row.cas_number === 'string' && row.cas_number.trim() ? row.cas_number.trim() : null,
              estado_aprovacao_ue: String(row.estado_aprovacao_ue ?? 'APROVADA').trim().toUpperCase(),
            },
            concentracao: toNum(row.concentracao) ?? 0,
            unidade_concentracao: String(row.unidade_concentracao ?? 'g/L').trim(),
          },
        ];

    const parsed = DimensaoIdentidadeProdutoSchema.safeParse({
      ...row,
      substancias_ativas: substancias,
      grupos_resistencia: row.grupos_resistencia ? toList(row.grupos_resistencia) : undefined,
      pictogramas_clp: row.pictogramas_clp ? toList(row.pictogramas_clp) : undefined,
      autorizado_drone_uav: toBool(row.autorizado_drone_uav),
    });

    if (parsed.success) validos.push(parsed.data);
    else quarentena += 1;
  }

  return { validos, quarentena };
}

export function importarPrescricoesSifito(
  input: string | readonly Record<string, unknown>[],
): ImporterResult<PrescricaoNacional> {
  const validos: PrescricaoNacional[] = [];
  let quarentena = 0;

  for (const row of normalizeRows(input)) {
    const doseMin = toNum(row.dose_solo_ga_min);
    const doseMax = toNum(row.dose_solo_ga_max);
    const unidadeGa = typeof row.unidade_ga === 'string' ? row.unidade_ga.trim() : '';
    const doseAutorizada =
      typeof row.dose_autorizada === 'string' && row.dose_autorizada.trim()
        ? row.dose_autorizada.trim()
        : doseMin !== undefined && doseMax !== undefined && unidadeGa
          ? `${doseMin}–${doseMax} ${unidadeGa}`
          : '';

    const parsed = PrescricaoNacionalSchema.safeParse({
      ...row,
      dose_autorizada: doseAutorizada,
      max_aplicacoes: toNum(row.max_aplicacoes),
      intervalo_minimo_dias: toNum(row.intervalo_minimo_dias),
      intervalo_seguranca_dias: toNum(row.intervalo_seguranca_dias),
      intervalo_reentrada_horas: toNum(row.intervalo_reentrada_horas),
      zona_tampao_spe3_metros: toNum(row.zona_tampao_spe3_metros),
      codigos_epi: toList(row.codigos_epi),
    });

    if (parsed.success) validos.push(parsed.data);
    else quarentena += 1;
  }

  return { validos, quarentena };
}

export function importarParametrosPpdb(
  input: string | readonly Record<string, unknown>[],
): ImporterResult<ParametrosFisicoQuimicos> {
  const validos: ParametrosFisicoQuimicos[] = [];
  let quarentena = 0;

  for (const row of normalizeRows(input)) {
    const parsed = ParametrosFisicoQuimicosSchema.safeParse({
      cas_number: typeof row.cas_number === 'string' ? row.cas_number.trim() : '',
      pka: toNum(row.pka),
      solubilidade_mg_l: toNum(row.solubilidade_mg_l),
      dt50_solo_dias: toNum(row.dt50_solo_dias),
      ph_ideal_min: toNum(row.ph_ideal_min),
      ph_ideal_max: toNum(row.ph_ideal_max),
      log_kow: toNum(row.log_kow),
      koc: toNum(row.koc),
      hidrolise_alcalina_alerta: toBool(row.hidrolise_alcalina_alerta),
      resistencia_chuva_horas: toNum(row.resistencia_chuva_horas),
    });

    if (parsed.success) validos.push(parsed.data);
    else quarentena += 1;
  }

  return { validos, quarentena };
}
