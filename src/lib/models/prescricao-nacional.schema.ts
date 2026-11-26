import { z } from 'zod';
import { ApvAcmSchema, EppoCodeSchema } from './identidade-core.schema.ts';

export const FaseOperacionalEpiSchema = z.enum([
  'PREPARACAO',
  'APLICACAO',
  'LIMPEZA',
  'REENTRADA',
]);

export type FaseOperacionalEpi = z.infer<typeof FaseOperacionalEpiSchema>;

/**
 * Dicionário acessório de Equipamentos de Proteção Individual (EPI) por fase operacional.
 */
export const DefinicaoEpiSchema = z.object({
  codigo_epi: z.string().trim().min(1, 'O código do EPI é obrigatório.'),
  nome_curto: z.string().trim().min(1, 'O nome curto do EPI é obrigatório.'),
  fase_operacional: FaseOperacionalEpiSchema,
  descricao_detalhada: z
    .string()
    .trim()
    .min(1, 'A descrição detalhada do EPI é obrigatória.'),
});

export type DefinicaoEpi = z.infer<typeof DefinicaoEpiSchema>;

/**
 * Prescrição regulamentar de uso indexada obrigatoriamente por Estado-Membro (ex.: PT, ES).
 */
export const PrescricaoNacionalSchema = z.object({
  estado_membro: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'O Estado-Membro deve usar código ISO de 2 letras (ex.: PT, ES).'),
  apv_acm: ApvAcmSchema,
  eppo_cultura: EppoCodeSchema,
  eppo_inimigo: EppoCodeSchema,
  dose_autorizada: z
    .string()
    .trim()
    .min(1, 'A dose autorizada é obrigatória (ex.: 2,5 kg/ha).'),
  nota_validade_pais_3d: z
    .string()
    .trim()
    .min(10, 'A nota de validade/adoção de LWA/TRV no Estado-Membro é obrigatória.'),
  max_aplicacoes: z.number().int().positive(),
  intervalo_minimo_dias: z.number().int().nonnegative(),
  estadios_bbch: z.string().trim().min(1),
  intervalo_seguranca_dias: z.number().int().nonnegative(),
  intervalo_reentrada_horas: z.number().nonnegative(),
  zona_tampao_spe3_metros: z.number().nonnegative(),
  restricao_abelhas_spe8: z.string().trim().min(1),
  codigos_epi: z.array(z.string().trim().min(1)).min(1),
});

export type PrescricaoNacional = z.infer<typeof PrescricaoNacionalSchema>;
