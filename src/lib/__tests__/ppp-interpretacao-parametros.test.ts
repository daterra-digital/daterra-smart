import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { agruparCulturasInimigosProduto } from '../../features/ppp-consulta/ppp-culturas-inimigos.helper.ts';
import {
  formatKocPt, formatSolubilidadePt, interpretarChuvaPratica, interpretarDt50Pratico,
  interpretarGusPratico, interpretarHidrolisePratica, interpretarKocPratico,
  interpretarLogKowPratico, interpretarPkaPratico, interpretarSolubilidadePratica,
} from '../../features/ppp-consulta/ppp-interpretacao-parametros.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from '../../features/ppp-consulta/ppp-prescricoes-seed.ts';
import { formatTipoProdutoBadgeLabel, getFormulacaoDescricao } from '../../features/ppp-consulta/ppp-terminologia-legivel.helper.ts';

describe('Interpretação Prática Físico-Química, Armadilhas & Finalidades Diferenciais', () => {
  it('formata solubilidade < 0,01 a 4 casas decimais PT-PT e Koc com separador de milhares', () => {
    assert.equal(formatSolubilidadePt(0.0002), '0,0002 mg/L (20 °C)');
    assert.equal(formatSolubilidadePt(36), '36,00 mg/L (20 °C)');
    assert.equal(formatKocPt(10240000), '10 240 000');
    assert.equal(formatKocPt(3627), '3 627');
  });

  it('gera interpretações operacionais práticas para solubilidade, chuva, log Kow, pKa, hidrólise, GUS, DT50 e Koc', () => {
    assert.ok(interpretarSolubilidadePratica(0.0002).includes('agitação contínua'));
    assert.ok(interpretarChuvaPratica(1.5, 'Elevada (1–2 h sem chuva)').includes('Secagem e fixação rápidas'));
    assert.ok(interpretarLogKowPratico(6.2).includes('Lipofílico'));
    assert.ok(interpretarPkaPratico(undefined, 'Não ionizável').includes('eficácia química estável'));
    assert.ok(interpretarPkaPratico(3.5).includes('Ácido fraco'));
    assert.ok(interpretarHidrolisePratica(true).includes('pH > 7,5'));
    assert.ok(interpretarGusPratico(3.1, 'Alto').includes('solos arenosos'));
    assert.ok(interpretarDt50Pratico(90).includes('Persistência prolongada'));
    assert.ok(interpretarKocPratico(10240000).includes('Fortemente adsorvido'));
  });

  it('traduz rótulos de armadilhas DECIS TRAP e diferencia múltiplas épocas na mesma cultura + inimigo', () => {
    assert.equal(formatTipoProdutoBadgeLabel('Outros (Adjuvantes / Pós-colheita / Diversos)', 'DECIS TRAP'), 'Atraente / Armadilha');
    assert.equal(getFormulacaoDescricao('XX', true).textoCompleto, 'XX — Armadilha pronta a usar');

    const base = {
      estado_membro: 'PT', apv_acm: 'AV 0001', estado_sifito: 'EM_VIGOR' as const, funcao: 'Inseticida',
      eppo_cultura: 'MALDO', nome_cultura_pt: 'Macieira', eppo_inimigo: 'CYDIPO', nome_inimigo_pt: 'Bichado-da-fruta',
      dose_solo_ga_min: 1.5, dose_solo_ga_max: 2.0, unidade_ga: 'L/ha', concentracao_min: null, concentracao_max: null,
      unidade_concentracao: '', dose_eppo_lwa: 'N/D', dose_eppo_trv: 'N/D', nota_validade_pais_3d: 'PT',
      volume_calda_min_l_ha: 500, volume_calda_max_l_ha: 1000, unidade_volume_calda: 'L/ha',
      modo_preparacao_calda: 'WALES', modo_utilizacao_aplicacao: 'Pulverização', precaucoes_biologicas_mistura: 'Cond.',
      max_aplicacoes: 2, intervalo_minimo_dias: 14, estadios_bbch: 'BBCH 69-75', intervalo_seguranca_dias: 14,
      intervalo_reentrada_horas: 24, zona_tampao_spe3_metros: 10, restricao_abelhas_spe8: 'SPe8', codigos_epi: ['EPI-LU-01'],
      fonte_recolha: 'SIFITO', data_recolha: '22/11/2026',
    } as PrescricaoFitofarmaceuticaSeed;

    const grupos = agruparCulturasInimigosProduto([
      { ...base, epoca_fenologica: '1.ª geração (BBCH 69–71)' },
      { ...base, epoca_fenologica: '2.ª geração (BBCH 73–79)' },
    ]);
    assert.equal(grupos[0].culturas[0].combinacoes.length, 2);
    assert.ok(grupos[0].culturas[0].combinacoes[0].inimigoLabel.includes('1.ª geração'));
    assert.ok(grupos[0].culturas[0].combinacoes[1].inimigoLabel.includes('2.ª geração'));
  });
});
