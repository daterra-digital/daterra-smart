import { z } from 'zod';
import { CasNumberSchema, EppoCodeSchema } from './identidade-core.schema.ts';

export const RiscoResistenciaSchema = z.enum(['BAIXO', 'MEDIO', 'ALTO']);

export type RiscoResistencia = z.infer<typeof RiscoResistenciaSchema>;

/**
 * Classificação de Modo de Ação (FRAC / IRAC / HRAC) para gestão de resistências.
 */
export const ModoAcaoSchema = z.object({
  codigo_moa: z
    .string()
    .trim()
    .min(1, 'O código de modo de ação (FRAC/IRAC/HRAC) é obrigatório.'),
  grupo_quimico: z
    .string()
    .trim()
    .min(1, 'O grupo químico é obrigatório.'),
  risco_resistencia: RiscoResistenciaSchema,
});

export type ModoAcao = z.infer<typeof ModoAcaoSchema>;

const PhCaldaSchema = z
  .number()
  .min(0, 'O pH da calda deve ser igual ou superior a 0.')
  .max(14, 'O pH da calda deve ser igual ou inferior a 14.');

export const FichaExplicativaTecnicaSchema = z.object({
  o_que_e: z.string().trim().min(1),
  porque_importa: z.string().trim().min(1),
  o_que_fazer: z.string().trim().min(1),
});

export type FichaExplicativaTecnica = z.infer<typeof FichaExplicativaTecnicaSchema>;

/**
 * Parâmetros físico-químicos canónicos (AERU / PPDB) para comportamento ambiental e calda.
 */
export const ParametrosFisicoQuimicosSchema = z
  .object({
    cas_number: CasNumberSchema,
    pka: z.number().finite('O pKa deve ser um valor numérico finito.').optional(),
    pka_nota: z.string().trim().min(1).optional(),
    solubilidade_mg_l: z
      .number()
      .nonnegative('A solubilidade em água (mg/L) não pode ser negativa.'),
    dt50_solo_dias: z
      .number()
      .nonnegative('O DT50 no solo (dias) não pode ser negativo.'),
    ph_ideal_min: PhCaldaSchema.optional(),
    ph_ideal_max: PhCaldaSchema.optional(),
    log_kow: z.number().finite().optional(),
    koc: z.number().nonnegative().optional(),
    hidrolise_alcalina_alerta: z.boolean().optional(),
    resistencia_chuva_horas: z.number().nonnegative().optional(),
    resistencia_chuva_classe: z.string().trim().min(1).optional(),
    ficha_explicativa: FichaExplicativaTecnicaSchema.optional(),
  })
  .refine(
    (data) =>
      data.ph_ideal_min === undefined ||
      data.ph_ideal_max === undefined ||
      data.ph_ideal_min <= data.ph_ideal_max,
    {
      message: 'O pH ideal mínimo não pode ser superior ao pH ideal máximo.',
      path: ['ph_ideal_min'],
    },
  );

export type ParametrosFisicoQuimicos = z.infer<typeof ParametrosFisicoQuimicosSchema>;

/**
 * Dados toxicológicos e ecotoxicológicos canónicos (EFSA OpenFoodTox 3.0).
 * Nota: `indice_gus` pode assumir valores negativos em substâncias de muito baixa lixiviação.
 */
export const EcotoxicologiaEfsaSchema = z.object({
  cas_number: CasNumberSchema,
  adi: z.number().nonnegative('A ADI (mg/kg pc/dia) não pode ser negativa.'),
  arfd: z.number().nonnegative('A ARfD (mg/kg pc) não pode ser negativa.'),
  aoel: z.number().nonnegative('O AOEL (mg/kg pc/dia) não pode ser negativo.'),
  apis_tox_ld50: z
    .number()
    .nonnegative('A toxicidade aguda para abelhas (LD50) não pode ser negativa.'),
  indice_gus: z.number().finite('O índice GUS deve ser um número finito.'),
  ecotox_aquatica_lc50_mg_l: z.number().nonnegative().optional(),
  impacto_auxiliares: z.string().trim().min(1).optional(),
  ficha_explicativa: FichaExplicativaTecnicaSchema.optional(),
});

export type EcotoxicologiaEfsa = z.infer<typeof EcotoxicologiaEfsaSchema>;

/**
 * Limite Máximo de Resíduos comunitário (EU Pesticides Database - MRLs).
 */
export const LmrComunitarioSchema = z.object({
  cas_number: CasNumberSchema,
  eppo_code: EppoCodeSchema,
  lmr_mg_kg: z
    .number()
    .nonnegative('O Limite Máximo de Resíduos (mg/kg) não pode ser negativo.'),
  data_entrada_vigor: z.date(),
});

export type LmrComunitario = z.infer<typeof LmrComunitarioSchema>;
