import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ALL_OPTION_ID, resolverProdutosListaModo } from '../../features/ppp-consulta/ppp-cascade.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from '../../features/ppp-consulta/ppp-prescricoes-seed.ts';
import {
  filtrarProdutosPesquisaGoogle,
  normalizeSearchText,
  resolverCulturasHomologadasProduto,
  selecionarMelhorPrescricaoParaPesquisa,
} from '../../features/ppp-consulta/ppp-search.helper.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';

describe('Pesquisa Estilo Google PPP (Multi-termo, Sem Acentos & 6 Critérios)', () => {
  const produtos: DimensaoIdentidadeProduto[] = [
    {
      apv_acm: 'AV 1001', tipo_autorizacao: 'AV', nome_comercial: 'ENXOFRE POLI', titular: 'QUIMETAL', estado_sifito: 'EM_VIGOR',
      substancias_ativas: [{ substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'enxofre', estado_aprovacao_ue: 'APROVADA' }, concentracao: 800, unidade_concentracao: 'g/kg' }],
    },
    {
      apv_acm: 'ACP 0219', tipo_autorizacao: 'ACP', nome_comercial: 'ACARTOT', titular: 'AGTOTAL', estado_sifito: 'EM_VIGOR',
      substancias_ativas: [{ substancia: { id_interno: 'f743710b-87f6-4496-b14b-cd45db4ae240', nome_comum_iso: 'hexitiazox', estado_aprovacao_ue: 'APROVADA' }, concentracao: 258.7, unidade_concentracao: 'g/L' }],
    },
  ];

  const basePresc = {
    estado_membro: 'PT' as const, dose_solo_ga_min: 1, dose_solo_ga_max: 2, unidade_ga: 'kg/ha',
    concentracao_min: null, concentracao_max: null, unidade_concentracao: '', dose_eppo_lwa: 'N/D', dose_eppo_trv: 'N/D',
    nota_validade_pais_3d: 'Nota PT.', volume_calda_min_l_ha: 100, volume_calda_max_l_ha: 400, unidade_volume_calda: 'L/ha',
    modo_preparacao_calda: 'Prep.', modo_utilizacao_aplicacao: 'Aplic.', precaucoes_biologicas_mistura: 'Cond.',
    max_aplicacoes: 2, intervalo_minimo_dias: 7, estadios_bbch: 'BBCH 15-69', intervalo_seguranca_dias: 14,
    intervalo_reentrada_horas: 24, zona_tampao_spe3_metros: 10, restricao_abelhas_spe8: 'SPe8', codigos_epi: ['EPI-LU-01'],
    fonte_recolha: 'SIFITO', data_recolha: '22/11/2026',
  };

  const prescricoes: PrescricaoFitofarmaceuticaSeed[] = [
    { ...basePresc, apv_acm: 'AV 1001', estado_sifito: 'EM_VIGOR', funcao: 'Fungicida', eppo_cultura: 'VITVI', nome_cultura_pt: 'Videira', eppo_inimigo: 'UNCINE', nome_inimigo_pt: 'Oídio da videira' },
    { ...basePresc, apv_acm: 'AV 1001', estado_sifito: 'EM_VIGOR', funcao: 'Fungicida', eppo_cultura: 'MALDO', nome_cultura_pt: 'Macieira', eppo_inimigo: 'VENTIN', nome_inimigo_pt: 'Pedrado' },
    { ...basePresc, apv_acm: 'ACP 0219', estado_sifito: 'EM_VIGOR', funcao: 'Acaricida', eppo_cultura: 'SOLTU', nome_cultura_pt: 'Batateira', eppo_inimigo: 'TETRUR', nome_inimigo_pt: 'Ácaros-tetraniquídeos' },
  ];

  const baseItems = resolverProdutosListaModo(prescricoes, ALL_OPTION_ID, ALL_OPTION_ID, produtos);

  it('normaliza acentos e maiúsculas corretamente', () => {
    assert.equal(normalizeSearchText('  Oídio  da  Videira  '), 'oidio da videira');
  });

  it('filtra pelos 6 critérios (produto, substância, autorização, titular, cultura, inimigo) e multi-termo', () => {
    assert.deepEqual(filtrarProdutosPesquisaGoogle(baseItems, prescricoes, 'acartot').map((i) => i.produto.apv_acm), ['ACP 0219']);
    assert.deepEqual(filtrarProdutosPesquisaGoogle(baseItems, prescricoes, 'hexitiazox').map((i) => i.produto.apv_acm), ['ACP 0219']);
    assert.deepEqual(filtrarProdutosPesquisaGoogle(baseItems, prescricoes, '0219').map((i) => i.produto.apv_acm), ['ACP 0219']);
    assert.deepEqual(filtrarProdutosPesquisaGoogle(baseItems, prescricoes, 'quimetal').map((i) => i.produto.apv_acm), ['AV 1001']);
    assert.deepEqual(filtrarProdutosPesquisaGoogle(baseItems, prescricoes, 'batateira').map((i) => i.produto.apv_acm), ['ACP 0219']);
    assert.deepEqual(filtrarProdutosPesquisaGoogle(baseItems, prescricoes, 'oidio').map((i) => i.produto.apv_acm), ['AV 1001']);
    assert.deepEqual(filtrarProdutosPesquisaGoogle(baseItems, prescricoes, 'enxofre macieira').map((i) => i.produto.apv_acm), ['AV 1001']);
    assert.deepEqual(filtrarProdutosPesquisaGoogle(baseItems, prescricoes, 'enxofre batateira'), []);
  });

  it('seleciona a prescrição correspondente ao contexto pesquisado ao abrir produto da lista', () => {
    const match = selecionarMelhorPrescricaoParaPesquisa(prescricoes, 'AV 1001', 'macieira pedrado');
    assert.equal(match?.eppo_cultura, 'MALDO');
    assert.equal(match?.eppo_inimigo, 'VENTIN');
  });

  it('lista todas as culturas homologadas do produto deduplicadas e ordenadas alfabeticamente PT-PT', () => {
    const extra: PrescricaoFitofarmaceuticaSeed[] = [
      ...prescricoes,
      { ...basePresc, apv_acm: 'AV 1001', estado_sifito: 'EM_VIGOR', funcao: 'Fungicida', eppo_cultura: 'VITVI', nome_cultura_pt: 'Videira', eppo_inimigo: 'PLASVI', nome_inimigo_pt: 'Míldio' },
      { ...basePresc, apv_acm: 'AV 1001', estado_sifito: 'EM_VIGOR', funcao: 'Fungicida', eppo_cultura: 'OLEEU', nome_cultura_pt: 'Oliveira', eppo_inimigo: 'SPILOL', nome_inimigo_pt: 'Olho-de-pavão' },
    ];
    assert.deepEqual(resolverCulturasHomologadasProduto(extra, 'AV 1001'), ['Macieira', 'Oliveira', 'Videira']);
  });
});
