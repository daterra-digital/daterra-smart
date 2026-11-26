import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { PppDatabaseRepository } from '../database/ppp-database.repository.ts';
import { avaliarProdutoParaCultura } from '../database/ppp-query-engine.service.ts';
import {
  carregarCatalogoPppOffline,
  DexiePppKeyValueStore,
  guardarCatalogoPppOffline,
} from '../database/ppp-dexie.store.ts';

function seedRepoForDexie(): PppDatabaseRepository {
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
    duracao_ms: 14,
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
    duracao_ms: 11,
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
        descricao_curta: 'Manter pH acima de 6,0.',
        conteudo_markdown: 'Não acidificar caldas com cobre.',
        tags: ['COBRE', 'CALDA'],
      },
    ],
    regras_mitigacao: [],
  });

  return repo;
}

describe('PPP Dexie Store — Persistência IndexedDB Offline-First (Tarefa 6.1)', () => {
  it('1. Persiste em IndexedDB (fake-indexeddb) e recarrega noutra instância preservando Date e regras agronómicas', async () => {
    const sharedIdb = new IDBFactory();
    const dbName = 'daterra-ppp-test-db';

    const writerStore = new DexiePppKeyValueStore({
      dbName,
      indexedDB: sharedIdb,
      IDBKeyRange,
    });
    const readerStore = new DexiePppKeyValueStore({
      dbName,
      indexedDB: sharedIdb,
      IDBKeyRange,
    });

    try {
      const originalRepo = seedRepoForDexie();
      await guardarCatalogoPppOffline(originalRepo, writerStore);
      await writerStore.close();

      const loadedRepo = await carregarCatalogoPppOffline(readerStore);
      assert.ok(loadedRepo);

      const lmrs = loadedRepo.getLmrsByCasAndEppo('1332-40-7', 'VITVI');
      assert.equal(lmrs.length, 1);
      assert.ok(lmrs[0].data_entrada_vigor instanceof Date);
      assert.equal(loadedRepo.getAtribuicoesLegaisAtivas().length, 2);

      const parecer = avaliarProdutoParaCultura(loadedRepo, {
        apv_acm: 'APV 3942',
        eppo_code: 'VITVI',
        ph_calda_alvo: 5.2,
        data_avaliacao: new Date('2026-11-22T12:00:00.000Z'),
      });

      assert.equal(parecer.nivel_risco_global, 'CRITICO');
      assert.ok(parecer.alertas.some((a) => a.codigo === 'EXCECAO_CUPRICA_PH'));
      assert.equal(parecer.avaliacoes_substancias[0].lmr_vigente?.lmr_mg_kg, 2.0);
    } finally {
      await readerStore.close();
    }
  });

  it('2. Devolve null quando a base IndexedDB ainda não contém snapshot PPP', async () => {
    const emptyStore = new DexiePppKeyValueStore({
      dbName: 'daterra-ppp-empty-db',
      indexedDB: new IDBFactory(),
      IDBKeyRange,
    });

    try {
      const result = await carregarCatalogoPppOffline(emptyStore);
      assert.equal(result, null);
    } finally {
      await emptyStore.close();
    }
  });
});
