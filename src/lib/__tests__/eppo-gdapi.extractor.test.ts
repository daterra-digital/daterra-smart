import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EppoGdapiExtractor } from '../etl/extractors/eppo-gdapi.extractor.ts';
import { executarPipelineEtl } from '../etl/etl-orchestrator.service.ts';

describe('ETL EPPO Data Services API v2 Extractor (Etapa 2)', () => {
  it('1. Envia X-Api-Key para api.eppo.int/gd/v2/taxons/list, normaliza códigos e integra com executarPipelineEtl', async () => {
    const originalFetch = globalThis.fetch;
    let capturedApiKey: string | null = null;
    let capturedUrl = '';

    const rawListPayload = [
      {
        eppocode: 'vitvi',
        prefname: 'Vitis vinifera',
        ptname: 'Videira',
        datatype: 'PFL',
        is_active: true,
      },
      {
        eppocode: 'plasvi',
        prefname: 'Plasmopara viticola',
        datatype: 'GAF',
        is_active: true,
      },
      {
        eppocode: '12',
        prefname: 'Inválido',
        datatype: 'PFL',
        is_active: false,
      },
    ];

    globalThis.fetch = (async (
      input: string | URL | Request,
      init?: RequestInit,
    ) => {
      capturedUrl = typeof input === 'string' ? input : input.toString();
      const headers = new Headers(init?.headers);
      capturedApiKey = headers.get('X-Api-Key');

      return new Response(JSON.stringify(rawListPayload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    try {
      const extractor = new EppoGdapiExtractor({
        apiToken: 'eppo-v2-secret-test',
        resiliencia: { maxRetries: 1, baseDelayMs: 1 },
      });

      const envelope = await executarPipelineEtl(extractor);

      assert.equal(capturedUrl, 'https://api.eppo.int/gd/v2/taxons/list');
      assert.equal(capturedApiKey, 'eppo-v2-secret-test');
      assert.equal(envelope.source_id, 'eppo-gdapi');
      assert.equal(envelope.status, 'PARCIAL');
      assert.equal(envelope.registos_validos, 2);
      assert.equal(envelope.registos_quarentena, 1);
      assert.equal(envelope.dados[0].eppo_code, 'VITVI');
      assert.equal(envelope.dados[0].categoria, 'CULTURA');
      assert.equal(envelope.dados[1].eppo_code, 'PLASVI');
      assert.equal(envelope.dados[1].categoria, 'PRAGA_DOENCA');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('2. Aceita objeto único de /taxons/taxon/VITVI/overview da EPPO v2', async () => {
    const originalFetch = globalThis.fetch;
    let capturedUrl = '';

    const rawOverviewPayload = {
      eppocode: 'VITVI',
      prefname: 'Vitis vinifera',
      is_active: true,
      datatype: 'PFL',
    };

    globalThis.fetch = (async (input: string | URL | Request) => {
      capturedUrl = typeof input === 'string' ? input : input.toString();
      return new Response(JSON.stringify(rawOverviewPayload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    try {
      const extractor = new EppoGdapiExtractor({
        apiToken: 'eppo-v2-secret-test',
        endpointSuffix: 'taxons/taxon/VITVI/overview',
        resiliencia: { maxRetries: 1, baseDelayMs: 1 },
      });

      const records = await extractor.extrairDados();

      assert.equal(
        capturedUrl,
        'https://api.eppo.int/gd/v2/taxons/taxon/VITVI/overview',
      );
      assert.equal(records.length, 1);
      assert.equal(records[0].eppo_code, 'VITVI');
      assert.equal(records[0].nome_cientifico, 'Vitis vinifera');
      assert.equal(records[0].categoria, 'CULTURA');
      assert.equal(records[0].ativo, true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
