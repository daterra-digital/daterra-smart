import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchComResiliencia } from '../etl/http-client.service.ts';
import {
  resolverConfigFonteExtrator,
  type IDataExtractor,
} from '../etl/extractor.interface.ts';

describe('ETL Extract Layer — Cliente HTTP Resiliente & IDataExtractor (Tarefa 3.1)', () => {
  it('1. Recupera com sucesso após duas respostas 503 seguidas de um 200 OK', async () => {
    const originalFetch = globalThis.fetch;
    let callCount = 0;

    globalThis.fetch = (async () => {
      callCount += 1;
      if (callCount <= 2) {
        return new Response('Service Unavailable', {
          status: 503,
          statusText: 'Service Unavailable',
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    try {
      const response = await fetchComResiliencia(
        'https://data.eppo.int/api/rest/1.0/',
        undefined,
        { maxRetries: 3, baseDelayMs: 1 },
      );

      assert.equal(response.status, 200);
      assert.equal(callCount, 3);
      const body = (await response.json()) as { ok: boolean };
      assert.equal(body.ok, true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('2. Lança erro após esgotar os 3 retries perante falhas 503 persistentes', async () => {
    const originalFetch = globalThis.fetch;
    let callCount = 0;

    globalThis.fetch = (async () => {
      callCount += 1;
      return new Response('Service Unavailable', {
        status: 503,
        statusText: 'Service Unavailable',
      });
    }) as typeof fetch;

    try {
      await assert.rejects(
        () =>
          fetchComResiliencia(
            'https://api.datalake.sante.service.ec.europa.eu/eu-pesticides-database/mrls',
            undefined,
            { maxRetries: 3, baseDelayMs: 1 },
          ),
        /Falha após 3 tentativas de retry/,
      );
      assert.equal(callCount, 4);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('3. Não efetua retries em erros HTTP não recuperáveis (ex.: 404 Not Found)', async () => {
    const originalFetch = globalThis.fetch;
    let callCount = 0;

    globalThis.fetch = (async () => {
      callCount += 1;
      return new Response('Not Found', {
        status: 404,
        statusText: 'Not Found',
      });
    }) as typeof fetch;

    try {
      await assert.rejects(
        () =>
          fetchComResiliencia('https://sifito.dgav.pt/inexistente', undefined, {
            maxRetries: 3,
            baseDelayMs: 1,
          }),
        /Erro HTTP não recuperável \(404 Not Found\)/,
      );
      assert.equal(callCount, 1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('4. Valida a resolução da configuração canónica a partir de IDataExtractor<T>', async () => {
    const mockExtractor: IDataExtractor<{ id: string }> = {
      getDataSourceId: () => 'eu-pesticides-mrl',
      extrairDados: async () => [{ id: 'sample' }],
    };

    const config = resolverConfigFonteExtrator(mockExtractor);
    assert.equal(config.id, 'eu-pesticides-mrl');
    assert.equal(config.metodo_extracao, 'REST_API');

    const dados = await mockExtractor.extrairDados();
    assert.equal(dados.length, 1);
  });
});
