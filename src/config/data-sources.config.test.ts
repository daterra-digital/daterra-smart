import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DATA_SOURCES_CONFIG,
  DataSourceSchema,
  DataSourcesRegistrySchema,
  getDataSourceById,
} from './data-sources.config.ts';

describe('PPP DATERRA Smart Database — Matriz Canónica de Fontes (Tarefa 1.1)', () => {
  it('1. Valida toda a matriz DATA_SOURCES_CONFIG contra o esquema Zod estrito', () => {
    const parsed = DataSourcesRegistrySchema.safeParse(DATA_SOURCES_CONFIG);
    assert.equal(parsed.success, true, 'A matriz canónica deve cumprir o esquema Zod.');
    assert.ok(DATA_SOURCES_CONFIG.length >= 6, 'Deve conter pelo menos as 6 fontes oficiais.');
  });

  it('2. Garante a presença das 6 famílias de fontes obrigatórias (SIFITO, EU Pesticides, EFSA, EPPO, PES, AgriGuide)', () => {
    const requiredIds = [
      'sifito-produtos',
      'eu-pesticides-mrl',
      'eu-pesticides-active-substances',
      'eu-pesticides-emergency-auth',
      'efsa-openfoodtox',
      'eppo-gdapi',
      'pes-stewardship',
      'agriguide-reference',
    ];

    for (const id of requiredIds) {
      const source = getDataSourceById(id);
      assert.ok(source, `Fonte obrigatória em falta: ${id}`);
      assert.ok(source.licenca.trim().length > 0, `Licença em falta na fonte ${id}`);
      assert.ok(
        source.texto_atribuicao.trim().length >= 10,
        `Texto de atribuição legal insuficiente na fonte ${id}`,
      );
    }
  });

  it('3. Rejeita fontes sem texto de atribuição legal ou com espaços vazios', () => {
    const sample = DATA_SOURCES_CONFIG[0];
    assert.ok(sample);

    const missingAttribution = DataSourceSchema.safeParse({
      ...sample,
      texto_atribuicao: '',
    });
    assert.equal(missingAttribution.success, false);

    const whitespaceAttribution = DataSourceSchema.safeParse({
      ...sample,
      texto_atribuicao: '         ',
    });
    assert.equal(whitespaceAttribution.success, false);
  });

  it('4. Rejeita expressões cron inválidas, URLs malformados e ids duplicados', () => {
    const sample = DATA_SOURCES_CONFIG[0];
    assert.ok(sample);

    const invalidCron = DataSourceSchema.safeParse({
      ...sample,
      frequencia_sincronizacao_cron: '0 3 *',
    });
    assert.equal(invalidCron.success, false);

    const invalidUrl = DataSourceSchema.safeParse({
      ...sample,
      urls: ['ftp-invalido'],
    });
    assert.equal(invalidUrl.success, false);

    const duplicateIds = DataSourcesRegistrySchema.safeParse([sample, sample]);
    assert.equal(duplicateIds.success, false);
  });
});
