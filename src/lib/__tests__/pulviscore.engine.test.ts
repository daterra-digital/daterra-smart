import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calcularPulviScore } from '../database/pulviscore.engine.ts';

describe('PulviScore Engine (0–100, 5 pilares e fiabilidade 60% vs 88%)', () => {
  const baseInput = {
    origemDadosCampo: false,
    phAgua: 6.5,
    phAlvoMin: 6.0,
    phAlvoMax: 7.5,
    temExcecaoCuprica: true,
    misturaCompativel: true,
    temBloqueioRegulamentar: false,
    bicoSdrtPct: 50 as const,
    ventoKmh: 7.0,
    distanciaAguaMetros: 20,
    zonaTampaoSpe3Metros: 20,
    deltaTC: 5.0,
  };

  it('atribui fiabilidade 60% em estimativa e 88% quando medido no campo', () => {
    const est = calcularPulviScore(baseInput);
    const campo = calcularPulviScore({ ...baseInput, origemDadosCampo: true, bicoSdrtPct: 90 });

    assert.equal(est.modo_afericao, 'ESTIMATIVA_REFERENCIA');
    assert.equal(est.fiabilidade_dados_pct, 60);
    assert.equal(campo.modo_afericao, 'VALIDADO_CAMPO');
    assert.equal(campo.fiabilidade_dados_pct, 88);
    assert.equal(campo.score_global, 100);
    assert.equal(campo.classificacao, 'EXCELENTE');
    assert.ok(campo.score_global > est.score_global);
  });

  it('degrada o índice quando há pH ácido em calda cúprica, vento alto ou violação SPe3', () => {
    const degradado = calcularPulviScore({
      ...baseInput,
      phAgua: 5.0,
      ventoKmh: 18.0,
      bicoSdrtPct: 0,
      distanciaAguaMetros: 5,
    });

    assert.ok(degradado.score_global < 48);
    assert.equal(degradado.classificacao, 'DEFICIENTE');
    assert.ok(degradado.recomendacoes.some((r) => r.includes('Exceção Cúprica')));
    assert.ok(degradado.recomendacoes.some((r) => r.includes('15,0 km/h')));
    assert.ok(degradado.recomendacoes.some((r) => r.includes('zona tampão')));
  });

  it('devolve exatamente 5 pilares com soma igual ao score_global', () => {
    const res = calcularPulviScore(baseInput);
    assert.equal(res.pilares.length, 5);
    const soma = res.pilares.reduce((acc, p) => acc + p.pontos, 0);
    assert.equal(soma, res.score_global);
  });
});
