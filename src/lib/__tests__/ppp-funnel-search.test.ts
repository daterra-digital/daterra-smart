import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PrescricaoFitofarmaceuticaSeed } from '../../features/ppp-consulta/ppp-prescricoes-seed.ts';
import { resolverEmpresaDistribuidora, extrairCodigoPostalMorada } from '../../features/ppp-consulta/ppp-distribuidores.helper.ts';
import {
  buildFunnelSearchIndex,
  isSeparadorDroneUavVisivel,
  PRINCIPIOS_PROTECAO_INTEGRADA,
  resolverCockpitCultura,
  resolverCockpitInimigo,
  resolverComparativoIntersecao,
  resolverSugestoesPreditivasComIndice,
  resolverSugestoesPreditivasCruzadas,
} from '../../features/ppp-consulta/ppp-funnel-search.helper.ts';
import {
  buildProdutosSearchIndex,
  filtrarProdutosPesquisaComIndice,
  type ProdutoListaItem,
} from '../../features/ppp-consulta/ppp-search.helper.ts';
import { classificarCategoriaInimigoSemantica, splitNomeComumECientifico } from '../../features/ppp-consulta/ppp-inimigo-taxonomia.helper.ts';
import { filtrarListaPorPilulaRapida, getQuickFilterPillsForCatalog, paginarItens } from '../../features/ppp-consulta/ppp-directory.helper.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';

