import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { avaliarMisturaCalda } from '../database/ppp-compatibility.engine.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';

function makeProduct(
  overrides: Partial<DimensaoIdentidadeProduto> & {
    apv_acm: string;
    nome_comercial: string;
    cas_number?: string | null;
    nome_iso?: string;
  },
): DimensaoIdentidadeProduto {
  return {
    apv_acm: overrides.apv_acm,
    nome_comercial: overrides.nome_comercial,
    tipo_formulacao_gifap: overrides.tipo_formulacao_gifap,
    natureza_quimica: overrides.natureza_quimica,
    mobilidade_planta: overrides.mobilidade_planta,
    categoria_fitossanitaria: overrides.categoria_fitossanitaria,
    grupos_resistencia: overrides.grupos_resistencia,
    substancias_ativas: [
      {
        substancia: {
          id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
          nome_comum_iso: overrides.nome_iso ?? overrides.nome_comercial,
          cas_number: overrides.cas_number === undefined ? '1332-40-7' : overrides.cas_number,
          estado_aprovacao_ue: 'APROVADA',
        },
        concentracao: 500,
        unidade_concentracao: 'g/L',
      },
    ],
  };
}

describe('Motor de Compatibilidade de Calda W.A.L.E.S. (5 Eixos)', () => {
  it('1. Ordena produtos pela sequência W.A.L.E.S. e impõe Exceção Cúprica (pH >= 6,0)', () => {
    const sl = makeProduct({ apv_acm: 'APV 1', nome_comercial: 'Adjuvante SL', tipo_formulacao_gifap: 'SL', cas_number: '1071-83-6' });
    const ec = makeProduct({ apv_acm: 'APV 2', nome_comercial: 'Inseticida EC', tipo_formulacao_gifap: 'EC', cas_number: '52918-63-5' });
    const wp = makeProduct({ apv_acm: 'APV 3', nome_comercial: 'Cobre WP', tipo_formulacao_gifap: 'WP', cas_number: '1332-40-7', nome_iso: 'Oxicloreto de cobre' });

    const res = avaliarMisturaCalda([sl, ec, wp], { phAguaInicial: 5.3 });
    assert.deepEqual(res.ordem_wales.map((i) => i.formulacao), ['WP', 'EC', 'SL']);
    assert.deepEqual(res.ph_alvo_recomendado, { min: 6.0, max: 7.0 });
    assert.equal(res.compativel, false);
    assert.ok(res.alertas.some((a) => a.codigo === 'EXCECAO_CUPRICA_PH' && a.ficha_explicativa.o_que_fazer.length > 0));
    assert.ok(res.alertas.some((a) => a.codigo === 'JAR_TEST_EC_WP_SC'));
  });

  it('2. Bloqueia mistura física CS + EC e WP em baixo volume UAV', () => {
    const cs = makeProduct({ apv_acm: 'APV 10', nome_comercial: 'Lambda CS', tipo_formulacao_gifap: 'CS', cas_number: '91465-08-6' });
    const ec = makeProduct({ apv_acm: 'APV 11', nome_comercial: 'Piretroide EC', tipo_formulacao_gifap: 'EC', cas_number: '52918-63-5' });
    const res = avaliarMisturaCalda([cs, ec], { phAguaInicial: 6.5 });
    assert.equal(res.compativel, false);
    assert.ok(res.alertas.some((a) => a.codigo === 'INCOMP_FISICA_CS_EC' && a.severidade === 'BLOQUEIO'));

    const wp = makeProduct({ apv_acm: 'APV 12', nome_comercial: 'Fungicida WP', tipo_formulacao_gifap: 'WP', cas_number: '8018-01-7' });
    const uavRes = avaliarMisturaCalda([wp], { phAguaInicial: 6.5, volumeBaixoUav: true });
    assert.equal(uavRes.compativel, false);
    assert.ok(uavRes.alertas.some((a) => a.codigo === 'WP_BAIXO_VOLUME_UAV'));
  });

  it('3. Bloqueia microrganismo vivo (Bacillus thuringiensis) com cobre e Enxofre + óleo > 28°C', () => {
    const bt = makeProduct({
      apv_acm: 'APV 20',
      nome_comercial: 'Bacillus thuringiensis WG',
      tipo_formulacao_gifap: 'WG',
      natureza_quimica: 'BIOLOGICO_MICRORGANISMO',
      cas_number: null,
    });
    const cobre = makeProduct({ apv_acm: 'APV 21', nome_comercial: 'Cobre WG', tipo_formulacao_gifap: 'WG', cas_number: '1332-40-7' });
    const bioRes = avaliarMisturaCalda([bt, cobre], { phAguaInicial: 6.5 });
    assert.equal(bioRes.compativel, false);
    assert.ok(bioRes.alertas.some((a) => a.codigo === 'INCOMP_BIOLOGICA_MICRORGANISMO'));

    const enxofre = makeProduct({ apv_acm: 'APV 22', nome_comercial: 'Enxofre 80 WG', tipo_formulacao_gifap: 'WG', cas_number: '7704-34-9', nome_iso: 'Enxofre' });
    const heatRes = avaliarMisturaCalda([enxofre], { phAguaInicial: 6.5, aplicarOleoAdjuvante: true, temperaturaArC: 30 });
    assert.equal(heatRes.compativel, false);
    assert.ok(heatRes.alertas.some((a) => a.codigo === 'ENXOFRE_OLEO_CALOR'));
  });

  it('4. Deteta antagonismo HRAC 1 + HRAC 4 e alerta de contacto com óleo adjuvante', () => {
    const h1 = makeProduct({ apv_acm: 'APV 30', nome_comercial: 'Graminicida EC', grupos_resistencia: ['HRAC 1'], cas_number: '149279-08-3' });
    const h4 = makeProduct({ apv_acm: 'APV 31', nome_comercial: 'Auxina SL', grupos_resistencia: ['HRAC 4'], mobilidade_planta: 'CONTACTO', cas_number: '94-75-7' });

    const res = avaliarMisturaCalda([h1, h4], { phAguaInicial: 6.0, aplicarOleoAdjuvante: true });
    assert.equal(res.compativel, true);
    assert.ok(res.alertas.some((a) => a.codigo === 'ANTAGONISMO_HRAC_1_4' && a.severidade === 'ATENCAO'));
    assert.ok(res.alertas.some((a) => a.codigo === 'CONTACTO_COM_OLEO' && a.severidade === 'ATENCAO'));
  });
});
