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
 * Classe abstrata base para extratores de fontes oficiais via REST API.
 * Resolve a configuração canónica a partir de `DATA_SOURCES_CONFIG` e aplica
 * `fetchComResiliencia` com retries e exponential backoff.
 */
export abstract class BaseRestApiExtractor<T> implements IDataExtractor<T> {
  private readonly sourceId: string;
  protected readonly sourceConfig: DataSourceConfig;

  constructor(sourceId: string) {
    const config = getDataSourceById(sourceId);
    if (!config) {
      throw new Error(
        `Fonte REST_API "${sourceId}" não encontrada na matriz DATA_SOURCES_CONFIG.`,
      );
    }
    if (config.metodo_extracao !== 'REST_API') {
      throw new Error(
        `A fonte "${sourceId}" usa método "${config.metodo_extracao}", incompatível com BaseRestApiExtractor.`,
      );
    }

    this.sourceId = sourceId;
    this.sourceConfig = config;
  }

  public getDataSourceId(): string {
    return this.sourceId;
  }

  protected getBaseApiUrl(): string {
    return (
      this.sourceConfig.urls.find((url) => url.includes('api')) ??
      this.sourceConfig.urls[0]
    );
  }

  protected async fetchData(
    endpointSuffix = '',
    opcoes?: RequestInit,
    resiliencia?: ResilienciaConfig,
  ): Promise<Response> {
    const baseUrl = this.getBaseApiUrl();
    const cleanSuffix = endpointSuffix.replace(/^\/+/, '');
    const targetUrl = cleanSuffix
      ? `${baseUrl.replace(/\/+$/, '')}/${cleanSuffix}`
      : baseUrl;

    return fetchComResiliencia(targetUrl, opcoes, resiliencia);
  }

  public abstract extrairDados(): Promise<T[]>;
}
