import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EuPesticidesMrlExtractor } from '../etl/extractors/eu-pesticides-mrl.extractor.ts';
import { EfsaOpenFoodToxExtractor } from '../etl/extractors/efsa-openfoodtox.extractor.ts';

describe('ETL Concrete Extractors — Transform & Validate (Tarefa 3.3)', () => {
  it('1. EuPesticidesMrlExtractor sanitiza LOQ "*", vírgula decimal e coloca CAS inválido em quarentena', async () => {
    const originalFetch = globalThis.fetch;

    const rawPayload = [
      {
        casNumber: '1332-40-7',
        eppoCode: 'vitvi',
        mrlValue: '0.01*',
        entryIntoForce: '2026-01-15T00:00:00.000Z',
      },
      {
        casNumber: '1071-83-6',
        eppoCode: 'maldo',
        mrlValue: '0,05',
        entryIntoForce: '2026-03-01T00:00:00.000Z',
      },
      {
        casNumber: 'CAS-INVALIDO',
        eppoCode: 'VITVI',
        mrlValue: '0.10',
        entryIntoForce: '2026-03-01T00:00:00.000Z',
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
      const records = await extractor.extrairDados();

      assert.equal(records.length, 2);
      assert.equal(extractor.getLastQuarantinedCount(), 1);

      assert.equal(records[0].cas_number, '1332-40-7');
      assert.equal(records[0].eppo_code, 'VITVI');
      assert.equal(records[0].lmr_mg_kg, 0.01);
      assert.ok(records[0].data_entrada_vigor instanceof Date);

      assert.equal(records[1].eppo_code, 'MALDO');
      assert.equal(records[1].lmr_mg_kg, 0.05);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('2. EfsaOpenFoodToxExtractor sanitiza limiares censurados "> 100", aceita GUS negativo e descarta toxicidade negativa', async () => {
    const originalFetch = globalThis.fetch;

    const tabularTsv = [
      'cas_number\tadi\tarfd\taoel\tapis_tox_ld50\tindice_gus',
      '1332-40-7\t0.15\t0.20\t0.08\t> 100\t-0.45',
      '7704-34-9\t0.50\t0.50\t0.30\t-5\t1.20',
    ].join('\n');

    globalThis.fetch = (async () =>
      new Response(new TextEncoder().encode(tabularTsv), {
        status: 200,
        headers: { 'content-type': 'text/tab-separated-values; charset=utf-8' },
      })) as typeof fetch;

    try {
      const extractor = new EfsaOpenFoodToxExtractor({
        maxRetries: 1,
        baseDelayMs: 1,
      });
      const records = await extractor.extrairDados();

      assert.equal(records.length, 1);
      assert.equal(extractor.getLastQuarantinedCount(), 1);

      assert.equal(records[0].cas_number, '1332-40-7');
      assert.equal(records[0].apis_tox_ld50, 100);
      assert.equal(records[0].indice_gus, -0.45);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
