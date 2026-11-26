import {
  getDataSourceById,
  type DataSourceConfig,
} from '../../../config/data-sources.config.ts';
import type { IDataExtractor } from '../extractor.interface.ts';
import {
  fetchComResiliencia,
  type ResilienciaConfig,
} from '../http-client.service.ts';

/**
 * Classe abstrata base para extratores de ficheiros Excel/tabulares oficiais
 * (padrão Template Method: download -> parsing bruto -> normalização).
 */
export abstract class BaseExcelExtractor<T, TRow = Record<string, unknown>>
  implements IDataExtractor<T>
{
  private readonly sourceId: string;
  protected readonly sourceConfig: DataSourceConfig;

  constructor(sourceId: string) {
    const config = getDataSourceById(sourceId);
    if (!config) {
      throw new Error(
        `Fonte EXCEL_PARSING "${sourceId}" não encontrada na matriz DATA_SOURCES_CONFIG.`,
      );
    }
    if (config.metodo_extracao !== 'EXCEL_PARSING') {
      throw new Error(
        `A fonte "${sourceId}" usa método "${config.metodo_extracao}", incompatível com BaseExcelExtractor.`,
      );
    }

    this.sourceId = sourceId;
    this.sourceConfig = config;
  }

  public getDataSourceId(): string {
    return this.sourceId;
  }

  /**
   * Template Method que orquestra o pipeline de extração tabular.
   */
  public async extrairDados(): Promise<T[]> {
    const buffer = await this.downloadFicheiroTemporario();
    const linhasBrutas = await this.fazerParsingBruto(buffer);
    return this.normalizarLinhas(linhasBrutas);
  }

  protected async downloadFicheiroTemporario(
    opcoes?: RequestInit,
    resiliencia?: ResilienciaConfig,
  ): Promise<ArrayBuffer> {
    const response = await fetchComResiliencia(
      this.sourceConfig.urls[0],
      opcoes,
      resiliencia,
    );
    return response.arrayBuffer();
  }

  protected abstract fazerParsingBruto(
    buffer: ArrayBuffer,
  ): Promise<TRow[]> | TRow[];

  protected abstract normalizarLinhas(
    linhasBrutas: TRow[],
  ): Promise<T[]> | T[];
}
