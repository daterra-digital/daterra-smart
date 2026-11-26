import {
  getDataSourceById,
  type DataSourceConfig,
} from '../../config/data-sources.config.ts';

/**
 * Contrato base para todos os extratores ETL da PPP DATERRA Smart Database
 * (SIFITO, EU Pesticides, EFSA OpenFoodTox, EPPO, PES, AgriGuide).
 */
export interface IDataExtractor<T> {
  /**
   * Devolve o identificador canónico da fonte na matriz `DATA_SOURCES_CONFIG`
   * (ex.: "eu-pesticides-mrl", "eppo-gdapi", "sifito-produtos").
   */
  getDataSourceId(): string;

  /**
   * Executa a extração e normalização inicial dos registos da fonte oficial.
   */
  extrairDados(): Promise<T[]>;
}

/**
 * Garante que o extrator está associado a uma fonte registada na matriz canónica.
 */
export function resolverConfigFonteExtrator(
  extractor: IDataExtractor<unknown>,
): DataSourceConfig {
  const sourceId = extractor.getDataSourceId();
  const config = getDataSourceById(sourceId);
  if (!config) {
    throw new Error(
      `Fonte de dados "${sourceId}" não encontrada na matriz canónica DATA_SOURCES_CONFIG.`,
    );
  }
  return config;
}
