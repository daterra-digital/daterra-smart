import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  calcularAjusteDoseEppo3D, calcularLwaEppo, calcularMisturaCaldaConcentracao,
  calcularMisturaCaldaDose, calcularTrvEppo, parsePtNumber, produtoContemCobre,
  resolverModeloPadraoPorGrupo, resolverOrdemWalesProduto,
} from '../../features/ppp-consulta/ppp-calculos.helper.ts';
import {
  buildDensidadeSvgUrl, classificarCulturaGrupo3D, getDensidadeOptionsForCultura,
} from '../../features/ppp-consulta/ppp-densidade.data.ts';
import { buildPppKeypadConfig, derivarAtalhosIntervalo } from '../../features/ppp-consulta/ppp-keypad-shortcuts.helper.ts';
import { calcularCorrecaoAcidoCalda } from '../../features/ppp-consulta/ppp-ph-acido.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from '../../features/ppp-consulta/ppp-prescricoes-seed.ts';
import type { ParametrosFisicoQuimicos } from '../models/enriquecimento-cientifico.schema.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';

describe('Calculadoras Rápidas PPP (Densidade, Zero Pré-Preenchimento, Ácido pH, Atalhos & Físico-Química)', () => {
  const cobreProd: DimensaoIdentidadeProduto = {
    apv_acm: 'AV 1001', nome_comercial: 'COBRE TESTE', tipo_formulacao_gifap: 'WP',
    substancias_ativas: [{ substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'oxicloreto de cobre', estado_aprovacao_ue: 'APROVADA' }, concentracao: 500, unidade_concentracao: 'g/kg' }],
  };

  it('filtra estritamente Densidade para Vinha vs. Fruteiras/Olival e bloqueia 3D em culturas baixas 2D', () => {
    const optVinha = getDensidadeOptionsForCultura('Videira (Vitis vinifera)');
    assert.deepEqual(optVinha.map((o) => o.indice), [0.65, 0.80, 1.00, 1.20]);
    assert.ok(optVinha.every((o) => o.svg.startsWith('vinha-densidade-')));

    const optFrut = getDensidadeOptionsForCultura('Macieira');
    const optOliv = getDensidadeOptionsForCultura('Oliveira');
    assert.deepEqual(optFrut.map((o) => o.indice), [0.70, 0.80, 1.00, 1.20]);
    assert.deepEqual(optOliv.map((o) => o.indice), [0.70, 0.80, 1.00, 1.20]);

    assert.equal(classificarCulturaGrupo3D('Tomateiro'), 'baixa');
    assert.equal(getDensidadeOptionsForCultura('Trigo').length, 0);
    assert.equal(resolverModeloPadraoPorGrupo('Malus domestica').modelo, 'TRV');
    assert.match(buildDensidadeSvgUrl('vinha-densidade-1.svg'), /assets\/eppo-densidade\/vinha-densidade-1\.svg$/);
  });

  it('exige preenchimento manual (sem pré-seleção) e calcula EPPO 3D (LWA/TRV) e Calda corretamente', () => {
    assert.equal(parsePtNumber('2,5'), 2.5);
    assert.equal(calcularLwaEppo(1.5, 2.5), 12000);
    assert.equal(calcularTrvEppo(2.5, 2.0, 5.0, 0.8), 8000);

    const semDensidade = calcularAjusteDoseEppo3D({ modelo: 'LWA', doseReferenciaHa: 2.0, areaParcelaHa: 3.5, alturaCopaM: 1.5, entrelinhaM: 2.5, densidadeIndice: null });
    assert.equal(semDensidade.isComplete, false);

    const resLwa = calcularAjusteDoseEppo3D({ modelo: 'LWA', doseReferenciaHa: 2.0, areaParcelaHa: 3.5, alturaCopaM: 1.5, entrelinhaM: 2.5, densidadeIndice: 1.0 });
    assert.equal(resLwa.isComplete, true);
    assert.ok(Math.abs(resLwa.doseAjustadaHa - 2.4) < 1e-6);
    assert.ok(Math.abs(resLwa.totalProdutoParcela - 8.4) < 1e-6);

    const resTrv = calcularAjusteDoseEppo3D({ modelo: 'TRV', doseReferenciaHa: 2.0, areaParcelaHa: 2.0, alturaCopaM: 2.5, entrelinhaM: 5.0, larguraCopaM: 2.0, densidadeIndice: 0.8 });
    assert.ok(Math.abs(resTrv.doseAjustadaHa - 1.6) < 1e-6);

    assert.equal(calcularMisturaCaldaDose(2.0, null, 1000).isComplete, false);
    assert.equal(calcularMisturaCaldaDose(2.0, 500, 1000).quantidadeProdutoDeposito, 4);
    assert.equal(calcularMisturaCaldaConcentracao(200, null, 'jovem').isComplete, false);
    assert.equal(calcularMisturaCaldaConcentracao(200, 1000, 'adulta', 1000, 400).quantidadeBase, 5000);
  });

  it('calcula dose de corretor ácido no pH & Hidrólise e aplica Bloqueio Cúprico abaixo de pH 6,0', () => {
    assert.equal(produtoContemCobre(cobreProd), true);
    assert.equal(calcularCorrecaoAcidoCalda({ phMedido: null, depositoL: 1000, dureza: 'MEDIA', corretor: 'CITRICO', temCobre: false, hidroliseAlerta: false }).estado, 'INCOMPLETO');
    assert.equal(calcularCorrecaoAcidoCalda({ phMedido: 5.5, depositoL: 1000, dureza: 'MEDIA', corretor: 'CITRICO', temCobre: true, hidroliseAlerta: false }).estado, 'BLOQUEIO_CUPRICO');
    assert.equal(calcularCorrecaoAcidoCalda({ phMedido: 6.5, depositoL: 1000, dureza: 'MEDIA', corretor: 'CITRICO', temCobre: true, hidroliseAlerta: false }).estado, 'ADEQUADO');

    const necAcido = calcularCorrecaoAcidoCalda({ phMedido: 8.3, depositoL: 1000, dureza: 'DURA', corretor: 'CITRICO', temCobre: false, hidroliseAlerta: true, phIdealMin: 5.5, phIdealMax: 7.0 });
    assert.equal(necAcido.estado, 'NECESSITA_ACIDIFICACAO');
    assert.ok(necAcido.dosePorHl > 0 && necAcido.totalDeposito === Math.round(necAcido.dosePorHl * 10 * 10) / 10);
  });

  it('gera atalhos dinâmicos, ordem WALES e valida cobertura 100% físico-química em ppp-meta.json', () => {
    assert.deepEqual(derivarAtalhosIntervalo(75, 90, [100]), [75, 80, 85, 90]);
    const fakePresc = { dose_solo_ga_min: 1.5, dose_solo_ga_max: 2.5, unidade_ga: 'L/ha', concentracao_min: 75, concentracao_max: 90, unidade_concentracao: 'mL/hL', volume_calda_min_l_ha: 300, volume_calda_max_l_ha: 1000 } as PrescricaoFitofarmaceuticaSeed;
    assert.deepEqual(buildPppKeypadConfig('concHl', fakePresc, 'L/ha', 'mL/hL').commonValues, [75, 80, 85, 90]);
    assert.equal(resolverOrdemWalesProduto('WP').find((s) => s.ativoParaProduto)?.ordem, 2);

    const meta = JSON.parse(readFileSync('public/data/ppp-meta.json', 'utf8')) as { parametros: ParametrosFisicoQuimicos[] };
    assert.ok(meta.parametros.length >= 168);
    assert.equal(meta.parametros.filter((p) => p.solubilidade_mg_l > 0).length, meta.parametros.length);
    assert.equal(meta.parametros.filter((p) => p.log_kow !== undefined).length, meta.parametros.length);
    assert.equal(meta.parametros.filter((p) => p.pka !== undefined || Boolean(p.pka_nota)).length, meta.parametros.length);
    assert.equal(meta.parametros.filter((p) => p.resistencia_chuva_horas !== undefined && Boolean(p.resistencia_chuva_classe)).length, meta.parametros.length);
  });
});
