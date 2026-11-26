import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { DexiePppKeyValueStore } from '../database/ppp-dexie.store.ts';
import { avaliarProdutoParaCultura } from '../database/ppp-query-engine.service.ts';
import {
  inicializarCatalogoPppOffline,
  sincronizarDadosPppOffline,
} from '../database/ppp-sync.service.ts';
import { executarPipelineEtl } from '../etl/etl-orchestrator.service.ts';
import { EfsaOpenFoodToxExtractor } from '../etl/extractors/efsa-openfoodtox.extractor.ts';
import { EuPesticidesMrlExtractor } from '../etl/extractors/eu-pesticides-mrl.extractor.ts';

describe('PPP Sync Service — Inicialização & Sincronização Offline-First (Tarefa 6.2)', () => {
  it('1. Executa ciclo ponta-a-ponta: seed inicial, preservação offline, sync ETL e parecer técnico', async () => {
    const sharedIdb = new IDBFactory();
    const store = new DexiePppKeyValueStore({
      dbName: 'daterra-ppp-sync-test-db',
      indexedDB: sharedIdb,
      IDBKeyRange,
    });
    const originalFetch = globalThis.fetch;

    try {
      const repo1 = await inicializarCatalogoPppOffline({
        store,
        seedInicial: {
          produtos: [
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
          ],
        },
      });
      assert.equal(repo1.getAllProdutos().length, 1);

      const repo2 = await inicializarCatalogoPppOffline({
        store,
        seedInicial: {
          produtos: [
            {
              apv_acm: 'ACM 9999',
              nome_comercial: 'Outro Produto Que Nao Deve Sobrescrever',
              substancias_ativas: [
                {
                  substancia: {
                    id_interno: '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',
                    nome_comum_iso: 'Enxofre',
                    cas_number: '7704-34-9',
                    estado_aprovacao_ue: 'APROVADA',
                  },
                  concentracao: 800,
                  unidade_concentracao: 'g/L',
                },
              ],
            },
          ],
        },
      });
      assert.equal(repo2.getAllProdutos().length, 1);
      assert.equal(repo2.getAllProdutos()[0].apv_acm, 'APV 3942');

      const mrlPayload = [
        {
          casNumber: '1332-40-7',
          eppoCode: 'VITVI',
          mrlValue: '2.0*',
          entryIntoForce: '2026-06-01T00:00:00.000Z',
        },
      ];
      const efsaTsv = [
        'cas_number\tadi\tarfd\taoel\tapis_tox_ld50\tindice_gus',
        '1332-40-7\t0.15\t0.20\t0.08\t> 100\t-0.45',
      ].join('\n');

      globalThis.fetch = (async (input: string | URL | Request) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('eu-pesticides-database')) {
          return new Response(JSON.stringify(mrlPayload), { status: 200 });
        }
        return new Response(new TextEncoder().encode(efsaTsv), { status: 200 });
      }) as typeof fetch;

      const retryCfg = { maxRetries: 1, baseDelayMs: 1 };
      const lmrEnv = await executarPipelineEtl(new EuPesticidesMrlExtractor(retryCfg));
      const efsaEnv = await executarPipelineEtl(new EfsaOpenFoodToxExtractor(retryCfg));

      const { repo, resumo } = await sincronizarDadosPppOffline(
        {
          lmrEnvelopes: [lmrEnv],
          ecotoxicologiaEnvelopes: [efsaEnv],
        },
        store,
      );

      assert.equal(resumo.total_produtos, 1);
      assert.equal(resumo.total_lmrs, 1);
      assert.equal(resumo.total_ecotoxicologia, 1);
      assert.equal(resumo.total_atribuicoes_legais, 2);

      const parecer = avaliarProdutoParaCultura(repo, {
        apv_acm: 'APV 3942',
        eppo_code: 'VITVI',
        ph_calda_alvo: 5.2,
        data_avaliacao: new Date('2026-11-22T12:00:00.000Z'),
      });

      assert.equal(parecer.nivel_risco_global, 'CRITICO');
      assert.ok(parecer.alertas.some((a) => a.codigo === 'EXCECAO_CUPRICA_PH'));
      assert.equal(parecer.avaliacoes_substancias[0].lmr_vigente?.lmr_mg_kg, 2.0);
    } finally {
      globalThis.fetch = originalFetch;
      await store.close();
    }
  });
});
