import {
  EcotoxicologiaEfsaSchema,
  type EcotoxicologiaEfsa,
} from '../../models/enriquecimento-cientifico.schema.ts';
import type { ResilienciaConfig } from '../http-client.service.ts';
import { BaseExcelExtractor } from './excel.extractor.ts';

export interface RawOpenFoodToxRow {
  readonly cas_number: string;
  readonly adi: string;
  readonly arfd: string;
  readonly aoel: string;
  readonly apis_tox_ld50: string;
  readonly indice_gus: string;
}

function parseCensoredNumber(rawValue: string): number {
  const cleaned = rawValue
    .replace(/^[<>]=?\s*/g, '')
    .replace(/,/g, '.')
    .trim();

  if (!cleaned) {
    return Number.NaN;
  }
  return Number(cleaned);
}

function detectDelimiter(headerLine: string): string {
  if (headerLine.includes('\t')) return '\t';
  if (headerLine.includes(';')) return ';';
  return ',';
}

/**
 * Extrator concreto para dados toxicológicos e ecotoxicológicos (EFSA OpenFoodTox 3.0).
 * Converte texto tabular UTF-8, higieniza limiares censurados e isola registos inválidos.
 */
export class EfsaOpenFoodToxExtractor extends BaseExcelExtractor<
  EcotoxicologiaEfsa,
  RawOpenFoodToxRow
> {
  private lastQuarantinedCount = 0;
  private readonly resilienciaConfig?: ResilienciaConfig;

  constructor(resilienciaConfig?: ResilienciaConfig) {
    super('efsa-openfoodtox');
    this.resilienciaConfig = resilienciaConfig;
  }

  public getLastQuarantinedCount(): number {
    return this.lastQuarantinedCount;
  }

  protected override async downloadFicheiroTemporario(): Promise<ArrayBuffer> {
    return super.downloadFicheiroTemporario(undefined, this.resilienciaConfig);
  }

  protected fazerParsingBruto(buffer: ArrayBuffer): RawOpenFoodToxRow[] {
    const text = new TextDecoder('utf-8').decode(buffer).trim();
    if (!text) {
      return [];
    }

    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length < 2) {
      return [];
    }

    const delimiter = detectDelimiter(lines[0]);
    const headers = lines[0].split(delimiter).map((h) => h.trim().toLowerCase());

    return lines.slice(1).map((line) => {
      const cells = line.split(delimiter).map((cell) => cell.trim());
      const getCell = (key: string): string => {
        const index = headers.indexOf(key);
        return index >= 0 ? (cells[index] ?? '') : '';
      };

      return {
        cas_number: getCell('cas_number'),
        adi: getCell('adi'),
        arfd: getCell('arfd'),
        aoel: getCell('aoel'),
        apis_tox_ld50: getCell('apis_tox_ld50'),
        indice_gus: getCell('indice_gus'),
      };
    });
  }

  protected normalizarLinhas(
    linhasBrutas: RawOpenFoodToxRow[],
  ): EcotoxicologiaEfsa[] {
    const validRecords: EcotoxicologiaEfsa[] = [];
    this.lastQuarantinedCount = 0;

    for (const row of linhasBrutas) {
      const candidate = {
        cas_number: row.cas_number.trim(),
        adi: parseCensoredNumber(row.adi),
        arfd: parseCensoredNumber(row.arfd),
        aoel: parseCensoredNumber(row.aoel),
        apis_tox_ld50: parseCensoredNumber(row.apis_tox_ld50),
        indice_gus: parseCensoredNumber(row.indice_gus),
      };

      const parsed = EcotoxicologiaEfsaSchema.safeParse(candidate);
      if (parsed.success) {
        validRecords.push(parsed.data);
      } else {
        this.lastQuarantinedCount += 1;
      }
    }

    return validRecords;
  }
}
