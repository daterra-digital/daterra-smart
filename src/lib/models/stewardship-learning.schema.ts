import { z } from 'zod';

/**
 * Etapas operacionais canónicas de boas práticas (Pesticide Environmental Stewardship).
 */
export const EtapaOperacionalSchema = z.enum([
  'CALIBRACAO',
  'MISTURA',
  'APLICACAO',
  'LAVAGEM_TRIPLO_ENXAGUAMENTO',
  'ARMAZENAMENTO',
]);

export type EtapaOperacional = z.infer<typeof EtapaOperacionalSchema>;

/**
 * Pílula de conhecimento estruturada para o modal [Guia] da PWA e integração LTI Moodle.
 */
export const ConteudoMicroLearningSchema = z.object({
  id_pilula: z.uuid({
    message: 'O id_pilula deve ser um UUID válido.',
  }),
  titulo: z.string().trim().min(1, 'O título da pílula de conhecimento é obrigatório.'),
  descricao_curta: z
    .string()
    .trim()
    .min(1, 'A descrição curta é obrigatória.')
    .max(120, 'A descrição curta não pode exceder 120 caracteres.'),
  conteudo_markdown: z
    .string()
    .trim()
    .min(1, 'O conteúdo em Markdown é obrigatório.'),
  tags: z
    .array(z.string().trim().min(1, 'Cada tag deve ser não vazia.'))
    .min(1, 'Deve indicar pelo menos uma tag de classificação.'),
});

export type ConteudoMicroLearning = z.infer<typeof ConteudoMicroLearningSchema>;

/**
 * Regra lógica de mitigação ambiental extraída do portal PES.
 */
export const RegraMitigacaoPesSchema = z.object({
  etapa: EtapaOperacionalSchema,
  condicao_disparo: z
    .string()
    .trim()
    .min(1, 'A condição de disparo da regra é obrigatória.'),
  acao_recomendada: z
    .string()
    .trim()
    .min(1, 'A ação recomendada de mitigação é obrigatória.'),
  link_referencia_pes: z
    .string()
    .trim()
    .url('O link de referência PES deve ser um URL válido.'),
});

export type RegraMitigacaoPes = z.infer<typeof RegraMitigacaoPesSchema>;

/**
 * Coleção JSONB canónica de Stewardship e Micro-learning para API B2B, PWA e Moodle LTI.
 */
export const ColecaoStewardshipSchema = z.object({
  pilulas: z.array(ConteudoMicroLearningSchema),
  regras_mitigacao: z.array(RegraMitigacaoPesSchema),
});

export type ColecaoStewardship = z.infer<typeof ColecaoStewardshipSchema>;
