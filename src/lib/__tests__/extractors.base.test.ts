import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BaseRestApiExtractor } from '../etl/extractors/rest-api.extractor.ts';
import { BaseExcelExtractor } from '../etl/extractors/excel.extractor.ts';

interface DummyMrlRow {
  substancia: string;
  lmr: number;
}

class DummyRestMrlExtractor extends BaseRestApiExtractor<DummyMrlRow> {
  public lastCalledUrl = '';

  constructor() {
    super('eu-pesticides-mrl');
  }

  public async extrairDados(): Promise<DummyMrlRow[]> {
    const response = await this.fetchData('v1/export', undefined, {
      maxRetries: 1,
      baseDelayMs: 1,
    });
    return (await response.json()) as DummyMrlRow[];
  }
}

class DummyExcelOpenFoodToxExtractor extends BaseExcelExtractor<
  DummyMrlRow,
  { name: string; value: number }
> {
  public readonly stepsExecuted: string[] = [];

  constructor() {
    super('efsa-openfoodtox');
  }

  protected override async downloadFicheiroTemporario(): Promise<ArrayBuffer> {
    this.stepsExecuted.push('download');
    return new TextEncoder().encode('ok').buffer;
  }

  protected fazerParsingBruto(buffer: ArrayBuffer): { name: string; value: number }[] {
    this.stepsExecuted.push(`parse:${buffer.byteLength}`);
    return [{ name: 'Cobre', value: 0.15 }];
  }

  protected normalizarLinhas(
    linhasBrutas: { name: string; value: number }[],
  ): DummyMrlRow[] {
    this.stepsExecuted.push('normalize');
    return linhasBrutas.map((row) => ({
      substancia: row.name,
      lmr: row.value,
    }));
  }
}

describe('ETL Extractors Base — BaseRestApiExtractor & BaseExcelExtractor (Tarefa 3.2)', () => {
  it('1. BaseRestApiExtractor resolve o URL canónico da DATA_SOURCES_CONFIG e faz fetch JSON', async () => {
    const originalFetch = globalThis.fetch;
    let capturedUrl = '';

    globalThis.fetch = (async (input: string | URL | Request) => {
      capturedUrl = typeof input === 'string' ? input : input.toString();
      return new Response(JSON.stringify([{ substancia: 'Enxofre', lmr: 50 }]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    try {
      const extractor = new DummyRestMrlExtractor();
      assert.equal(extractor.getDataSourceId(), 'eu-pesticides-mrl');

      const dados = await extractor.extrairDados();
      assert.equal(
        capturedUrl,
        'https://api.datalake.sante.service.ec.europa.eu/eu-pesticides-database/mrls/v1/export',
      );
      assert.equal(dados.length, 1);
      assert.equal(dados[0].substancia, 'Enxofre');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('2. BaseExcelExtractor executa a sequência Template Method (download -> parse -> normalize)', async () => {
    const extractor = new DummyExcelOpenFoodToxExtractor();
    assert.equal(extractor.getDataSourceId(), 'efsa-openfoodtox');

    const dados = await extractor.extrairDados();
    assert.deepEqual(extractor.stepsExecuted, ['download', 'parse:2', 'normalize']);
    assert.deepEqual(dados, [{ substancia: 'Cobre', lmr: 0.15 }]);
  });

  it('3. Rejeita instanciação quando o método de extração da fonte não corresponde à classe base', () => {
    class MismatchRestExtractor extends BaseRestApiExtractor<DummyMrlRow> {
      constructor() {
        super('efsa-openfoodtox');
      }
      public async extrairDados(): Promise<DummyMrlRow[]> {
        return [];
      }
    }

    class MismatchExcelExtractor extends BaseExcelExtractor<DummyMrlRow> {
      constructor() {
        super('eppo-gdapi');
      }
      protected fazerParsingBruto(): Record<string, unknown>[] {
        return [];
      }
      protected normalizarLinhas(): DummyMrlRow[] {
        return [];
      }
    }

    assert.throws(() => new MismatchRestExtractor(), /incompatível com BaseRestApiExtractor/);
    assert.throws(() => new MismatchExcelExtractor(), /incompatível com BaseExcelExtractor/);
  });
});
