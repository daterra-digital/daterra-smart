import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  calcularDoseHarmonizada3d,
  calcularEquivalenteElementoPuro,
  calcularIndiceGus,
  enriquecerProdutoCientifico,
} from '../etl/extractors/ppp-scientific-enricher.ts';
import { PubChemPpdbConnector } from '../etl/extractors/pubchem-ppdb.connector.ts';
import { avaliarDiffGuardEtl } from '../etl/ppp-diff-guard.service.ts';

describe('Pipeline ETL Real — PubChem/PPDB, Enriquecedor Científico & Diff Guard', () => {
  it('calcula equivalente puro (cobre), índice GUS, 5 eixos e dose 3D LWA/TRV', () => {
    const eq = calcularEquivalenteElementoPuro('Oxicloreto de cobre', 500, 'g/kg');
    assert.equal(eq.equivalente_elemento_puro, 297.5);
    assert.equal(eq.unidade_elemento_puro, 'g/kg Cu');

    const gus = calcularIndiceGus(30, 1950);
    assert.ok(gus > 1.0 && gus < 1.2);

    const dose3d = calcularDoseHarmonizada3d(2.0, 2.5, 'kg/ha');
    assert.ok(dose3d.dose_eppo_lwa.includes('LWA'));
    assert.ok(dose3d.dose_eppo_trv.includes('TRV'));

    const enriched = enriquecerProdutoCientifico({
      apv_acm: 'APV 9999',
      nome_comercial: 'Cobre Teste',
      substancias_ativas: [{
        substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'Oxicloreto de cobre', cas_number: '1332-40-7', estado_aprovacao_ue: 'APROVADA' },
        concentracao: 500,
        unidade_concentracao: 'g/kg',
      }],
    });
    assert.equal(enriched.natureza_quimica, 'INORGANICO');
    assert.equal(enriched.substancias_ativas[0].equivalente_elemento_puro, 297.5);
  });

  it('lê cache local no PubChemPpdbConnector sem chamadas externas', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'daterra-pubchem-'));
    try {
      const cachePath = join(dir, 'pubchem-cache.json');
      writeFileSync(cachePath, JSON.stringify({
        '1332-40-7': { cas_number: '1332-40-7', molecular_weight: 427.1, log_kow: -0.5, fonte: 'PUBCHEM_LIVE', consultado_em: '2026-11-22T00:00:00Z' },
      }));
      const connector = new PubChemPpdbConnector({ cacheFilePath: cachePath, enableLiveFetch: false });
      const res = await connector.consultarPorCasList(['1332-40-7']);
      assert.equal(res.get('1332-40-7')?.molecular_weight, 427.1);
      assert.equal(res.get('1332-40-7')?.fonte, 'CACHE_LOCAL');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('bloqueia substituição no Diff Guard quando há quebra > 15% e regista alterações de LMR', () => {
    const anterior = {
      snapshot_repositorio: {
        produtos: Array.from({ length: 10 }, (_, idx) => ({
          apv_acm: `APV ${idx + 1}`,
          nome_comercial: `Prod ${idx + 1}`,
          substancias_ativas: [{
            substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'Enxofre', cas_number: '7704-34-9', estado_aprovacao_ue: 'APROVADA' as const },
            concentracao: 800,
            unidade_concentracao: 'g/kg',
          }],
        })),
        lmrs: [{ cas_number: '7704-34-9', eppo_code: 'VITVI', lmr_mg_kg: 50 }],
      },
    };

    const bloqueado = avaliarDiffGuardEtl({
      anterior,
      novosProdutos: anterior.snapshot_repositorio.produtos.slice(0, 5),
      novosLmrs: [{ cas_number: '7704-34-9', eppo_code: 'VITVI', lmr_mg_kg: 25 }],
      fontesRecolhidas: ['sifito-produtos', 'eu-pesticides-mrl'],
    });

    assert.equal(bloqueado.aprovado, false);
    assert.equal(bloqueado.report.guard_bloqueado, true);
    assert.equal(bloqueado.report.alteracoes_lmr.length, 1);
    assert.equal(bloqueado.report.produtos_cancelados_ou_graca.length, 5);
  });
});
