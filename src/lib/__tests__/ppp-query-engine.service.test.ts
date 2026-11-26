import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PppDatabaseRepository } from '../database/ppp-database.repository.ts';
import { avaliarProdutoParaCultura } from '../database/ppp-query-engine.service.ts';

function seedRepository(): PppDatabaseRepository {
  const repo = new PppDatabaseRepository();

  repo.upsertProdutos([
    {
      apv_acm: 'APV 3942',
      nome_comercial: 'Fungicida Protetor 50 WP',
      substancias_ativas: [
        {
          substancia: {
            id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
            nome_comum_iso: 'Oxicloreto de cobre',
            cas_number: '1332-40-7',
            estado_aprovacao_ue: 'CANDIDATA_SUBSTITUICAO',
          },
          concentracao: 500,
          unidade_concentracao: 'g/kg',
        },
      ],
    },
  ]);

  repo.ingestLmrEnvelope({
    source_id: 'eu-pesticides-mrl',
    status: 'SUCESSO',
    executado_em: '2026-11-22T10:00:00.000Z',
    duracao_ms: 10,
    registos_validos: 2,
    registos_quarentena: 0,
    dados: [
      {
        cas_number: '1332-40-7',
        eppo_code: 'VITVI',
        lmr_mg_kg: 5.0,
        data_entrada_vigor: new Date('2025-01-01T00:00:00.000Z'),
      },
      {
        cas_number: '1332-40-7',
        eppo_code: 'VITVI',
        lmr_mg_kg: 2.0,
        data_entrada_vigor: new Date('2026-06-01T00:00:00.000Z'),
      },
    ],
    atribuicao_legal: {
      texto_atribuicao: 'Comissão Europeia — DG SANTE (CC-BY 4.0)',
      referencia_apa: null,
    },
  });

  repo.ingestEcotoxicologiaEnvelope({
    source_id: 'efsa-openfoodtox',
    status: 'SUCESSO',
    executado_em: '2026-11-22T10:05:00.000Z',
    duracao_ms: 12,
    registos_validos: 1,
    registos_quarentena: 0,
    dados: [
      {
        cas_number: '1332-40-7',
        adi: 0.15,
        arfd: 0.2,
        aoel: 0.08,
        apis_tox_ld50: 12.1,
        indice_gus: -0.45,
      },
    ],
    atribuicao_legal: {
      texto_atribuicao: 'EFSA OpenFoodTox 3.0 (CC-BY 4.0)',
      referencia_apa: null,
    },
  });

  return repo;
}

describe('PPP Query Engine — Avaliação Agronómica Offline-First (Tarefa 4.2)', () => {
  it('1. Dispara BLOQUEIO na Exceção Cúprica (pH 5.2) via CAS 1332-40-7, seleciona LMR vigente e anexa disclaimer', () => {
    const repo = seedRepository();
    const parecer = avaliarProdutoParaCultura(repo, {
      apv_acm: 'APV 3942',
      eppo_code: 'vitvi',
      ph_calda_alvo: 5.2,
      data_avaliacao: new Date('2026-11-22T12:00:00.000Z'),
    });

    assert.equal(parecer.eppo_code, 'VITVI');
    assert.equal(parecer.nivel_risco_global, 'CRITICO');
    assert.ok(parecer.disclaimer_legal.includes('RISCO CRÍTICO'));
    assert.equal(parecer.atribuicoes_legais.length, 2);

    const bloqueio = parecer.alertas.find(
      (a) => a.codigo === 'EXCECAO_CUPRICA_PH',
    );
    assert.ok(bloqueio);
    assert.equal(bloqueio.severidade, 'BLOQUEIO');

    const sub = parecer.avaliacoes_substancias[0];
    assert.ok(sub.lmr_vigente);
    assert.equal(sub.lmr_vigente.lmr_mg_kg, 2.0);
    assert.equal(sub.classificacao_abelhas, 'BAIXA');
    assert.equal(sub.classificacao_lixiviacao, 'BAIXO');
  });

  it('2. Permite pH 6.5 em calda cúprica sem emitir bloqueio e devolve parecer válido', () => {
    const repo = seedRepository();
    const parecer = avaliarProdutoParaCultura(repo, {
      apv_acm: 'APV 3942',
      eppo_code: 'VITVI',
      ph_calda_alvo: 6.5,
      data_avaliacao: new Date('2026-11-22T12:00:00.000Z'),
    });

    assert.equal(parecer.alertas.length, 0);
    assert.equal(parecer.nivel_risco_global, 'BAIXO');
    assert.ok(parecer.disclaimer_legal.includes('Rótulo Oficial'));
  });
});
