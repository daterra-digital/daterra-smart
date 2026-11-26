import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ColecaoStewardshipSchema,
  ConteudoMicroLearningSchema,
  EtapaOperacionalSchema,
  RegraMitigacaoPesSchema,
} from '../models/stewardship-learning.schema.ts';

describe('MDM Stewardship & Micro-learning PES (Tarefa 2.3)', () => {
  it('1. Valida uma coleção JSONB completa com pílula de triplo enxaguamento e regra PES', () => {
    const pilulaValida = {
      id_pilula: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      titulo: 'Triplo Enxaguamento de Embalagens',
      descricao_curta:
        'Procedimento obrigatório de lavagem para embalagens vazias antes da entrega na rede Valorfito.',
      conteudo_markdown:
        '### Passos do Triplo Enxaguamento\n1. Esvaziar totalmente para o depósito.\n2. Encher 1/4 com água limpa e agitar 30s.\n3. Repetir 3 vezes.',
      tags: ['LAVAGEM', 'VALORFITO', 'SEGURANCA'],
    };

    const regraValida = {
      etapa: 'LAVAGEM_TRIPLO_ENXAGUAMENTO' as const,
      condicao_disparo: 'Embalagem vazia de produto fitofarmacêutico líquido',
      acao_recomendada:
        'Efetuar triplo enxaguamento diretamente para o depósito do pulverizador com a calda e inutilizar a embalagem.',
      link_referencia_pes: 'https://pesticidestewardship.org/rinsing-containers/',
    };

    assert.equal(EtapaOperacionalSchema.safeParse(regraValida.etapa).success, true);
    assert.equal(ConteudoMicroLearningSchema.safeParse(pilulaValida).success, true);
    assert.equal(RegraMitigacaoPesSchema.safeParse(regraValida).success, true);

    const colecao = ColecaoStewardshipSchema.safeParse({
      pilulas: [pilulaValida],
      regras_mitigacao: [regraValida],
    });
    assert.equal(colecao.success, true);
  });

  it('2. Rejeita descrição curta acima de 120 caracteres e UUID inválido na pílula', () => {
    const descricaoLonga = 'A'.repeat(121);
    const parsedLonga = ConteudoMicroLearningSchema.safeParse({
      id_pilula: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      titulo: 'Calibração de Bicos',
      descricao_curta: descricaoLonga,
      conteudo_markdown: 'Texto técnico',
      tags: ['CALIBRACAO'],
    });
    assert.equal(parsedLonga.success, false);

    const parsedUuidInvalido = ConteudoMicroLearningSchema.safeParse({
      id_pilula: 'id-nao-uuid',
      titulo: 'Calibração de Bicos',
      descricao_curta: 'Resumo válido abaixo de 120 caracteres.',
      conteudo_markdown: 'Texto técnico',
      tags: ['CALIBRACAO'],
    });
    assert.equal(parsedUuidInvalido.success, false);
  });

  it('3. Rejeita URL inválido e etapa operacional desconhecida na regra PES', () => {
    const urlInvalido = RegraMitigacaoPesSchema.safeParse({
      etapa: 'APLICACAO',
      condicao_disparo: 'Vento > 15 km/h',
      acao_recomendada: 'Suspender a pulverização para evitar deriva.',
      link_referencia_pes: 'pesticidestewardship-sem-protocolo',
    });
    assert.equal(urlInvalido.success, false);

    const etapaInvalida = RegraMitigacaoPesSchema.safeParse({
      etapa: 'TRANSPORTE_NAO_DEFINIDO',
      condicao_disparo: 'Vento > 15 km/h',
      acao_recomendada: 'Suspender a pulverização.',
      link_referencia_pes: 'https://pesticidestewardship.org/drift/',
    });
    assert.equal(etapaInvalida.success, false);
  });
});
