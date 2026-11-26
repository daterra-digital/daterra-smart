import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AgroManualAuxiliaryValidator } from '../etl/extractors/agromanual-auxiliary.validator.ts';
import { EfsaZenodoLiveHarvester } from '../etl/extractors/efsa-zenodo-live.harvester.ts';
import { EuDgSanteLiveHarvester } from '../etl/extractors/eu-dgsante-live.harvester.ts';
import { parsePpdbAeruHtml } from '../etl/extractors/ppdb-aeru-live.harvester.ts';
import { parseSifitoHtmlCards, SifitoPortalHarvester } from '../etl/extractors/sifito-portal.harvester.ts';
import { resolverLastKnownGoodPorFonte } from '../etl/ppp-last-known-good.service.ts';

describe('Harvesters Remotos Autónomos & Last-Known-Good', () => {
  it('faz parsing de cartões HTML do SIFITO e preserva Last-Known-Good quando falha rede', async () => {
    const html = '<tr data-apv="APV 7777" data-nome="Fungicida Teste" data-substancia="Enxofre" data-cas="7704-34-9" data-conc="800" data-unid="g/kg"></tr>';
    const rows = parseSifitoHtmlCards(html);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].apv_acm, 'APV 7777');

    const res = await new SifitoPortalHarvester({ enableLiveFetch: false }).recolher();
    assert.equal(res.fonte_estado, 'INDISPONIVEL_SEM_FALLBACK_FICTICIO');

    const lkg = resolverLastKnownGoodPorFonte<{ readonly apv_acm: string }>({
      nomeFonte: 'SIFITO / DGAV', novosRegistos: res.produtos, registosAnteriores: [{ apv_acm: 'APV 3942' }], fallbackSeed: [], extracaoLiveOk: false,
    });
    assert.equal(lkg.auditoria.estado, 'LAST_KNOWN_GOOD');
  });

  it('recolhe DG SANTE NDJSON v3.0, LMRs Annex I e Zenodo OpenFoodTox com mock HTTP', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('active-substances-download')) {
        const ndjson = '{"substance_name":"Sulfur","as_cas_number":"7704-34-9","substance_status":"Approved"}\n';
        return new Response(ndjson, { status: 200 });
      }
      if (url.includes('mrls')) {
        return new Response(JSON.stringify([{ cas_number: '7704-34-9', annex1_code: '0151000', mrlValue: '50*' }]), { status: 200 });
      }
      if (url.includes('zenodo.org')) {
        return new Response(JSON.stringify({
          hits: { hits: [{ metadata: { version: '3.1' }, files: [{ key: 'openfoodtox.json', links: { self: 'https://zenodo.org/files/openfoodtox.json' } }], records: [{ cas_number: '7704-34-9', adi: 0.5, arfd: 0.5, aoel: 0.3, apis_tox_ld50: 100, indice_gus: -1.1 }] }] },
        }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    try {
      const dgRes = await new EuDgSanteLiveHarvester({ annexMap: { '0151000': 'VITVI' } }).recolher();
      assert.equal(dgRes.fonte_estado, 'REAL_EXTRAIDO');
      assert.equal(dgRes.substancias[0].cas_number, '7704-34-9');
      assert.equal(dgRes.lmrs[0].eppo_code, 'VITVI');

      const efsaRes = await new EfsaZenodoLiveHarvester().recolher();
      assert.equal(efsaRes.fonte_estado, 'LIVE');
      assert.equal(efsaRes.ecotoxicologia[0].adi, 0.5);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('extrai propriedades PPDB/AERU de células <td class="data"> e DT₅₀ Unicode', () => {
    const aeru = parsePpdbAeruHtml('<td>pKa: 6,40</td><td>Log P: -0,50</td><td>Solubility in water: 1,19</td><td>Lavagem: 4,0 horas</td>', '1332-40-7');
    assert.equal(aeru.pka, 6.4);
    assert.equal(aeru.log_kow, -0.5);
    assert.equal(aeru.solubilidade_mg_l, 1.19);
    assert.equal(aeru.resistencia_chuva_horas, 4);

    const realCells = parsePpdbAeruHtml(
      '<td>Dissociation constant pKa) at 25 °C</td><td class="data3">4.1</td><td>DT₅₀ (typical)</td><td class="data3">2.87</td><td>Koc (mL g⁻¹)</td><td class="data3">224</td><td>ADI - Acceptable Daily Intake</td><td class="data3">0.02</td>',
      '94-82-6',
    );
    assert.equal(realCells.pka, 4.1);
    assert.equal(realCells.dt50_solo_dias, 2.87);
    assert.equal(realCells.koc, 224);
    assert.equal(realCells.adi, 0.02);
  });

  it('aplica AgroManual apenas como distintivo complementar sem alterar dados SIFITO', async () => {
    const base = [{ apv_acm: 'AV 2214', nome_comercial: 'BOLSTER FLEX', estado_sifito: 'EM_VIGOR' as const, substancias_ativas: [{ substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'ditianão', estado_aprovacao_ue: 'APROVADA' as const }, concentracao: 700, unidade_concentracao: 'g/kg' }] }];
    const val = await new AgroManualAuxiliaryValidator({ enableLiveFetch: false }).validarProdutos(base);
    assert.equal(val.produtos[0].nome_comercial, 'BOLSTER FLEX');
    assert.equal(val.produtos[0].estado_sifito, 'EM_VIGOR');
  });
});
