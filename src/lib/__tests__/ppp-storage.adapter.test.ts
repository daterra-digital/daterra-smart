import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PppDatabaseRepository } from '../database/ppp-database.repository.ts';
import { avaliarProdutoParaCultura } from '../database/ppp-query-engine.service.ts';
import {
  carregarRepositorioDoStore,
  hidratarRepositorioPpp,
  salvarRepositorioNoStore,
  type IPppKeyValueStore,
  type PppDatabaseSnapshot,
} from '../database/ppp-storage.adapter.ts';

function createInMemoryStore(): IPppKeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: async (key: string) => map.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

function seedPopulatedRepo(): PppDatabaseRepository {
  const repo = new PppDatabaseRepository();

  repo.upsertProdutos([
    {
      apv_acm: 'APV 3942',
      nome_comercial: 'Cobre DATERRA 50 WP',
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
    duracao_ms: 15,
    registos_validos: 1,
    registos_quarentena: 0,
    dados: [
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

  repo.upsertStewardship({
    pilulas: [
      {
        id_pilula: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
        titulo: 'pH de Caldas Cúpricas',
        descricao_curta: 'Manter pH acima de 6,0 para evitar fitotoxicidade.',
        conteudo_markdown: 'Não acidificar caldas com cobre.',
        tags: ['COBRE', 'CALDA'],
      },
    ],
    regras_mitigacao: [],
  });

  return repo;
}

describe('PPP Storage Adapter — Serialização & Hidratação Offline-First (Tarefa 5.1)', () => {
  it('1. Persiste e hidrata repositório preservando Date dos LMRs, auditoria e motor de consulta', async () => {
    const store = createInMemoryStore();
    const originalRepo = seedPopulatedRepo();

    await salvarRepositorioNoStore(originalRepo, store);
    const hydratedRepo = await carregarRepositorioDoStore(store);

    assert.ok(hydratedRepo);
    const lmrs = hydratedRepo.getLmrsByCasAndEppo('1332-40-7', 'VITVI');
    assert.equal(lmrs.length, 1);
    assert.ok(lmrs[0].data_entrada_vigor instanceof Date);

    assert.equal(hydratedRepo.getHistoricoIngestao().length, 2);
    assert.equal(hydratedRepo.getAtribuicoesLegaisAtivas().length, 2);
    assert.equal(hydratedRepo.getStewardship().pilulas.length, 1);

    const parecer = avaliarProdutoParaCultura(hydratedRepo, {
      apv_acm: 'APV 3942',
      eppo_code: 'VITVI',
      ph_calda_alvo: 5.2,
      data_avaliacao: new Date('2026-11-22T12:00:00.000Z'),
    });

    assert.equal(parecer.nivel_risco_global, 'CRITICO');
    assert.ok(parecer.alertas.some((a) => a.codigo === 'EXCECAO_CUPRICA_PH'));
    assert.equal(parecer.avaliacoes_substancias[0].lmr_vigente?.lmr_mg_kg, 2.0);
  });

  it('2. Devolve null se o store estiver vazio e rejeita schema_version incompatível', async () => {
    const store = createInMemoryStore();
    const empty = await carregarRepositorioDoStore(store);
    assert.equal(empty, null);

    const badSnapshot = {
      schema_version: 99,
    } as unknown as PppDatabaseSnapshot;

    assert.throws(
      () => hidratarRepositorioPpp(badSnapshot),
      /Versão de snapshot PPP não suportada/,
    );
  });
});
