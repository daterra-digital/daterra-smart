import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  agruparCulturasInimigosProduto,
  filtrarCulturasInimigos,
  paginarCulturasInimigos,
} from '../../features/ppp-consulta/ppp-culturas-inimigos.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from '../../features/ppp-consulta/ppp-prescricoes-seed.ts';

const basePresc: Omit<
  PrescricaoFitofarmaceuticaSeed,
  'eppo_cultura' | 'eppo_inimigo' | 'nome_cultura_pt' | 'nome_cultura_sci' | 'nome_inimigo_pt' | 'nome_inimigo_sci'
> = {
  estado_membro: 'PT',
  apv_acm: 'AV 1001',
  estado_sifito: 'EM_VIGOR',
  funcao: 'Fungicida',
  dose_solo_ga_min: 0.5,
  dose_solo_ga_max: 1.5,
  unidade_ga: 'kg/ha',
  concentracao_min: 0.2,
  concentracao_max: 0.5,
  unidade_concentracao: 'L/hL',
  dose_eppo_lwa: 'N/D',
  dose_eppo_trv: 'N/D',
  nota_validade_pais_3d: 'Nota PT.',
  volume_calda_min_l_ha: 300,
  volume_calda_max_l_ha: 1000,
  unidade_volume_calda: 'L/ha',
  modo_preparacao_calda: 'Prep.',
  modo_utilizacao_aplicacao: 'Aplic.',
  precaucoes_biologicas_mistura: 'Cond.',
  max_aplicacoes: 2,
  intervalo_minimo_dias: 7,
  estadios_bbch: 'BBCH 15-69',
  intervalo_seguranca_dias: 14,
  intervalo_reentrada_horas: 24,
  zona_tampao_spe3_metros: 10,
  restricao_abelhas_spe8: 'SPe8',
  codigos_epi: ['EPI-LU-01'],
  fonte_recolha: 'SIFITO',
  data_recolha: '22/11/2026',
};

describe('Culturas e Inimigos Homologados (Agrupamento, 4 Parâmetros, Pesquisa & Paginação 8)', () => {
  const prescricoes: PrescricaoFitofarmaceuticaSeed[] = [
    { ...basePresc, eppo_cultura: 'VITVI', nome_cultura_pt: 'Videira', nome_cultura_sci: 'Vitis vinifera', eppo_inimigo: 'UNCINE', nome_inimigo_pt: 'Oídio da videira', nome_inimigo_sci: 'Erysiphe necator' },
    { ...basePresc, eppo_cultura: 'VITVI', nome_cultura_pt: 'Videira', nome_cultura_sci: 'Vitis vinifera', eppo_inimigo: 'PLASVI', nome_inimigo_pt: 'Míldio', nome_inimigo_sci: 'Plasmopara viticola', intervalo_seguranca_dias: 1, concentracao_min: null, concentracao_max: null, unidade_concentracao: '' },
    { ...basePresc, eppo_cultura: 'MALDO', nome_cultura_pt: 'Macieira', nome_cultura_sci: 'Malus domestica', eppo_inimigo: 'VENTIN', nome_inimigo_pt: 'Pedrado', nome_inimigo_sci: 'Venturia inaequalis' },
    { ...basePresc, eppo_cultura: 'PYUCO', nome_cultura_pt: 'Pereira', nome_cultura_sci: 'Pyrus communis', eppo_inimigo: 'VENTPI', nome_inimigo_pt: 'Pedrado-da-pereira', nome_inimigo_sci: 'Venturia pyrina' },
  ];

  it('agrupa por grupo agronómico e formata os 4 parâmetros regulamentares em PT-PT', () => {
    const grupos = agruparCulturasInimigosProduto(prescricoes);
    assert.deepEqual(grupos.map((g) => `${g.grupo} (${g.culturas.length})`), ['Vinha (1)', 'Fruteiras (2)']);
    assert.deepEqual(grupos[1].culturas.map((c) => c.culturaLabel), ['Macieira (Malus domestica)', 'Pereira (Pyrus communis)']);

    const vinhaCombs = grupos[0].culturas[0].combinacoes;
    assert.deepEqual(vinhaCombs.map((c) => c.inimigoLabel), ['Míldio (Plasmopara viticola)', 'Oídio da videira (Erysiphe necator)']);
    assert.equal(vinhaCombs[0].doseAutorizada, '0,50–1,50 kg/ha');
    assert.equal(vinhaCombs[0].concentracao, 'N/D');
    assert.equal(vinhaCombs[0].volumeCalda, '300–1000 L/ha');
    assert.equal(vinhaCombs[0].intervaloSeguranca, '1 dia');
    assert.equal(vinhaCombs[1].concentracao, '200–500 mL/hL');
    assert.equal(vinhaCombs[1].intervaloSeguranca, '14 dias');
  });

  it('pesquisa sem acentos por cultura e por inimigo (transversal e por grupo) e pagina de 8 em 8', () => {
    const grupos = agruparCulturasInimigosProduto(prescricoes);
    assert.equal(filtrarCulturasInimigos(grupos, null, '').length, 0);

    const porOidio = filtrarCulturasInimigos(grupos, null, 'oidio');
    assert.equal(porOidio.length, 1);
    assert.equal(porOidio[0].combinacoes.length, 1);
    assert.equal(porOidio[0].combinacoes[0].inimigoKey, 'erysiphe necator');

    const porPedradoFruteiras = filtrarCulturasInimigos(grupos, 'Fruteiras', 'pedrado');
    assert.equal(porPedradoFruteiras.length, 2);

    const horticolasFixture: ReadonlyArray<readonly [string, string, string]> = [
      ['SOLTU', 'Batateira', 'Solanum tuberosum'], ['SOLLY', 'Tomateiro', 'Solanum lycopersicum'],
      ['LACSA', 'Alface', 'Lactuca sativa'], ['ALLCE', 'Cebola', 'Allium cepa'],
      ['ALLSA', 'Alho', 'Allium sativum'], ['CPSAN', 'Pimento', 'Capsicum annuum'],
      ['CUMSA', 'Pepino', 'Cucumis sativus'], ['SOLME', 'Beringela', 'Solanum melongena'],
      ['DAUCA', 'Cenoura', 'Daucus carota'], ['SPQOL', 'Espinafre', 'Spinacia oleracea'],
    ];
    const dezHorticolas: PrescricaoFitofarmaceuticaSeed[] = horticolasFixture.map(([eppo, pt, sci]) => ({
      ...basePresc, eppo_cultura: eppo, nome_cultura_pt: pt, nome_cultura_sci: sci,
      eppo_inimigo: 'PHYTIN', nome_inimigo_pt: 'Míldio', nome_inimigo_sci: 'Phytophthora infestans',
    }));
    const grupos10 = agruparCulturasInimigosProduto(dezHorticolas);
    const todas = filtrarCulturasInimigos(grupos10, 'Hortícolas', '');
    const p1 = paginarCulturasInimigos(todas, 1);
    const p2 = paginarCulturasInimigos(todas, 2);
    assert.equal(p1.items.length, 8);
    assert.equal(p1.totalPages, 2);
    assert.equal(p2.items.length, 2);
    assert.equal(p2.start, 9);
    assert.equal(p2.end, 10);
  });
});
