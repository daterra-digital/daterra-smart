import { z } from 'zod';

/**
 * Métodos suportados para extração e ingestão de dados oficiais (ETL Cloud Run).
 */
export const ExtractionMethodSchema = z.enum([
  'REST_API',
  'EXCEL_PARSING',
  'SEMANTIC_SCRAPING',
]);

export type ExtractionMethod = z.infer<typeof ExtractionMethodSchema>;

/**
 * Esquema canónico de governança para cada fonte oficial da PPP DATERRA Smart Database.
 */
export const DataSourceSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, 'O identificador da fonte é obrigatório.')
    .regex(/^[a-z0-9-]+$/, 'O id deve usar apenas minúsculas, dígitos e hífen.'),
  entidade: z.string().trim().min(1, 'A entidade emissora é obrigatória.'),
  urls: z
    .array(z.string().url('Cada URL deve ser um endpoint HTTP/HTTPS válido.'))
    .min(1, 'Pelo menos um URL oficial é obrigatório.'),
  licenca: z.string().trim().min(1, 'A licença de utilização é obrigatória.'),
  texto_atribuicao: z
    .string()
    .trim()
    .min(10, 'O texto de atribuição legal é obrigatório para UI e exports B2B.'),
  frequencia_sincronizacao_cron: z
    .string()
    .trim()
    .regex(/^(\S+\s+){4}\S+$/, 'Expressão cron deve conter exatamente 5 campos.'),
  metodo_extracao: ExtractionMethodSchema,
});

export type DataSourceConfig = z.infer<typeof DataSourceSchema>;

export const DataSourcesRegistrySchema = z
  .array(DataSourceSchema)
  .min(1)
  .refine(
    (sources) => new Set(sources.map((s) => s.id)).size === sources.length,
    'Os identificadores (id) das fontes de dados devem ser únicos.',
  );

