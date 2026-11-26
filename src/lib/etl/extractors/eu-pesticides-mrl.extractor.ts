import {
  LmrComunitarioSchema,
  type LmrComunitario,
} from '../../models/enriquecimento-cientifico.schema.ts';
import type { ResilienciaConfig } from '../http-client.service.ts';
import { BaseRestApiExtractor } from './rest-api.extractor.ts';

export interface RawEuMrlRecord {
  readonly casNumber?: unknown;
  readonly eppoCode?: unknown;
  readonly mrlValue?: unknown;
  readonly entryIntoForce?: unknown;
}

function parseSanitizedMrl(rawValue: unknown): number {
  if (typeof rawValue === 'number') {
    return rawValue;
  }
  if (typeof rawValue !== 'string') {
    return Number.NaN;
  }

  const cleaned = rawValue.replace(/\*/g, '').replace(/,/g, '.').trim();
  if (!cleaned) {
    return Number.NaN;
  }
  return Number(cleaned);
}

function parseEntryDate(rawDate: unknown): Date {
  if (rawDate instanceof Date) {
    return rawDate;
  }
  if (typeof rawDate === 'string' || typeof rawDate === 'number') {
    return new Date(rawDate);
  }
  return new Date(Number.NaN);
}

/**
 * Extrator concreto para Limites Máximos de Resíduos (EU Pesticides Database - MRL).
 * Aplica saneamento defensivo e quarentena resiliente por registo.
 */
export class EuPesticidesMrlExtractor extends BaseRestApiExtractor<LmrComunitario> {
  private lastQuarantinedCount = 0;
  private readonly resilienciaConfig?: ResilienciaConfig;

  constructor(resilienciaConfig?: ResilienciaConfig) {
    super('eu-pesticides-mrl');
    this.resilienciaConfig = resilienciaConfig;
  }

  public getLastQuarantinedCount(): number {
    return this.lastQuarantinedCount;
  }

  public async extrairDados(): Promise<LmrComunitario[]> {
    const response = await this.fetchData('', undefined, this.resilienciaConfig);
    const payload = (await response.json()) as unknown;
    const rawItems = Array.isArray(payload) ? (payload as RawEuMrlRecord[]) : [];

    const validRecords: LmrComunitario[] = [];
    this.lastQuarantinedCount = 0;

    for (const item of rawItems) {
      const candidate = {
        cas_number: typeof item.casNumber === 'string' ? item.casNumber.trim() : '',
        eppo_code:
          typeof item.eppoCode === 'string'
            ? item.eppoCode.trim().toUpperCase()
            : '',
        lmr_mg_kg: parseSanitizedMrl(item.mrlValue),
        data_entrada_vigor: parseEntryDate(item.entryIntoForce),
      };

      const parsed = LmrComunitarioSchema.safeParse(candidate);
      if (parsed.success) {
        validRecords.push(parsed.data);
      } else {
        this.lastQuarantinedCount += 1;
      }
    }

    return validRecords;
  }
}
