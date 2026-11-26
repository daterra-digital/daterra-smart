import { z } from 'zod';
import type { ResilienciaConfig } from '../http-client.service.ts';
import { BaseRestApiExtractor } from './rest-api.extractor.ts';

export const EppoCategoriaSchema = z.enum(['CULTURA', 'PRAGA_DOENCA', 'OUTRO']);
export type EppoCategoria = z.infer<typeof EppoCategoriaSchema>;

/**
 * Schema canónico de um táxon (cultura, praga ou doença) extraído da EPPO Data Services API v2.
 */
export const EppoTaxonRecordSchema = z.object({
  eppo_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{5,6}$/, 'O código EPPO deve conter 5 a 6 caracteres alfanuméricos maiúsculos.'),
  nome_cientifico: z.string().trim().min(1, 'O nome científico é obrigatório.'),
  nome_preferido_pt: z.string().trim().min(1).optional(),
  categoria: EppoCategoriaSchema,
  ativo: z.boolean(),
});

export type EppoTaxonRecord = z.infer<typeof EppoTaxonRecordSchema>;

export interface EppoGdapiExtractorOptions {
  readonly apiToken?: string;
  readonly endpointSuffix?: string;
  readonly resiliencia?: ResilienciaConfig;
}

export interface RawEppoTaxonPayload {
  readonly eppocode?: unknown;
  readonly eppo_code?: unknown;
  readonly prefname?: unknown;
  readonly fullname?: unknown;
  readonly nome_cientifico?: unknown;
  readonly ptname?: unknown;
  readonly nome_preferido_pt?: unknown;
  readonly datatype?: unknown;
  readonly category?: unknown;
  readonly categoria?: unknown;
  readonly is_active?: unknown;
  readonly active?: unknown;
  readonly ativo?: unknown;
}

export interface EppoTaxonPestRecord {
  readonly eppocode: string;
  readonly prefname: string;
  readonly class_id: number;
  readonly class_label: string;
}

const PLANT_TYPES = new Set(['PFL', 'PLANT', 'CROP', 'CULTURA']);
const PEST_TYPES = new Set([
  'GAF', 'SPT', 'PEST', 'PATHOGEN', 'PRAGA_DOENCA',
  'ART', 'FUN', 'BAC', 'VIR', 'NEM',
]);

function resolveCategory(raw: unknown): EppoCategoria {
  if (typeof raw !== 'string') return 'OUTRO';
  const normalized = raw.trim().toUpperCase();
  if (PLANT_TYPES.has(normalized)) return 'CULTURA';
  if (PEST_TYPES.has(normalized)) return 'PRAGA_DOENCA';
  return 'OUTRO';
}

function normalizePayloadToArray(payload: unknown): RawEppoTaxonPayload[] {
  if (Array.isArray(payload)) return payload as RawEppoTaxonPayload[];
  if (payload && typeof payload === 'object') return [payload as RawEppoTaxonPayload];
  return [];
}

/**
 * Extrator concreto para a EPPO Data Services API v2 (`https://api.eppo.int/gd/v2`).
 */
export class EppoGdapiExtractor extends BaseRestApiExtractor<EppoTaxonRecord> {
  private lastQuarantinedCount = 0;
  private readonly options: EppoGdapiExtractorOptions;

  constructor(options: EppoGdapiExtractorOptions = {}) {
    super('eppo-gdapi');
    this.options = options;
  }

  public getLastQuarantinedCount(): number {
    return this.lastQuarantinedCount;
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'DATERRA-Smart-ETL/1.0',
    };
    const trimmedToken = this.options.apiToken?.trim();
    if (trimmedToken) headers['X-Api-Key'] = trimmedToken;
    return headers;
  }

  public async extrairNomesPortugueses(eppoCode: string): Promise<string[]> {
    const code = eppoCode.trim().toUpperCase();
    const response = await this.fetchData(
      `taxons/taxon/${code}/names`,
      { headers: this.buildHeaders() },
      this.options.resiliencia,
    );
    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) return [];

    const ptNames = payload
      .filter(
        (item): item is { lang_iso?: unknown; fullname?: unknown; preferred?: unknown } =>
          Boolean(item && typeof item === 'object' && item.lang_iso === 'pt' && typeof item.fullname === 'string'),
      )
      .sort((a, b) => Number(Boolean(b.preferred)) - Number(Boolean(a.preferred)))
      .map((item) => String(item.fullname).trim())
      .filter((name) => name.length > 0);

    return Array.from(new Set(ptNames));
  }

  public async extrairPragasAssociadas(eppoCode: string): Promise<EppoTaxonPestRecord[]> {
    const code = eppoCode.trim().toUpperCase();
    const response = await this.fetchData(
      `taxons/taxon/${code}/pests`,
      { headers: this.buildHeaders() },
      this.options.resiliencia,
    );
    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) return [];

    return payload
      .filter(
        (item): item is EppoTaxonPestRecord =>
          Boolean(item && typeof item === 'object' && typeof item.eppocode === 'string' && typeof item.prefname === 'string'),
      )
      .map((item) => ({
        eppocode: item.eppocode.trim().toUpperCase(),
        prefname: item.prefname.trim(),
        class_id: typeof item.class_id === 'number' ? item.class_id : 0,
        class_label: typeof item.class_label === 'string' ? item.class_label : '',
      }));
  }

  public async extrairDados(): Promise<EppoTaxonRecord[]> {
    const response = await this.fetchData(
      this.options.endpointSuffix ?? 'taxons/list',
      { headers: this.buildHeaders() },
      this.options.resiliencia,
    );
    const payload = (await response.json()) as unknown;
    const rawItems = normalizePayloadToArray(payload);
    const validRecords: EppoTaxonRecord[] = [];
    this.lastQuarantinedCount = 0;

    for (const item of rawItems) {
      const rawCode = item.eppocode ?? item.eppo_code;
      const rawScientific = item.prefname ?? item.nome_cientifico ?? item.fullname;
      const rawPt = item.nome_preferido_pt ?? item.ptname;
      const rawActive = item.is_active ?? item.ativo ?? item.active;

      const parsed = EppoTaxonRecordSchema.safeParse({
        eppo_code: typeof rawCode === 'string' ? rawCode : '',
        nome_cientifico: typeof rawScientific === 'string' ? rawScientific : '',
        nome_preferido_pt: typeof rawPt === 'string' && rawPt.trim().length > 0 ? rawPt : undefined,
        categoria: resolveCategory(item.datatype ?? item.categoria ?? item.category),
        ativo: typeof rawActive === 'boolean' ? rawActive : true,
      });

      if (parsed.success) {
        validRecords.push(parsed.data);
      } else {
        this.lastQuarantinedCount += 1;
      }
    }

    return validRecords;
  }
}