const RAW_DATA_SOURCES: readonly DataSourceConfig[] = [
  {
    id: 'sifito-produtos',
    entidade: 'DGAV - Direção-Geral de Alimentação e Veterinária (SIFITO)',
    urls: [
      'https://sifito.dgav.pt/',
      'https://sifito.dgav.pt/produtos/lista',
    ],
    licenca: 'Termos SIFITO / Dados Públicos DGAV',
    texto_atribuicao:
      'Fonte: SIFITO — Sistema de Informação sobre Produtos Fitofarmacêuticos (DGAV, Portugal). Dados oficiais de autorização nacional.',
    frequencia_sincronizacao_cron: '0 3 * * *',
    metodo_extracao: 'SEMANTIC_SCRAPING',
  },
  {
    id: 'eu-pesticides-mrl',
    entidade: 'Comissão Europeia - DG SANTE (EU Pesticides Database - MRL)',
    urls: [
      'https://ec.europa.eu/food/plant/pesticides/eu-pesticides-database/start/screen/mrls',
      'https://api.datalake.sante.service.ec.europa.eu/eu-pesticides-database/mrls',
    ],
    licenca: 'CC-BY 4.0 (European Commission Reuse Notice)',
    texto_atribuicao:
      '© European Union, Comissão Europeia — DG SANTE (EU Pesticides Database: MRLs), reutilizado ao abrigo da licença CC-BY 4.0.',
    frequencia_sincronizacao_cron: '0 4 * * *',
    metodo_extracao: 'REST_API',
  },
  {
    id: 'eu-pesticides-active-substances',
    entidade: 'Comissão Europeia - DG SANTE (EU Pesticides Database - Active Substances)',
    urls: [
      'https://ec.europa.eu/food/plant/pesticides/eu-pesticides-database/start/screen/active-substances',
      'https://api.datalake.sante.service.ec.europa.eu/eu-pesticides-database/active-substances',
    ],
    licenca: 'CC-BY 4.0 (European Commission Reuse Notice)',
    texto_atribuicao:
      '© European Union, Comissão Europeia — DG SANTE (EU Pesticides Database: Substâncias Ativas), reutilizado ao abrigo da licença CC-BY 4.0.',
    frequencia_sincronizacao_cron: '15 4 * * *',
    metodo_extracao: 'REST_API',
  },
  {
    id: 'eu-pesticides-emergency-auth',
    entidade: 'Comissão Europeia - DG SANTE (EU Pesticides Database - Emergency Authorisations)',
    urls: [
      'https://ec.europa.eu/food/plant/pesticides/eu-pesticides-database/start/screen/emergency-authorisations',
    ],
    licenca: 'CC-BY 4.0 (European Commission Reuse Notice)',
    texto_atribuicao:
      '© European Union, Comissão Europeia — DG SANTE (EU Pesticides Database: Autorizações de Emergência Art. 53.º), licença CC-BY 4.0.',
    frequencia_sincronizacao_cron: '30 4 * * *',
    metodo_extracao: 'EXCEL_PARSING',
  },
  {
    id: 'efsa-openfoodtox',
    entidade: 'EFSA - European Food Safety Authority (OpenFoodTox 3.0)',
    urls: [
      'https://www.efsa.europa.eu/en/data-report/chemical-hazards-database-openfoodtox',
      'https://zenodo.org/communities/efsa-kj/',
    ],
    licenca: 'CC-BY 4.0',
    texto_atribuicao:
      'Fonte: EFSA OpenFoodTox 3.0 (European Food Safety Authority), disponibilizado sob licença CC-BY 4.0.',
    frequencia_sincronizacao_cron: '0 5 * * 0',
    metodo_extracao: 'EXCEL_PARSING',
  },
  {
    id: 'eppo-gdapi',
    entidade: 'EPPO - European and Mediterranean Plant Protection Organization',
    urls: [
      'https://gd.eppo.int/',
      'https://api.eppo.int/gd/v2',
    ],
    licenca: 'Open Data Etalab 2.0 / EPPO Data Services Terms',
    texto_atribuicao:
      'Fonte: EPPO Global Database & EPPO Data Services (Organização Europeia e Mediterrânica de Proteção das Plantas).',
    frequencia_sincronizacao_cron: '0 2 * * 1',
    metodo_extracao: 'REST_API',
  },
  {
    id: 'pes-stewardship',
    entidade: 'PES - Pesticide Environmental Stewardship (NC State / USDA)',
    urls: ['https://pesticidestewardship.org/'],
    licenca: 'Uso Educativo e Técnico com Atribuição Obrigatória',
    texto_atribuicao:
      'Fonte: Pesticide Environmental Stewardship (PES), conteúdo técnico de boas práticas de mitigação e calibração.',
    frequencia_sincronizacao_cron: '0 6 1 * *',
    metodo_extracao: 'SEMANTIC_SCRAPING',
  },
  {
    id: 'agriguide-reference',
    entidade: 'AgriGuide - Reference Agronomy & Crop Protection Knowledge Base',
    urls: ['https://www.agriguide.org/'],
    licenca: 'Termos de Utilização AgriGuide (Atribuição Obrigatória)',
    texto_atribuicao:
      'Fonte: AgriGuide — Referencial técnico agronómico e de proteção das culturas (atribuição obrigatória).',
    frequencia_sincronizacao_cron: '30 6 1 * *',
    metodo_extracao: 'SEMANTIC_SCRAPING',
  },
];

/**
 * Repositório canónico validado em tempo de arranque de módulo.
 */
export const DATA_SOURCES_CONFIG: readonly DataSourceConfig[] = Object.freeze(
  DataSourcesRegistrySchema.parse(RAW_DATA_SOURCES),
);

/**
 * Obtém a configuração canónica de uma fonte oficial pelo seu identificador único.
 */
export function getDataSourceById(id: string): DataSourceConfig | undefined {
  return DATA_SOURCES_CONFIG.find((source) => source.id === id);
}
