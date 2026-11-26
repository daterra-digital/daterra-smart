import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ALL_OPTION_ID,
  expandirPrescricoesCompactas,
  filtrarPrescricoesCascata,
  filtrarPrescricoesPorTipo,
  formatMetricRange,
  getEstadoSifitoBadgeInfo,
  getResultadoCardTheme,
  OUTROS_TIPO_PRODUTO,
  resolverOpcoesCultura,
  resolverOpcoesInimigo,
  resolverOpcoesProduto,
  resolverOpcoesTipoProduto,
  resolverProdutosListaModo,
  SIFITO_FILTRO_OPTIONS,
} from '../../features/ppp-consulta/ppp-cascade.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from '../../features/ppp-consulta/ppp-prescricoes-seed.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';

describe('Cascata Relacional Estrita, Tipo Canónico, Coerência & Dropdowns', () => {
  const produtos: DimensaoIdentidadeProduto[] = [
    { apv_acm: 'AV 1001', tipo_autorizacao: 'AV', nome_comercial: 'ENXOFRE POLI', titular: 'QUIMETAL', estado_sifito: 'EM_VIGOR', substancias_ativas: [{ substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'enxofre', estado_aprovacao_ue: 'APROVADA' }, concentracao: 800, unidade_concentracao: 'g/kg' }] },
    { apv_acm: 'AV 1002', tipo_autorizacao: 'AV', nome_comercial: 'FUNGICIDA B', titular: 'FINCHIM', estado_sifito: 'EM_VIGOR', substancias_ativas: [{ substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'fluaziname', estado_aprovacao_ue: 'APROVADA' }, concentracao: 500, unidade_concentracao: 'g/L' }] },
    { apv_acm: 'AV 2002', tipo_autorizacao: 'AV', nome_comercial: 'HERBICIDA INT', titular: 'BAYER', estado_sifito: 'CANCELADA_INTERDITA', substancias_ativas: [{ substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'glifosato', estado_aprovacao_ue: 'APROVADA' }, concentracao: 360, unidade_concentracao: 'g/L' }] },
  ];

  const basePresc = {
    estado_membro: 'PT' as const, dose_solo_ga_min: 1, dose_solo_ga_max: 2, unidade_ga: 'kg/ha',
    concentracao_min: null, concentracao_max: null, unidade_concentracao: '', dose_eppo_lwa: 'N/D', dose_eppo_trv: 'N/D',
    nota_validade_pais_3d: 'Nota PT.', volume_calda_min_l_ha: 0.5, volume_calda_max_l_ha: 1, unidade_volume_calda: 'L/10m²',
    modo_preparacao_calda: 'Prep.', modo_utilizacao_aplicacao: 'Aplic.', precaucoes_biologicas_mistura: 'Cond.',
    max_aplicacoes: 2, intervalo_minimo_dias: 7, estadios_bbch: 'BBCH 15-69', intervalo_seguranca_dias: 14,
    intervalo_reentrada_horas: 24, zona_tampao_spe3_metros: 10, restricao_abelhas_spe8: 'SPe8', codigos_epi: ['EPI-LU-01'],
    fonte_recolha: 'SIFITO', data_recolha: '22/11/2026',
  };

  const prescricoes: PrescricaoFitofarmaceuticaSeed[] = [
    { ...basePresc, apv_acm: 'AV 1001', estado_sifito: 'EM_VIGOR', funcao: 'Acaricida, Fungicida', eppo_cultura: 'VITVI', eppo_inimigo: 'UNCINE', nome_inimigo_pt: 'Oídio da videira' },
    { ...basePresc, apv_acm: 'AV 1001', estado_sifito: 'EM_VIGOR', funcao: 'Acaricida, Fungicida', eppo_cultura: 'VITVI', eppo_inimigo: 'TETRUR', nome_inimigo_pt: 'Ácaros-tetraniquídeos' },
    { ...basePresc, apv_acm: 'AV 1002', estado_sifito: 'EM_VIGOR', funcao: 'Adjuvante / Molhante, Regulador de crescimento', eppo_cultura: 'VITVI', eppo_inimigo: 'PLASVI', nome_inimigo_pt: 'Míldio' },
    { ...basePresc, apv_acm: 'AV 2002', estado_sifito: 'CANCELADA_INTERDITA', funcao: 'Herbicida', eppo_cultura: 'MALDO', eppo_inimigo: 'VENTIN', nome_inimigo_pt: 'Pedrado' },
  ];

  it('consolida Tipos de Produto e aplica coerência biológica alvo-função', () => {
    const emVigor = filtrarPrescricoesCascata(prescricoes, 'PT', 'EM_VIGOR');
    assert.deepEqual(
      resolverOpcoesTipoProduto(emVigor).map((o) => o.label),
      ['Todos os Tipos', 'Acaricida', 'Fitorregulador', 'Fungicida', OUTROS_TIPO_PRODUTO],
    );
    assert.deepEqual(filtrarPrescricoesPorTipo(emVigor, 'Fungicida').map((p) => p.eppo_inimigo), ['UNCINE']);
    assert.deepEqual(filtrarPrescricoesPorTipo(emVigor, 'Acaricida').map((p) => p.eppo_inimigo), ['TETRUR']);
    assert.deepEqual(
      resolverOpcoesProduto(emVigor, 'VITVI', 'UNCINE', produtos).map((p) => p.label),
      ['ENXOFRE POLI (AV 1001)'],
    );
  });

  it('exibe as 5 etiquetas SIFITO, cores WCAG e formatação decimal', () => {
    assert.equal(SIFITO_FILTRO_OPTIONS.length, 5);
    assert.equal(formatMetricRange(0.5, 1, 'L/10m²', 0), '0,5–1 L/10m²');
    assert.equal(formatMetricRange(null, null, '', 0), 'N/D');
    assert.ok(getResultadoCardTheme('EM_VIGOR', 'EM_VIGOR').cardClass.includes('bg-[#123c2b]'));
    assert.ok(getResultadoCardTheme('CANCELADA_INTERDITA', 'CANCELADA_INTERDITA').cardClass.includes('bg-red-700'));
    assert.equal(getEstadoSifitoBadgeInfo('CANCELADA_INTERDITA').bloqueiaExportacao, true);
    assert.equal(resolverOpcoesCultura(prescricoes, new Map()).length, 2);
    assert.equal(resolverOpcoesInimigo(prescricoes, 'VITVI', new Map()).length, 3);
    assert.equal(resolverOpcoesInimigo(prescricoes, ALL_OPTION_ID, new Map()).length, 4);
    const emVigor = filtrarPrescricoesCascata(prescricoes, 'PT', 'EM_VIGOR');
    const lista = resolverProdutosListaModo(emVigor, ALL_OPTION_ID, ALL_OPTION_ID, produtos);
    assert.deepEqual(lista.map((item) => item.produto.apv_acm), ['AV 1001', 'AV 1002']);
    assert.deepEqual(lista.map((item) => item.titular), ['QUIMETAL', 'FINCHIM']);
    assert.deepEqual(lista.map((item) => item.tipoProduto), ['Acaricida, Fungicida', 'Fitorregulador']);
    assert.deepEqual(
      filtrarPrescricoesPorTipo([...emVigor, { ...basePresc, apv_acm: 'AV 1001', estado_sifito: 'EM_VIGOR', funcao: 'Fungicida', eppo_cultura: 'VITVI', eppo_inimigo: 'SCAPTI', nome_inimigo_pt: 'Cicadela-da-vinha', nome_inimigo_sci: 'Scaphoideus titanus' }], 'Fungicida').map((p) => p.eppo_inimigo),
      ['UNCINE'],
    );
  });

  it('expande tuplos compactos preservando funcao, unidade de calda e colunas extras SIFITO', () => {
    const exp = expandirPrescricoesCompactas({
      data_recolha: '22/11/2026', conds: ['Sem abelhas'], funcoes: ['Regulador de crescimento'], volUnits: ['L/10m²'],
      extras: [['Sit', 'Protegida', 'Sim', 'S', 'Associação', 'Uso profissional', 'BBCH 51-85', 'Pulverização', '2022-12-02', '2027-08-31', '2028-02-28', '2029-02-28'].join('\u001f')],
      rows: [['AV 2083', 0, 'CUUMA', 'BEMITA', 7.5, 19, 'mL/10m²', null, null, '', 0.5, 1, 4, 7, 1, 0, 'BBCH 51-85', 5, 0, 0, 0, 0]],
    });
    assert.equal(exp[0].funcao, 'Fitorregulador');
    assert.equal(exp[0].unidade_volume_calda, 'L/10m²');
    assert.equal(exp[0].ambiente_cultivo, 'Protegida');
    assert.equal(exp[0].uso_menor, 'Sim');
    assert.equal(exp[0].tecnica_equipamento, 'Pulverização');
    assert.equal(exp[0].autorizacao_finalidade, '2022-12-02');
  });

  it('agrupa e filtra culturas e inimigos pelo nome_cientifico canónico sem duplicações', () => {
    const cults = new Map([
      ['VITVI', { id: 'VITVI', label: 'Videira (Vitis vinifera)', code: 'VITVI', nome_cientifico: 'Vitis vinifera' }],
    ]);
    const inims = new Map([
      ['GUIGBI', { id: 'GUIGBI', label: 'Podridão-negra (Phyllosticta ampelicida)', code: 'GUIGBI', nome_cientifico: 'Guignardia bidwellii' }],
      ['PHYLAM', { id: 'PHYLAM', label: 'Podridão-negra (Phyllosticta ampelicida)', code: 'PHYLAM', nome_cientifico: 'Phyllosticta ampelicida' }],
    ]);
    const list: PrescricaoFitofarmaceuticaSeed[] = [
      { ...basePresc, apv_acm: 'AV 1001', estado_sifito: 'EM_VIGOR', eppo_cultura: 'VITVI', eppo_inimigo: 'GUIGBI' },
      { ...basePresc, apv_acm: 'AV 1002', estado_sifito: 'EM_VIGOR', eppo_cultura: 'VITVI', eppo_inimigo: 'PHYLAM' },
    ];
    const opInims = resolverOpcoesInimigo(list, 'vitis vinifera', inims, cults);
    assert.equal(opInims.length, 1);
    assert.equal(opInims[0].id, 'phyllosticta ampelicida');
    assert.deepEqual(resolverOpcoesProduto(list, 'vitis vinifera', 'phyllosticta ampelicida', produtos, cults, inims).map((p) => p.id), ['AV 1001', 'AV 1002']);
  });
});
