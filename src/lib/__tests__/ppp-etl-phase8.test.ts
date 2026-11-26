import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import {
  EuPesticidesActiveExtractor,
  normalizarSubstanciasAtivasUe,
} from '../etl/extractors/eu-pesticides-active.extractor.ts';
import {
  importarParametrosPpdb,
  importarPrescricoesSifito,
  importarProdutosSifito,
} from '../etl/extractors/sifito-ppdb-tabular.importer.ts';

describe('Fase 8 — ETL EU Active Substances, SIFITO/PPDB Importer & Snapshot', () => {
  it('normaliza substâncias ativas UE e coloca registos inválidos em quarentena', () => {
    const res = normalizarSubstanciasAtivasUe([
      { nome_comum_iso: 'Enxofre', cas_number: '7704-34-9', approval_status: 'APPROVED' },
      { nome_comum_iso: 'Oxicloreto de cobre', cas_number: '1332-40-7', candidate_for_substitution: true },
      { nome_comum_iso: 'Substância Expirada', cas_number: '1234-56-7', approval_status: 'EXPIRED' },
      { nome_comum_iso: '', cas_number: 'invalid-cas', approval_status: 'UNKNOWN' },
    ]);

    assert.equal(res.validos.length, 3);
    assert.equal(res.quarentena, 1);
    assert.equal(res.validos[0].estado_aprovacao_ue, 'APROVADA');
    assert.equal(res.validos[1].estado_aprovacao_ue, 'CANDIDATA_SUBSTITUICAO');
    assert.equal(res.validos[2].estado_aprovacao_ue, 'NAO_APROVADA');
  });

  it('instancia EuPesticidesActiveExtractor com source_id canónico', () => {
    const extractor = new EuPesticidesActiveExtractor();
    assert.equal(extractor.getDataSourceId(), 'eu-pesticides-active-substances');
    assert.equal(extractor.getLastQuarantinedCount(), 0);
  });

  it('importa produtos SIFITO e parâmetros PPDB a partir de TSV/CSV com quarentena resiliente', () => {
    const tsvProdutos = [
      'apv_acm\tnome_comercial\tsubstancia_ativa\tcas_number\tconcentracao\tunidade_concentracao\tautorizado_drone_uav',
      'APV 9001\tCobre Teste 50 WP\tOxicloreto de cobre\t1332-40-7\t500\tg/kg\tfalse',
      '\tProduto Inválido\t\t\t-1\t\tfalse',
    ].join('\n');

    const prodRes = importarProdutosSifito(tsvProdutos);
    assert.equal(prodRes.validos.length, 1);
    assert.equal(prodRes.quarentena, 1);
    assert.equal(prodRes.validos[0].apv_acm, 'APV 9001');

    const csvPpdb = [
      'cas_number;pka;solubilidade_mg_l;dt50_solo_dias;ph_ideal_min;ph_ideal_max;hidrolise_alcalina_alerta',
      '1332-40-7;6,4;1,19;1000;6,0;7,5;false',
      'bad-cas;6,4;-5;10;8,0;5,0;true',
    ].join('\n');

    const ppdbRes = importarParametrosPpdb(csvPpdb);
    assert.equal(ppdbRes.validos.length, 1);
    assert.equal(ppdbRes.quarentena, 1);
    assert.equal(ppdbRes.validos[0].ph_ideal_min, 6);
  });

  it('valida prescrições SIFITO derivando dose_autorizada quando aplicável', () => {
    const res = importarPrescricoesSifito([
      {
        estado_membro: 'PT',
        apv_acm: 'APV 3942',
        eppo_cultura: 'VITVI',
        eppo_inimigo: 'PLASVI',
        dose_solo_ga_min: 2,
        dose_solo_ga_max: 2.5,
        unidade_ga: 'kg/ha',
        nota_validade_pais_3d: 'Em Portugal (PT), prevalece a dose por hectare (GA) autorizada.',
        max_aplicacoes: 3,
        intervalo_minimo_dias: 7,
        estadios_bbch: 'BBCH 15-79',
        intervalo_seguranca_dias: 21,
        intervalo_reentrada_horas: 24,
        zona_tampao_spe3_metros: 20,
        restricao_abelhas_spe8: 'Não aplicar durante a floração.',
        codigos_epi: ['EPI-LU-01'],
      },
      { estado_membro: 'INVALID', apv_acm: '' },
    ]);

    assert.equal(res.validos.length, 1);
    assert.equal(res.quarentena, 1);
    assert.equal(res.validos[0].dose_autorizada, '2–2.5 kg/ha');
  });

  it('valida integridade do snapshot gerado sem termos proibidos nem segredos', () => {
    const snapPath = resolve(process.cwd(), 'src/features/ppp-consulta/ppp-catalog.snapshot.json');
    const raw = readFileSync(snapPath, 'utf8');
    assert.equal(/\boficia(l|is)\b/i.test(raw), false);
    assert.equal(raw.includes('EPPO_API_TOKEN'), false);

    const parsed = JSON.parse(raw) as {
      contagem_registos: { produtos: number; prescricoes: number; culturas_eppo: number; inimigos_eppo: number };
      eppo_taxons: { culturas: Array<{ code: string; nomes_pt: string[] }> };
    };
    assert.ok(parsed.contagem_registos.produtos >= 0);
    assert.ok(parsed.contagem_registos.prescricoes >= 0);
    assert.ok(parsed.contagem_registos.culturas_eppo >= 0);
    assert.ok(parsed.contagem_registos.inimigos_eppo >= 0);
    assert.ok(parsed.eppo_taxons.culturas.every((c) => c.nomes_pt.length >= 1));
    assert.equal(raw.includes('Referência DATERRA Agro'), false);
  });
});
