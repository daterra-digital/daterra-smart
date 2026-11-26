import { z } from 'zod';

/**
 * Código EPPO (Organização Europeia e Mediterrânica de Proteção das Plantas):
 * 5 a 6 letras maiúsculas (ex.: "VITVI", "PLASVI").
 */
export const EppoCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Z]{5,6}$/, 'O código EPPO deve conter exatamente 5 a 6 letras maiúsculas.');

export type EppoCode = z.infer<typeof EppoCodeSchema>;

/**
 * Número de registo CAS (Chemical Abstracts Service), ex.: "1332-40-7".
 */
export const CasNumberSchema = z
  .string()
  .trim()
  .regex(/^\d{2,7}-\d{2}-\d$/, 'O número CAS deve seguir o formato NNNNNNN-NN-N (ex.: 1332-40-7).');

export type CasNumber = z.infer<typeof CasNumberSchema>;

/**
 * Registo oficial SIFITO português (APV / ACM / número de autorização).
 */
export const ApvAcmSchema = z
  .string()
  .trim()
  .min(1, 'O identificador SIFITO (APV/ACM) é obrigatório.');

export type ApvAcm = z.infer<typeof ApvAcmSchema>;

/**
 * Identificador UUID v4 para interoperabilidade com o e-Label europeu (AgriGuide).
 */
export const AgriguideUuidSchema = z.uuid({
  version: 'v4',
  message: 'O AgriGuide UUID deve ser um UUID v4 válido.',
});

export type AgriguideUuid = z.infer<typeof AgriguideUuidSchema>;

export const EstadoAprovacaoUeSchema = z.enum([
  'APROVADA',
  'NAO_APROVADA',
  'CANDIDATA_SUBSTITUICAO',
]);

export type EstadoAprovacaoUe = z.infer<typeof EstadoAprovacaoUeSchema>;

/**
 * Entidade canónica de substância ativa no grafo híbrido MDM.
 */
export const SubstanciaAtivaCoreSchema = z.object({
  id_interno: z.uuid({
    version: 'v4',
    message: 'O id_interno da substância ativa deve ser um UUID v4 válido.',
  }),
  nome_comum_iso: z
    .string()
    .trim()
    .min(1, 'O nome comum ISO da substância ativa é obrigatório.'),
  cas_number: CasNumberSchema.nullable().optional(),
  estado_aprovacao_ue: EstadoAprovacaoUeSchema,
});

export type SubstanciaAtivaCore = z.infer<typeof SubstanciaAtivaCoreSchema>;

export const SubstanciaComConcentracaoSchema = z.object({
  substancia: SubstanciaAtivaCoreSchema,
  concentracao: z.number().positive('A concentração deve ser um valor positivo.'),
  unidade_concentracao: z
    .string()
    .trim()
    .min(1, 'A unidade de concentração é obrigatória (ex.: g/L, g/kg).'),
  equivalente_elemento_puro: z
    .number()
    .positive('O equivalente em elemento puro deve ser positivo.')
    .optional(),
  unidade_elemento_puro: z.string().trim().min(1).optional(),
});

export type SubstanciaComConcentracao = z.infer<typeof SubstanciaComConcentracaoSchema>;

export const TipoAutorizacaoSchema = z.enum(['AV', 'APV', 'ACP', 'EXCECIONAL']);
export type TipoAutorizacao = z.infer<typeof TipoAutorizacaoSchema>;

export const MobilidadePlantaSchema = z.enum([
  'CONTACTO',
  'TRANSLAMINAR',
  'SISTEMICO',
  'SISTEMICO_ASCENDENTE',
  'SISTEMICO_DESCENDENTE',
  'SISTEMICO_BIDIRECIONAL',
]);
export type MobilidadePlanta = z.infer<typeof MobilidadePlantaSchema>;

export const NaturezaQuimicaSchema = z.enum([
  'INORGANICO',
  'ORGANICO_SINTESE',
  'BIOLOGICO_MICRORGANISMO',
  'BIOLOGICO_BOTANICO_FEROMONA',
]);
export type NaturezaQuimica = z.infer<typeof NaturezaQuimicaSchema>;

