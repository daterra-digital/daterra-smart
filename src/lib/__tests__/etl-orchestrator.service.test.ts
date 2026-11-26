import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  executarLotePipelines,
  executarPipelineEtl,
} from '../etl/etl-orchestrator.service.ts';
import { EuPesticidesMrlExtractor } from '../etl/extractors/eu-pesticides-mrl.extractor.ts';
import { EfsaOpenFoodToxExtractor } from '../etl/extractors/efsa-openfoodtox.extractor.ts';

describe('ETL Orchestrator Service — Auditoria & Atribuição Legal (Tarefa 3.4)', () => {
  it('1. Devolve status PARCIAL com quarentena e atribuição legal da Comissão Europeia', async () => {
    const originalFetch = globalThis.fetch;

    const rawPayload = [
      {
        casNumber: '1332-40-7',
        eppoCode: 'VITVI',
        mrlValue: '0.01*',
        entryIntoForce: '2026-01-15T00:00:00.000Z',
      },
      {
        casNumber: 'CAS-INVALIDO',
        eppoCode: 'VITVI',
        mrlValue: '0.10',
        entryIntoForce: '2026-01-15T00:00:00.000Z',
      },
    ];

    globalThis.fetch = (async () =>
      new Response(JSON.stringify(rawPayload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

    try {
      const extractor = new EuPesticidesMrlExtractor({
        maxRetries: 1,
        baseDelayMs: 1,
      });
      const envelope = await executarPipelineEtl(extractor);

      assert.equal(envelope.source_id, 'eu-pesticides-mrl');
      assert.equal(envelope.status, 'PARCIAL');
      assert.equal(envelope.registos_validos, 1);
      assert.equal(envelope.registos_quarentena, 1);
      assert.equal(envelope.dados.length, 1);
      assert.ok(envelope.duracao_ms >= 0);
      assert.ok(!Number.isNaN(Date.parse(envelope.executado_em)));
      assert.ok(
        envelope.atribuicao_legal.texto_atribuicao?.includes('Comissão Europeia'),
      );
      assert.ok(
        envelope.atribuicao_legal.referencia_apa?.includes('Comissão Europeia'),
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('2. Isola falha HTTP 404 num extrator sem impedir o sucesso do extrator seguinte em executarLotePipelines', async () => {
    const originalFetch = globalThis.fetch;

    const validEfsaTsv = [
      'cas_number\tadi\tarfd\taoel\tapis_tox_ld50\tindice_gus',
      '1332-40-7\t0.15\t0.20\t0.08\t> 100\t-0.45',
    ].join('\n');

    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('eu-pesticides-database')) {
        return new Response('Not Found', {
          status: 404,
          statusText: 'Not Found',
        });
      }
      return new Response(new TextEncoder().encode(validEfsaTsv), {
        status: 200,
        headers: { 'content-type': 'text/tab-separated-values; charset=utf-8' },
      });
    }) as typeof fetch;

    try {
      const retryCfg = { maxRetries: 1, baseDelayMs: 1 };
      const envelopes = await executarLotePipelines([
        new EuPesticidesMrlExtractor(retryCfg),
        new EfsaOpenFoodToxExtractor(retryCfg),
      ]);

      assert.equal(envelopes.length, 2);

      const primeiro = envelopes[0];
      assert.equal(primeiro.source_id, 'eu-pesticides-mrl');
      assert.equal(primeiro.status, 'FALHA');
      assert.equal(primeiro.registos_validos, 0);
      assert.equal(primeiro.dados.length, 0);
      assert.ok(primeiro.erro?.includes('404 Not Found'));

      const segundo = envelopes[1];
      assert.equal(segundo.source_id, 'efsa-openfoodtox');
      assert.equal(segundo.status, 'SUCESSO');
      assert.equal(segundo.registos_validos, 1);
      assert.equal(segundo.registos_quarentena, 0);
      assert.ok(segundo.atribuicao_legal.texto_atribuicao?.includes('EFSA'));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
