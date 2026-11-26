import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatarDataPt,
  formatConcentracaoBoxLines,
  formatConcentracaoCalda,
  formatMetricBoxLines,
  formatNumeroRegisto,
  formatTipoProdutoBadgeLabel,
  getFormulacaoDescricao,
  getTipoAutorizacaoExtenso,
  parseResistenciaTag,
  resolverGrupoQuimicoSubstancia,
  resolverGrupoResistencia,
  resolverPrazosDivergentesFinalidade,
  temDatasFinalidadeDivergentes,
  traduzirSegurancaClp,
} from '../../features/ppp-consulta/ppp-terminologia-legivel.helper.ts';
import { buildNormalizedSubstanceIndex, findByPtName } from '../etl/substance-pt-en-matcher.service.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';

describe('Terminologia Legível, Unidades, 2 Linhas Mín/Máx & Matcher PT->EN', () => {
  it('remove prefixo duplicado e formata caixas Mín./Máx. em mL/hL', () => {
    assert.equal(formatNumeroRegisto('AV 1487', 'AV'), 'AV 1487');
    assert.equal(formatNumeroRegisto('AV · AV 1487', 'AV'), 'AV 1487');
    assert.equal(formatConcentracaoCalda(0.2, 0.5, 'L/hL'), '200–500 mL/hL');
    assert.equal(formatConcentracaoCalda(0.15, 0.3, 'kg/hL'), '150–300 g/hL');

    assert.deepEqual(formatMetricBoxLines(700, 1000, 'mL/ha', 2), { minLine: 'Mín.: 700,00 mL/ha', maxLine: 'Máx.: 1000,00 mL/ha' });
    assert.deepEqual(formatConcentracaoBoxLines(0.2, 0.5, 'L/hL'), { minLine: 'Mín.: 200 mL/hL', maxLine: 'Máx.: 500 mL/hL' });
    assert.deepEqual(formatMetricBoxLines(0.8, 0.8, 'kg/ha', 2), { single: '0,80 kg/ha' });
    assert.deepEqual(formatMetricBoxLines(null, null, '', 0), { single: 'N/D' });
  });

  it('traduz formulações incluindo ME (Microemulsão), tipo de autorização extenso e grupos FRAC/IRAC/HRAC', () => {
    assert.equal(getFormulacaoDescricao('SC').textoCompleto, 'SC — Suspensão concentrada');
    assert.equal(getFormulacaoDescricao('la').textoCompleto, 'LA — Líquido para aplicação UBV');
    assert.equal(getFormulacaoDescricao('ME').descricao, 'Microemulsão');
    assert.equal(getFormulacaoDescricao('ME').textoCompleto, 'ME — Microemulsão');

    const prod: DimensaoIdentidadeProduto = {
      apv_acm: 'AV 1487', tipo_autorizacao: 'AV', ambito_utilizacao: 'Uso profissional', nome_comercial: 'AZUFEGA 80 LA',
      substancias_ativas: [{ substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'fluaziname', estado_aprovacao_ue: 'APROVADA' }, concentracao: 500, unidade_concentracao: 'g/L' }],
    };
    assert.equal(getTipoAutorizacaoExtenso(prod), 'Autorização de Venda (AV) · Uso Profissional');
    const grupo = resolverGrupoResistencia(prod)[0];
    assert.ok(grupo.includes('FRAC 29'));
    assert.deepEqual(parseResistenciaTag(grupo), { codigo: 'FRAC 29', texto: 'Desacopladores da fosforilação oxidativa' });
    assert.deepEqual(parseResistenciaTag('HRAC 9 · Inibidores da EPSPS'), { codigo: 'HRAC 9', texto: 'Inibidores da EPSPS' });
    assert.equal(resolverGrupoQuimicoSubstancia('azoxistrobina'), 'Estrobilurinas (QoI)');
    assert.equal(resolverGrupoQuimicoSubstancia('ácidos gordos (na forma de sais de potássio)'), 'Ácidos gordos / Sabões');
    assert.equal(
      resolverGrupoQuimicoSubstancia({
        substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'substância nova', estado_aprovacao_ue: 'APROVADA', grupo_quimico: 'Grupo Estruturado' } as never,
        concentracao: 100, unidade_concentracao: 'g/L',
      }),
      'Grupo Estruturado',
    );
  });

  it('cruza substâncias PT->EN/CAS como fluaziname -> Fluazinam (79622-59-6)', () => {
    const idx = buildNormalizedSubstanceIndex(
      [{ name: 'Fluazinam', cas: '79622-59-6' }, { name: 'Sulfur', cas: '7704-34-9' }, { name: 'Pirimiphos-methyl', cas: '29232-93-7' }],
      (x) => x.name,
    );
    assert.equal(findByPtName('fluaziname', idx)?.cas, '79622-59-6');
    assert.equal(findByPtName('enxofre', idx)?.cas, '7704-34-9');
    assert.equal(findByPtName('pirimifos-metilo', idx)?.cas, '29232-93-7');
  });

  it('traduz pictogramas GHS e códigos H/P/SP para linguagem legível de campo', () => {
    const clp = traduzirSegurancaClp(['GHS07', 'GHS09'], 'Perigo; H317; H412; P280; SP1; SPe3PT3; SPe8');
    assert.equal(clp.palavraSinal, 'Perigo');
    assert.ok(clp.pictogramasTraduzidos.includes('GHS07 — Irritante / Sensibilizante cutâneo'));
    assert.ok(clp.frasesLegiveis.some((f) => f.includes('SP1: Não poluir a água')));
  });

  it('formata datas PT-PT, tipos legíveis e suprime datas repetidas de finalidade em Autorização', () => {
    assert.equal(formatarDataPt('2024-02-26'), '26/02/2024');
    assert.equal(formatarDataPt('N/D'), 'N/D');
    assert.equal(formatTipoProdutoBadgeLabel('Outros (Adjuvantes / Pós-colheita / Diversos)'), 'Outros');
    assert.equal(formatTipoProdutoBadgeLabel('Acaricida, Fungicida'), 'Acaricida · Fungicida');

    const prodDatas = { submissao_dossier: '2020-01-10', validade_dossier: '2030-12-31', limite_comercializacao: '2031-06-30', limite_aplicacao: '2032-06-30' };
    assert.equal(temDatasFinalidadeDivergentes(prodDatas, { autorizacao_finalidade: '2022-05-01', validade_finalidade: '2030-12-31', limite_comercializacao_finalidade: '2031-06-30', limite_utilizacao_finalidade: '2032-06-30' }), false);
    assert.deepEqual(resolverPrazosDivergentesFinalidade(prodDatas, { autorizacao_finalidade: '2022-05-01', validade_finalidade: '2030-12-31', limite_comercializacao_finalidade: '2031-06-30', limite_utilizacao_finalidade: '2032-06-30' }), []);
    assert.deepEqual(
      resolverPrazosDivergentesFinalidade(prodDatas, { autorizacao_finalidade: '2022-05-01', validade_finalidade: '2030-12-31', limite_comercializacao_finalidade: '2031-08-15', limite_utilizacao_finalidade: '2032-06-30' }),
      [{ label: 'Limite Comercialização', value: '15/08/2031' }],
    );
  });
});