describe('Funil Preditivo Cruzado PPP, Distribuidores & Regra Drone UAV', () => {
  const produtos: DimensaoIdentidadeProduto[] = [
    {
      apv_acm: 'AV 1001',
      tipo_autorizacao: 'AV',
      tabela_sifito_origem: 'SIFITO · Produtos em Vigor',
      nome_comercial: 'COBRE FORTE',
      titular: 'ASCENZA',
      estado_sifito: 'EM_VIGOR',
      substancias_ativas: [
        {
          substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'oxicloreto de cobre', estado_aprovacao_ue: 'APROVADA' },
          concentracao: 500,
          unidade_concentracao: 'g/kg',
        },
      ],
    },
    {
      apv_acm: 'APV 2002',
      tipo_autorizacao: 'APV',
      tabela_sifito_origem: 'SIFITO · Produtos em Vigor',
      nome_comercial: 'DRONE SPRAY',
      titular: 'BAYER',
      estado_sifito: 'EM_VIGOR',
      autorizado_drone_uav: true,
      substancias_ativas: [
        {
          substancia: { id_interno: 'f743710b-87f6-4496-b14b-cd45db4ae240', nome_comum_iso: 'azoxistrobina', estado_aprovacao_ue: 'APROVADA' },
          concentracao: 250,
          unidade_concentracao: 'g/L',
        },
      ],
    },
    {
      apv_acm: 'BIO-BASE-01',
      nome_comercial: 'URTIGA BIOBASE',
      titular: 'DESCONHECIDO_TESTE',
      categoria_fitossanitaria: 'Bioproteção · Substâncias de Base & Bioestimulação',
      substancias_ativas: [
        {
          substancia: { id_interno: '0f91a2c3-87f6-4496-b14b-cd45db4ae240', nome_comum_iso: 'extrato de urtiga', estado_aprovacao_ue: 'APROVADA' },
          concentracao: 100,
          unidade_concentracao: 'g/L',
        },
      ],
    },
  ];

  const basePresc: Omit<PrescricaoFitofarmaceuticaSeed, 'apv_acm' | 'eppo_cultura' | 'nome_cultura_pt' | 'eppo_inimigo' | 'nome_inimigo_pt'> = {
    estado_membro: 'PT', estado_sifito: 'EM_VIGOR', funcao: 'Fungicida',
    dose_solo_ga_min: 1.5, dose_solo_ga_max: 2.5, unidade_ga: 'kg/ha',
    concentracao_min: 200, concentracao_max: 300, unidade_concentracao: 'g/hL',
    dose_eppo_lwa: 'N/D', dose_eppo_trv: 'N/D', nota_validade_pais_3d: 'Nota PT.',
    volume_calda_min_l_ha: 200, volume_calda_max_l_ha: 800, unidade_volume_calda: 'L/ha',
    modo_preparacao_calda: 'WALES', modo_utilizacao_aplicacao: 'Pulverização',
    precaucoes_biologicas_mistura: 'Cond.', max_aplicacoes: 3, intervalo_minimo_dias: 7,
    estadios_bbch: 'BBCH 53-69', intervalo_seguranca_dias: 14, intervalo_reentrada_horas: 24,
    zona_tampao_spe3_metros: 10, restricao_abelhas_spe8: 'SPe8', codigos_epi: ['EPI-LU-01'],
    fonte_recolha: 'SIFITO', data_recolha: '22/11/2026',
  };

  const prescricoes: PrescricaoFitofarmaceuticaSeed[] = [
    { ...basePresc, apv_acm: 'AV 1001', eppo_cultura: 'VITVI', nome_cultura_pt: 'Videira', eppo_inimigo: 'PLASVI', nome_inimigo_pt: 'Míldio da videira' },
    { ...basePresc, apv_acm: 'AV 1001', eppo_cultura: 'VITVI', nome_cultura_pt: 'Videira', eppo_inimigo: 'UNCINE', nome_inimigo_pt: 'Oídio da videira' },
    { ...basePresc, apv_acm: 'APV 2002', eppo_cultura: 'VITVI', nome_cultura_pt: 'Videira', eppo_inimigo: 'PLASVI', nome_inimigo_pt: 'Míldio da videira' },
    { ...basePresc, apv_acm: 'APV 2002', eppo_cultura: 'SOLTU', nome_cultura_pt: 'Batateira', eppo_inimigo: 'PHYTIN', nome_inimigo_pt: 'Míldio da batateira' },
  ];

  it('devolve sugestões preditivas cruzadas (>= 2 caracteres NFD) para Cultura, Inimigo e FRAC/Produto', () => {
    assert.deepEqual(resolverSugestoesPreditivasCruzadas('v', prescricoes, produtos), { culturas: [], inimigos: [], produtos: [] });

    const cultRes = resolverSugestoesPreditivasCruzadas('videira', prescricoes, produtos);
    assert.equal(cultRes.culturas.length, 1);
    assert.equal(cultRes.culturas[0].topInimigos.length, 2);

    const inimRes = resolverSugestoesPreditivasCruzadas('mildio', prescricoes, produtos);
    assert.ok(inimRes.inimigos.length >= 1);
    assert.ok(inimRes.inimigos[0].topCulturas.length >= 1);

    const fracRes = resolverSugestoesPreditivasCruzadas('FRAC M01', prescricoes, produtos);
    assert.equal(fracRes.produtos[0]?.apv_acm, 'AV 1001');
  });

  it('constrói cockpits de Cultura (BBCH), Inimigo (8 Princípios) e Comparativo de Interseção', () => {
    const cult = resolverCockpitCultura('VITVI', prescricoes, produtos);
    assert.ok(cult.janelasBbch.includes('BBCH 53-69'));
    assert.equal(cult.produtos.length, 2);

    const inim = resolverCockpitInimigo('PLASVI', prescricoes);
    assert.ok(inim.alvosBiologicos.includes('Preventivo'));
    assert.equal(PRINCIPIOS_PROTECAO_INTEGRADA.length, 8);

    const comp = resolverComparativoIntersecao('VITVI', 'PLASVI', prescricoes, produtos);
    assert.equal(comp.itens.length, 2);
  });

  it('mapeia Empresa Distribuidora em Portugal em paralelo com a Detentora da Autorização', () => {
    const asc = resolverEmpresaDistribuidora('ASCENZA');
    assert.equal(asc.distribuidora?.nome_comercial, 'ASCENZA Agro, S.A.');
    assert.equal(asc.detentoraAutorizacao, 'ASCENZA');

    const desc = resolverEmpresaDistribuidora('TITULAR_INEXISTENTE');
    assert.equal(desc.distribuidora, null);
    assert.equal(desc.detentoraAutorizacao, 'TITULAR_INEXISTENTE');
  });

  it('aplica a regra estrita de visibilidade do separador 4. Drone UAV (SIFITO vs Bioproteção não-SIFITO)', () => {
    assert.equal(isSeparadorDroneUavVisivel(produtos[0]), false);
    assert.equal(isSeparadorDroneUavVisivel(produtos[1]), true);
    assert.equal(isSeparadorDroneUavVisivel(produtos[2]), true);
  });

  it('utiliza índices NFD pré-computados para sugestões preditivas e filtragem instantânea de produtos', () => {
    const funnelIdx = buildFunnelSearchIndex(prescricoes, produtos);
    const sug = resolverSugestoesPreditivasComIndice('videira', funnelIdx);
    assert.equal(sug.culturas[0]?.key, 'VITVI');

    const listaItems: ProdutoListaItem[] = produtos.map((p) => ({ produto: p, tipoProduto: 'Fungicida', titular: p.titular ?? '' }));
    const prodIdx = buildProdutosSearchIndex(listaItems, prescricoes);
    assert.deepEqual(filtrarProdutosPesquisaComIndice(listaItems, prodIdx, 'mildio videira').map((i) => i.produto.apv_acm), ['AV 1001', 'APV 2002']);
    assert.deepEqual(filtrarProdutosPesquisaComIndice(listaItems, prodIdx, 'oxicloreto').map((i) => i.produto.apv_acm), ['AV 1001']);
  });

  it('classifica corretamente Infestantes (botânicas e herbicidas) vs. Doenças e Pragas, e pagina a 25/página', () => {
    for (const genero of ['Acacia', 'Agrostis', 'Alisma plantago-aquatica', 'Viola arvensis', 'Leersia oryzoides', 'Ammi majus', 'Atriplex patula', 'Artemisia']) {
      assert.equal(classificarCategoriaInimigoSemantica({ label: `Planta (${genero})`, nomeCientifico: genero }), 'Infestante');
    }
    assert.equal(classificarCategoriaInimigoSemantica({ label: 'Alvo Herbicida', funcoesProdutos: new Set(['Herbicida']) }), 'Infestante');
    assert.equal(classificarCategoriaInimigoSemantica({ label: 'Míldio (Plasmopara viticola)', nomeCientifico: 'Plasmopara viticola' }), 'Doença');
    assert.equal(classificarCategoriaInimigoSemantica({ label: 'Traça-da-uva (Lobesia botrana)', nomeCientifico: 'Lobesia botrana' }), 'Praga');

    const sp = splitNomeComumECientifico('Orelha-de-mula (Alisma plantago-aquatica)');
    assert.equal(sp.comum, 'Orelha-de-mula');
    assert.equal(sp.cientifico, 'Alisma plantago-aquatica');

    const items = Array.from({ length: 53 }, (_, i) => i + 1);
    const p1 = paginarItens(items, 1, 25);
    const p3 = paginarItens(items, 3, 25);
    assert.equal(p1.totalPages, 3);
    assert.equal(p1.items.length, 25);
    assert.equal(p3.items.length, 3);
  });

  it('filtra Uso Não Profissional por função agronómica e extrai código-postal da morada do distribuidor', () => {
    assert.deepEqual(getQuickFilterPillsForCatalog('USO_NAO_PROFISSIONAL'), ['Todos', 'Fungicida', 'Inseticida', 'Herbicida', 'Acaricida', 'Repelentes & Outros']);
    const unpLista: ProdutoListaItem[] = [
      { produto: produtos[0], tipoProduto: 'Fungicida', titular: 'COMPO' },
      { produto: produtos[1], tipoProduto: 'Inseticida, Repelente', titular: 'BIOSTASIA' },
      { produto: produtos[2], tipoProduto: 'Repelente (Uso Não Profissional)', titular: 'OUTRA' },
    ];
    assert.equal(filtrarListaPorPilulaRapida(unpLista, 'Fungicida', 'USO_NAO_PROFISSIONAL').length, 1);
    assert.equal(filtrarListaPorPilulaRapida(unpLista, 'Repelentes & Outros', 'USO_NAO_PROFISSIONAL').length, 2);
    assert.equal(extrairCodigoPostalMorada('Zona Industrial da Batalha, Lote 14, 2440-489 Batalha, Portugal'), '2440-489');
  });
});