export const FormaAtuacaoAlvoSchema = z.enum([
  'PREVENTIVO',
  'CURATIVO',
  'ERRADICANTE',
  'CONTACTO_INSETO',
  'INGESTAO',
  'INALACAO',
  'SELETIVO',
  'NAO_SELETIVO',
  'PRE_EMERGENCIA',
  'POS_EMERGENCIA',
]);
export type FormaAtuacaoAlvo = z.infer<typeof FormaAtuacaoAlvoSchema>;

export const TipoFormulacaoGifapSchema = z.enum([
  'WP',
  'WG',
  'SP',
  'EC',
  'SC',
  'SL',
  'EW',
  'CS',
  'OD',
]);
export type TipoFormulacaoGifap = z.infer<typeof TipoFormulacaoGifapSchema>;

export const EstadoSifitoSchema = z.enum([
  'EM_VIGOR',
  'CANCELADA_VENDA_PERMITIDA',
  'CANCELADA_USO_PERMITIDO',
  'CANCELADA_INTERDITA',
]);
export type EstadoSifito = z.infer<typeof EstadoSifitoSchema>;

export const DatasAutorizacaoSchema = z.object({
  submissao_dossier: z.string().trim().optional(),
  validade_dossier: z.string().trim().optional(),
  limite_comercializacao: z.string().trim().optional(),
  limite_aplicacao: z.string().trim().optional(),
});
export type DatasAutorizacao = z.infer<typeof DatasAutorizacaoSchema>;

/** Tabela Core `Dimensao_Identidade` ("Rosetta Stone") de produtos fitofarmacêuticos. */
export const DimensaoIdentidadeProdutoSchema = z.object({
  apv_acm: ApvAcmSchema,
  agriguide_uuid: AgriguideUuidSchema.optional(),
  nome_comercial: z.string().trim().min(1, 'O nome comercial do produto fitofarmacêutico é obrigatório.'),
  substancias_ativas: z.array(SubstanciaComConcentracaoSchema).min(1, 'O produto fitofarmacêutico deve declarar pelo menos uma substância ativa.'),
  tipo_autorizacao: TipoAutorizacaoSchema.optional(),
  estado_sifito: EstadoSifitoSchema.optional(),
  tabela_sifito_origem: z.string().trim().min(1).optional(),
  titular: z.string().trim().min(1).optional(),
  ambito_utilizacao: z.string().trim().min(1).optional(),
  datas_autorizacao: DatasAutorizacaoSchema.optional(),
  tipo_formulacao: z.string().trim().min(1).optional(),
  tipo_formulacao_gifap: TipoFormulacaoGifapSchema.optional(),
  natureza_quimica: NaturezaQuimicaSchema.optional(),
  forma_atuacao_alvo: z.array(FormaAtuacaoAlvoSchema).optional(),
  categoria_fitossanitaria: z.string().trim().min(1).optional(),
  grupos_resistencia: z.array(z.string().trim().min(1)).optional(),
  mobilidade_planta: MobilidadePlantaSchema.optional(),
  classificacao_toxicologica: z.string().trim().min(1).optional(),
  pictogramas_clp: z.array(z.string().trim().min(1)).optional(),
  distintivos_complementares: z.array(z.string().trim().min(1)).optional(),
  autorizado_drone_uav: z.boolean().optional(),
});

export type DimensaoIdentidadeProduto = z.infer<typeof DimensaoIdentidadeProdutoSchema>;

/**
 * Resolve o grafo de identidade cruzada devolvendo todos os produtos fitofarmacêuticos
 * que contêm a substância ativa associada ao CAS Number indicado.
 */
export function resolverGrafoIdentidade(produtos: readonly DimensaoIdentidadeProduto[], casNumber: CasNumber): DimensaoIdentidadeProduto[] {
  const parsedCas = CasNumberSchema.safeParse(casNumber);
  if (!parsedCas.success) return [];
  const targetCas = parsedCas.data;
  return produtos.filter((produto) => produto.substancias_ativas.some((item) => item.substancia.cas_number === targetCas));
}
