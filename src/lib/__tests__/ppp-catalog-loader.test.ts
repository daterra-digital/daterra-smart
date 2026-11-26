import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  carregarEcossistemaPpp,
  enriquecerProdutosSifito,
  normalizarEntradaNaoSifito,
  resolverParecerSeguro,
  segregarCatalogosPorAmbito,
  type PppEnrichmentTagsPayload,
  type RawNonSifitoEntrada,
} from '../../features/ppp-consulta/ppp-catalog-loader.helper.ts';
import {
  correspondeFiltroBioprotecao,
  getEstadoVisualSemantica,
  resolverFormulacaoCanonicoTab2,
  resolverFuncaoAgronomicaBioprotecao,
} from '../../features/ppp-consulta/ppp-estado-visual.helper.ts';
import { PppDatabaseRepository } from '../../lib/database/ppp-database.repository.ts';
import { isSeparadorDroneUavVisivel } from '../../features/ppp-consulta/ppp-funnel-search.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from '../../features/ppp-consulta/ppp-prescricoes-seed.ts';
import type { PppCatalogDexieDatabase } from '../../lib/database/ppp-dexie.store.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';

describe('Fase B · ETL, Loader Resiliente, Segregação de Catálogos & Tags', () => {
  const baseProdutos: DimensaoIdentidadeProduto[] = [
    {
      apv_acm: 'ACP 0172', tipo_autorizacao: 'ACP', tabela_sifito_origem: 'SIFITO · Produtos em Vigor',
      nome_comercial: 'DOCTRIN 32', titular: 'ASCENZA', ambito_utilizacao: 'Uso profissional',
      substancias_ativas: [{ substancia: { id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', nome_comum_iso: 'enxofre', estado_aprovacao_ue: 'APROVADA' }, concentracao: 800, unidade_concentracao: 'g/kg' }],
    },
    {
      apv_acm: 'AV 2345', tipo_autorizacao: 'AV', tabela_sifito_origem: 'SIFITO · Produtos em Vigor',
      nome_comercial: 'MIRINGO PRAYS', titular: 'ASCENZA', ambito_utilizacao: 'Uso profissional',
      substancias_ativas: [{ substancia: { id_interno: 'f743710b-87f6-4496-b14b-cd45db4ae240', nome_comum_iso: 'feromonas', estado_aprovacao_ue: 'APROVADA' }, concentracao: 10, unidade_concentracao: 'g/kg' }],
    },
    {
      apv_acm: 'AV 9001', tipo_autorizacao: 'AV', tabela_sifito_origem: 'SIFITO · Produtos em Vigor',
      nome_comercial: 'JARDIM CASA', titular: 'ASCENZA', ambito_utilizacao: 'Uso não profissional - linha jardins e hortas familiares',
      substancias_ativas: [{ substancia: { id_interno: '11111111-1111-4111-8111-111111111111', nome_comum_iso: 'piretrinas', estado_aprovacao_ue: 'APROVADA' }, concentracao: 20, unidade_concentracao: 'g/L' }],
    },
  ];

  const basePresc: PrescricaoFitofarmaceuticaSeed = {
    estado_membro: 'PT', apv_acm: 'ACP 0172', estado_sifito: 'EM_VIGOR', funcao: 'Fungicida',
    eppo_cultura: 'VITVI', nome_cultura_pt: 'Videira', eppo_inimigo: 'UNCINE', nome_inimigo_pt: 'Oídio',
    dose_solo_ga_min: 2, dose_solo_ga_max: 4, unidade_ga: 'kg/ha', concentracao_min: null, concentracao_max: null,
    unidade_concentracao: '', dose_eppo_lwa: 'N/D', dose_eppo_trv: 'N/D', nota_validade_pais_3d: 'PT',
    volume_calda_min_l_ha: 200, volume_calda_max_l_ha: 800, unidade_volume_calda: 'L/ha',
    modo_preparacao_calda: 'WALES', modo_utilizacao_aplicacao: 'Pulverização', precaucoes_biologicas_mistura: 'Cond.',
    max_aplicacoes: 3, intervalo_minimo_dias: 7, estadios_bbch: 'BBCH 15-75', intervalo_seguranca_dias: 7,
    intervalo_reentrada_horas: 24, zona_tampao_spe3_metros: 5, restricao_abelhas_spe8: 'SPe8',
    codigos_epi: ['EPI-LU-01'], fonte_recolha: 'SIFITO', data_recolha: '22/11/2026',
  };

  it('enriquece ACP 0172 e AV 2345 com Linha Blexia · Ascenza e MPB mantendo-os em Fitofarmacêuticos (DGAV)', () => {
    const tags: PppEnrichmentTagsPayload = {
      byApv: {
        'ACP 0172': { tags: ['Modo de Produção Biológico'], linha_comercial: 'Linha Blexia · Ascenza' },
        'AV 2345': { tags: ['Linha Blexia · Ascenza'], linha_comercial: 'Linha Blexia · Ascenza' },
      },
    };
    const enr = enriquecerProdutosSifito(baseProdutos, tags);
    assert.ok(enr[0].distintivos_complementares?.includes('Modo de Produção Biológico'));
    assert.ok(enr[0].distintivos_complementares?.includes('Linha Blexia · Ascenza'));
    assert.ok(enr[1].distintivos_complementares?.includes('Linha Blexia · Ascenza'));

    const seg = segregarCatalogosPorAmbito(enr, [], [{ apv_acm: 'AV 9001', nome_comercial: 'JARDIM CASA' }], [basePresc, { ...basePresc, apv_acm: 'AV 2345' }, { ...basePresc, apv_acm: 'AV 9001' }], '22/11/2026');
    assert.deepEqual(seg.produtosSifito.map((p) => p.apv_acm), ['ACP 0172', 'AV 2345']);
    assert.deepEqual(seg.produtosUsoNaoProfissional.map((p) => p.apv_acm), ['AV 9001']);
  });

  it('normaliza entradas de Bioproteção com UUID v4, exclui PetLine e ativa 4. Drone UAV apenas em Bioproteção', () => {
    const rawBio: RawNonSifitoEntrada[] = [
      { id: 'BIO-1', nome_comercial: 'BProtect', tipo_formulacao: 'SC', autorizado_drone_uav: true, substancia_nome: 'Quitosano', concentracao: 50, unidade_concentracao: 'g/L' },
      { id: 'PET-1', nome_comercial: 'PetLine Care', tipo_formulacao: 'SL', autorizado_drone_uav: false, categoria_fitossanitaria: 'PetLine' },
    ];
    const seg = segregarCatalogosPorAmbito(baseProdutos, rawBio, [{ id: 'UNP-BIO-REPELL', nome_comercial: 'Repell', autorizado_drone_uav: false, categoria_fitossanitaria: 'Repelente (Uso Não Profissional)' }], [basePresc], '22/11/2026');

    assert.equal(seg.produtosBioprotecao.length, 1);
    assert.equal(seg.produtosBioprotecao[0].nome_comercial, 'BProtect');
    assert.equal(isSeparadorDroneUavVisivel(seg.produtosBioprotecao[0]), true);
    assert.equal(isSeparadorDroneUavVisivel(baseProdutos[0]), false);
    assert.equal(isSeparadorDroneUavVisivel(seg.produtosUsoNaoProfissional[0]), false);

    const norm = normalizarEntradaNaoSifito(rawBio[0], 0, '22/11/2026');
    assert.match(norm.produto.substancias_ativas[0].substancia.id_interno, /^[0-9a-f-]{36}$/i);
    assert.ok(norm.prescricoes.length >= 1);
  });

  it('mantém resiliência via Promise.allSettled quando os 3 JSONs auxiliares falham offline', async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const u = String(input);
      if (u.includes('ppp-produtos.json')) return new Response(JSON.stringify(baseProdutos), { status: 200 });
      if (u.includes('ppp-finalidades-autorizadas.json')) return new Response(JSON.stringify({ data_recolha: '22/11/2026', conds: ['OK'], rows: [] }), { status: 200 });
      throw new Error('offline-aux-unavailable');
    }) as typeof fetch;

    try {
      const fakeDexie = { kv_store: { get: async () => undefined, put: async () => undefined } } as unknown as PppCatalogDexieDatabase;
      const res = await carregarEcossistemaPpp(fakeDexie, false);
      assert.equal(res.produtosSifito.length, 2);
      assert.equal(res.produtosBioprotecao.length, 0);
      assert.equal(res.produtosUsoNaoProfissional.length, 0);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('valida os 3 JSONs gerados em public/data/ (40 produtos em Bioproteção, desdobramento Biostasia e exceção Blexia)', () => {
    const bio = JSON.parse(readFileSync('public/data/ppp-bioprotecao.json', 'utf8')) as Array<{
      nome_comercial: string; gama?: string; titular?: string; funcao_agronomica?: string; autorizado_drone_uav?: boolean;
    }>;
    const unp = JSON.parse(readFileSync('public/data/ppp-uso-nao-profissional.json', 'utf8')) as Array<{ nome_comercial: string }>;
    const tags = JSON.parse(readFileSync('public/data/ppp-enrichment-tags.json', 'utf8')) as PppEnrichmentTagsPayload;

    assert.equal(bio.length, 40);
    assert.equal(bio.filter((b) => b.titular === 'BIOSTASIA').length, 36);
    assert.equal(bio.filter((b) => b.titular === 'ASCENZA').length, 4);
    assert.ok(bio.every((b) => b.autorizado_drone_uav === true));
    assert.ok(!bio.some((b) => /petline|petwash|repell|land control/i.test(`${b.gama ?? ''} ${b.nome_comercial}`)));

    const bioGrowthOrig = bio.find((b) => b.nome_comercial === 'BioGrowth Original');
    const bProtectNeem = bio.find((b) => b.nome_comercial === 'BProtect Neem');
    assert.equal(bioGrowthOrig?.funcao_agronomica, 'Bioestimulação & Nutrição');
    assert.equal(bProtectNeem?.funcao_agronomica, 'Bioproteção & Defesas');

    const funcoes = new Set(bio.map((b) => b.funcao_agronomica).filter(Boolean));
    for (const f of ['Bioestimulação & Nutrição', 'Bioproteção & Defesas', 'Substâncias de Base', 'Condicionadores de Calda']) {
      assert.ok(funcoes.has(f), `Função agronómica em falta: ${f}`);
    }

    assert.ok(unp.some((u) => u.nome_comercial === 'Repell') && unp.some((u) => u.nome_comercial === 'Land Control'));
    assert.equal(tags.byApv['ACP 0172']?.linha_comercial, 'Linha Blexia · Ascenza');
    assert.equal(tags.byApv['AV 2345']?.linha_comercial, 'Linha Blexia · Ascenza');
  });

  it('abre a ficha de detalhe em Bioproteção & Bioestimulação com 4. Drone UAV ativo e mantém estado inicial limpo sem seleção', () => {
    const rawBio: RawNonSifitoEntrada = {
      id: 'BLEXIA-CARPET', nome_comercial: 'Carpet', titular: 'ASCENZA', tipo_formulacao: 'WP',
      autorizado_drone_uav: true, substancia_nome: 'Caulino', concentracao: 950, unidade_concentracao: 'g/kg',
      tags_enriquecimento: ['Linha Blexia · Ascenza', 'Modo de Produção Biológico'],
    };
    const norm = normalizarEntradaNaoSifito(rawBio, 0, '22/11/2026');
    const repoVazio = new PppDatabaseRepository();

    assert.equal(resolverParecerSeguro(repoVazio, [norm.produto], '', null), null);
    const parecerBio = resolverParecerSeguro(repoVazio, [norm.produto], norm.produto.apv_acm, norm.prescricoes[0]);
    assert.ok(parecerBio !== null);
    assert.equal(parecerBio?.produto.nome_comercial, 'Carpet');
    assert.equal(isSeparadorDroneUavVisivel(parecerBio?.produto), true);
  });

  it('aplica filtros por modo de ação em Bioproteção, paleta semântica de estado e formulação canónica DP sem OUTRO', () => {
    const bioEst: DimensaoIdentidadeProduto = {
      apv_acm: 'BIO-1', nome_comercial: 'BioGrowth Radicular & Foliar',
      ambito_utilizacao: 'Bioestimulante CE', categoria_fitossanitaria: 'Bioproteção & Bioestimulação',
      substancias_ativas: baseProdutos[0].substancias_ativas,
    };
    assert.equal(resolverFuncaoAgronomicaBioprotecao(bioEst), 'Bioestimulante');
    assert.equal(correspondeFiltroBioprotecao(bioEst, 'Bioestimulação & Nutrição'), true);
    assert.equal(correspondeFiltroBioprotecao(bioEst, 'Substâncias de Base'), false);

    assert.equal(getEstadoVisualSemantica('EM_VIGOR').label, 'Autorização Válida');
    assert.equal(getEstadoVisualSemantica('CANCELADA_VENDA_PERMITIDA').label, 'Venda Permitida');
    assert.equal(getEstadoVisualSemantica('CANCELADA_USO_PERMITIDO').label, 'Uso Permitido');
    assert.equal(getEstadoVisualSemantica('CANCELADA_INTERDITA').label, 'Uso Interdito');

    const bagoDeOuro: DimensaoIdentidadeProduto = {
      apv_acm: 'AV 0001', nome_comercial: 'BAGO DE OURO 98,5%', tipo_formulacao: 'DP',
      substancias_ativas: baseProdutos[0].substancias_ativas,
    };
    const formDesc = resolverFormulacaoCanonicoTab2(bagoDeOuro, {
      ordem_wales: [{ ordem: 1, apv_acm: 'AV 0001', nome_comercial: 'BAGO DE OURO 98,5%', formulacao: 'OUTRO' }],
      ph_alvo_recomendado: { min: 5, max: 6.5 }, compativel: true, alertas: [],
    });
    assert.equal(formDesc.sigla, 'DP');
    assert.equal(formDesc.textoCompleto, 'DP — Pó polvilhável');
  });
});
