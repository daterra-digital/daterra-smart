import { startTransition, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { avaliarMisturaCalda, type ResultadoCompatibilidadeCalda } from '../../lib/database/ppp-compatibility.engine.ts';
import type { PppDatabaseRepository } from '../../lib/database/ppp-database.repository.ts';
import { PppCatalogDexieDatabase } from '../../lib/database/ppp-dexie.store.ts';
import type { ParecerTecnicoPpp } from '../../lib/database/ppp-query-engine.service.ts';
import { inicializarCatalogoPppOffline, sincronizarDadosPppOffline, type PppSyncPayload } from '../../lib/database/ppp-sync.service.ts';
import type { EtlBatchEnvelope } from '../../lib/etl/etl-orchestrator.service.ts';
import type { EcotoxicologiaEfsa, LmrComunitario } from '../../lib/models/enriquecimento-cientifico.schema.ts';
import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData';
import { ALL_OPTION_ID, expandirPrescricoesCompactas, getCanonicoTaxonKey, getEstadoSifitoBadgeInfo, resolverOpcoesCultura, resolverOpcoesInimigo, type CompactPrescricoesPayload, type SifitoFiltroEstado, type TaxonOption } from './ppp-cascade.helper';
import { carregarEcossistemaPpp, readOrFetchSafe, resolverParecerSeguro, type PppCatalogoModo } from './ppp-catalog-loader.helper';
import { buildCatalogoPrecomputadoBundle } from './ppp-catalogo-cache.helper';
import { EMPTY_PPP_PAYLOAD } from './ppp-default-seed';
import { agruparCulturasInimigosProduto, type GrupoCulturasInimigos } from './ppp-culturas-inimigos.helper';
import { resolverSugestoesPreditivasComIndice, type PrecomputedFunnelIndex, type SugestoesPreditivasCruzadas } from './ppp-funnel-search.helper';
import { SDRT_BICOS_OPTIONS, type PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import { filtrarProdutosPesquisaComIndice, selecionarMelhorPrescricaoParaPesquisa, type ProdutoListaItem } from './ppp-search.helper';

interface CatalogMetaShape {
  readonly gerado_em_iso?: string; readonly parametros?: PppSyncPayload['parametros']; readonly stewardship?: PppSyncPayload['stewardship'];
  readonly eppo_taxons?: { readonly culturas?: readonly TaxonOption[]; readonly inimigos?: readonly TaxonOption[] };
  readonly lmrs?: ReadonlyArray<Omit<LmrComunitario, 'data_entrada_vigor'> & { readonly data_entrada_vigor: string | Date }>;
  readonly ecotoxicologia?: readonly EcotoxicologiaEfsa[];
}
export const formatPtNumber = (value: number, decimals = 2): string => new Intl.NumberFormat('pt-PT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false }).format(value);
const wrapEnvelope = <T>(sourceId: string, dados: T[]): EtlBatchEnvelope<T>[] => (dados.length === 0 ? [] : [{ source_id: sourceId, status: 'SUCESSO', executado_em: new Date().toISOString(), duracao_ms: 0, registos_validos: dados.length, registos_quarentena: 0, dados, atribuicao_legal: { texto_atribuicao: null, referencia_apa: null } }]);

export interface UsePppCatalogoResult {
  readonly isLoading: boolean; readonly errorMessage: string | null;
  readonly catalogoModo: PppCatalogoModo; readonly setCatalogoModo: (modo: PppCatalogoModo) => void;
  readonly catalogoCounts: { readonly sifito: number; readonly bioprotecao: number; readonly usoNaoProfissional: number };
  readonly culturaOptions: CatalogSelectOption[]; readonly inimigoOptions: CatalogSelectOption[];
  readonly todosProdutosOptions: CatalogSelectOption[]; readonly sdrtOptions: CatalogSelectOption[];
  readonly estadoMembro: string; readonly filtroSifito: SifitoFiltroEstado; readonly setFiltroSifito: (f: SifitoFiltroEstado) => void;
  readonly selectedEppo: string; readonly selectedInimigo: string; readonly selectedApv: string;
  readonly isTelaInicialBase: boolean; readonly isSearchListOpen: boolean; readonly listaProdutosFiltrados: readonly ProdutoListaItem[];
  readonly searchQuery: string; readonly setSearchQuery: (q: string) => void;
  readonly sugestoesPreditivas: SugestoesPreditivasCruzadas; readonly funnelIndex: PrecomputedFunnelIndex;
  readonly canVoltarLista: boolean; readonly selecionarProdutoDaLista: (apv: string) => void;
  readonly voltarParaLista: () => void; readonly voltarAoInicio: (scroll?: boolean) => void;
  readonly selecionarFinalidadeProduto: (culturaKey: string, inimigoKey: string) => void;
  readonly selecionarFunilContexto: (eppo: string, inimigo: string, apv?: string) => void;
  readonly parecer: ParecerTecnicoPpp | null; readonly prescricaoAtual: PrescricaoFitofarmaceuticaSeed | null;
  readonly prescricoesAtivas: readonly PrescricaoFitofarmaceuticaSeed[]; readonly produtosCatalogo: readonly DimensaoIdentidadeProduto[];
  readonly culturasMap: ReadonlyMap<string, TaxonOption>; readonly inimigosMap: ReadonlyMap<string, TaxonOption>;
  readonly gruposCulturasInimigos: readonly GrupoCulturasInimigos[]; readonly dataRecolha: string; readonly bloqueiaExportacao: boolean;
  readonly misturaBase: ResultadoCompatibilidadeCalda | null; readonly simularMisturaParcela: (segundoApv: string, phAgua: number) => ResultadoCompatibilidadeCalda | null;
}

export function usePppCatalogo(): UsePppCatalogoResult {
  const [repo, setRepo] = useState<PppDatabaseRepository | null>(null);
  const [catalogoModo, setCatalogoModoState] = useState<PppCatalogoModo>('SIFITO');
  const [eco, setEco] = useState<Awaited<ReturnType<typeof carregarEcossistemaPpp>> | null>(null);
  const [culturasMap, setCulturasMap] = useState<ReadonlyMap<string, TaxonOption>>(new Map());
  const [inimigosMap, setInimigosMap] = useState<ReadonlyMap<string, TaxonOption>>(new Map());
  const [prescCanc, setPrescCanc] = useState<readonly PrescricaoFitofarmaceuticaSeed[] | null>(null);
  const [dataRecolha, setDataRecolha] = useState('22/11/2026');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filtroSifito, setFiltroSifitoState] = useState<SifitoFiltroEstado>('EM_VIGOR');
  const [selectedEppo, setSelectedEppo] = useState(ALL_OPTION_ID);
  const [selectedInimigo, setSelectedInimigo] = useState(ALL_OPTION_ID);
  const [selectedApv, setSelectedApv] = useState('');
  const [searchQuery, setSearchQueryState] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);
  const [isSearchListOpen, setIsSearchListOpen] = useState(false);
  const [returnListState, setReturnListState] = useState<{ eppo: string; inimigo: string; apv: string; fromSearch: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const dexie = new PppCatalogDexieDatabase();
      const prevSig = await dexie.kv_store.get('snapshot_sig').catch(() => undefined);
      let meta = await readOrFetchSafe<CatalogMetaShape>(dexie, 'ppp_meta_live', 'data/ppp-meta.json', false).catch(() => null);
      if (!meta) meta = await dexie.kv_store.get('ppp_meta').then((r) => (r ? JSON.parse(r.value) as CatalogMetaShape : null)).catch(() => null);
      const nextSig = meta?.gerado_em_iso ?? '0';
      const sigMatches = Boolean(prevSig && prevSig.value === nextSig && nextSig !== '0');
      if (!sigMatches && meta) {
        await dexie.kv_store.clear().catch(() => {});
        await dexie.kv_store.put({ key: 'ppp_meta', value: JSON.stringify(meta), updatedAt: new Date().toISOString() }).catch(() => {});
        await dexie.kv_store.put({ key: 'snapshot_sig', value: nextSig, updatedAt: new Date().toISOString() }).catch(() => {});
      }
      const ecossistema = await carregarEcossistemaPpp(dexie, sigMatches);
      const lmrs = (meta?.lmrs ?? []).map((l) => ({ ...l, data_entrada_vigor: new Date(l.data_entrada_vigor) }));
      const payload: PppSyncPayload = ecossistema.allProdutosForRepo.length
        ? { produtos: ecossistema.allProdutosForRepo, parametros: meta?.parametros, stewardship: meta?.stewardship, lmrEnvelopes: wrapEnvelope('eu-pesticides-mrl', lmrs), ecotoxicologiaEnvelopes: wrapEnvelope('efsa-openfoodtox', [...(meta?.ecotoxicologia ?? [])]) }
        : EMPTY_PPP_PAYLOAD;
      const syncedRepo = sigMatches ? await inicializarCatalogoPppOffline({ seedInicial: payload }) : (await sincronizarDadosPppOffline(payload)).repo;
      if (ecossistema.allProdutosForRepo.length) syncedRepo.upsertProdutos(ecossistema.allProdutosForRepo);
      if (!active) return;
      setCulturasMap(new Map((meta?.eppo_taxons?.culturas ?? []).map((c) => [c.id, { id: c.id, label: c.label, code: c.code, nome_cientifico: c.nome_cientifico }])));
      setInimigosMap(new Map((meta?.eppo_taxons?.inimigos ?? []).map((i) => [i.id, { id: i.id, label: i.label, code: i.code, nome_cientifico: i.nome_cientifico, categoria_alvo: i.categoria_alvo }])));
      setDataRecolha(ecossistema.dataRecolha); setEco(ecossistema); setRepo(syncedRepo);
      if (syncedRepo.getAllProdutos().length === 0) setErrorMessage('Sem registos sincronizados — execute npm run sync:ppp-catalog.');
      setIsLoading(false);
    })().catch((err: unknown) => { if (active) { setErrorMessage(err instanceof Error ? err.message : 'Erro ao carregar catálogo PPP.'); setIsLoading(false); } });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (prescCanc !== null || isLoading) return;
    let active = true;
    readOrFetchSafe<CompactPrescricoesPayload>(new PppCatalogDexieDatabase(), 'ppp_fin_canc', 'data/ppp-finalidades-canceladas.json', true)
      .then((data) => { if (active) setPrescCanc(data ? expandirPrescricoesCompactas(data) : []); }).catch(() => { if (active) setPrescCanc([]); });
    return () => { active = false; };
  }, [prescCanc, isLoading]);

  const bundles = useMemo(() => {
    if (!eco) return null;
    return {
      SIFITO: buildCatalogoPrecomputadoBundle(eco.produtosSifito, eco.prescricoesSifito, 'EM_VIGOR', culturasMap, inimigosMap),
      BIOPROTECAO: buildCatalogoPrecomputadoBundle(eco.produtosBioprotecao, eco.prescricoesBioprotecao, 'EM_VIGOR', culturasMap, inimigosMap),
      USO_NAO_PROFISSIONAL: buildCatalogoPrecomputadoBundle(eco.produtosUsoNaoProfissional, eco.prescricoesUsoNaoProfissional, 'EM_VIGOR', culturasMap, inimigosMap),
    };
  }, [eco, culturasMap, inimigosMap]);

  const produtosAtivosCatalogo = useMemo(() => (!eco ? [] : catalogoModo === 'BIOPROTECAO' ? eco.produtosBioprotecao : catalogoModo === 'USO_NAO_PROFISSIONAL' ? eco.produtosUsoNaoProfissional : eco.produtosSifito), [eco, catalogoModo]);
  const bundleSifitoCanceladas = useMemo(() => {
    if (!eco || !prescCanc) return null;
    const apvs = new Set(eco.produtosSifito.map((p) => p.apv_acm));
    return buildCatalogoPrecomputadoBundle(eco.produtosSifito, prescCanc.filter((p) => apvs.has(p.apv_acm)), 'CANCELADAS_TODAS', culturasMap, inimigosMap);
  }, [eco, prescCanc, culturasMap, inimigosMap]);

  const bundleAtivo = (catalogoModo === 'SIFITO' && filtroSifito !== 'EM_VIGOR' ? bundleSifitoCanceladas : null) ?? bundles?.[catalogoModo] ?? { prescricoes: [], baseLista: [], prodIndex: { byApv: new Map() }, funnelIndex: { culturas: [], inimigos: [], produtos: [] } };
  const culturaOptions = useMemo(() => [{ id: ALL_OPTION_ID, label: 'Todas as Culturas' }, ...resolverOpcoesCultura(bundleAtivo.prescricoes, culturasMap)], [bundleAtivo.prescricoes, culturasMap]);
  const inimigoOptions = useMemo(() => [{ id: ALL_OPTION_ID, label: 'Todos os Inimigos' }, ...resolverOpcoesInimigo(bundleAtivo.prescricoes, selectedEppo, inimigosMap, culturasMap)], [bundleAtivo.prescricoes, selectedEppo, inimigosMap, culturasMap]);
  useEffect(() => { if (selectedApv && selectedApv !== ALL_OPTION_ID && !produtosAtivosCatalogo.some((p) => p.apv_acm === selectedApv)) setSelectedApv(''); }, [produtosAtivosCatalogo, selectedApv]);

  const sugestoesPreditivas = useMemo(() => resolverSugestoesPreditivasComIndice(deferredQuery, bundleAtivo.funnelIndex), [deferredQuery, bundleAtivo.funnelIndex]);
  const listaProdutosFiltrados = useMemo(() => (deferredQuery.trim() ? filtrarProdutosPesquisaComIndice(bundleAtivo.baseLista, bundleAtivo.prodIndex, deferredQuery) : bundleAtivo.baseLista), [bundleAtivo.baseLista, bundleAtivo.prodIndex, deferredQuery]);

  const scrollTop = () => { if (typeof window !== 'undefined') { window.scrollTo({ top: 0, behavior: 'smooth' }); document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' }); } };
  const setSearchQuery = (q: string) => { setSearchQueryState(q); const hasQ = q.trim().length > 0; setIsSearchListOpen(hasQ); if (hasQ) setSelectedApv(''); setReturnListState(null); };
  const voltarAoInicio = (scroll = true) => { setIsSearchListOpen(false); setSearchQueryState(''); setReturnListState(null); setSelectedEppo(ALL_OPTION_ID); setSelectedInimigo(ALL_OPTION_ID); setSelectedApv(''); if (scroll) scrollTop(); };
  const setFiltroSifito = (f: SifitoFiltroEstado) => {
    startTransition(() => { setFiltroSifitoState(f); });
  };
  const setCatalogoModo = (modo: PppCatalogoModo) => {
    setCatalogoModoState(modo);
    startTransition(() => { setFiltroSifitoState('EM_VIGOR'); voltarAoInicio(false); });
  };
  const selecionarProdutoDaLista = (apv: string) => {
    setReturnListState({ eppo: selectedEppo, inimigo: selectedInimigo, apv: selectedApv, fromSearch: isSearchListOpen });
    const hasMatchInCult = selectedEppo !== ALL_OPTION_ID && bundleAtivo.prescricoes.some((p) => p.apv_acm === apv && (p.eppo_cultura === selectedEppo || getCanonicoTaxonKey(p.eppo_cultura, culturasMap, p.nome_cultura_sci) === selectedEppo));
    if (!hasMatchInCult) { setSelectedEppo(ALL_OPTION_ID); setSelectedInimigo(ALL_OPTION_ID); }
    setIsSearchListOpen(false); setSelectedApv(apv); scrollTop();
  };
  const voltarParaLista = () => { if (!returnListState) return; setSelectedEppo(returnListState.eppo); setSelectedInimigo(returnListState.inimigo); setSelectedApv(returnListState.apv); setIsSearchListOpen(returnListState.fromSearch); setReturnListState(null); };
  const selecionarFunilContexto = (eppo: string, inimigo: string, apv = ALL_OPTION_ID) => { setIsSearchListOpen(false); setSearchQueryState(''); setReturnListState(null); setSelectedEppo(eppo); setSelectedInimigo(inimigo); setSelectedApv(apv); scrollTop(); };
  const selecionarFinalidadeProduto = (culturaKey: string, inimigoKey: string) => { setIsSearchListOpen(false); setSelectedEppo(culturaKey); setSelectedInimigo(inimigoKey); scrollTop(); };

  const prescricaoAtual = useMemo(() => {
    if (!selectedApv || selectedApv === ALL_OPTION_ID) return null;
    const matches = bundleAtivo.prescricoes.filter((p) => p.apv_acm === selectedApv && (selectedEppo === ALL_OPTION_ID || p.eppo_cultura === selectedEppo || getCanonicoTaxonKey(p.eppo_cultura, culturasMap, p.nome_cultura_sci) === selectedEppo) && (selectedInimigo === ALL_OPTION_ID || p.eppo_inimigo === selectedInimigo || getCanonicoTaxonKey(p.eppo_inimigo, inimigosMap, p.nome_inimigo_sci) === selectedInimigo));
    const fallback = matches.length ? matches : bundleAtivo.prescricoes.filter((p) => p.apv_acm === selectedApv);
    return fallback.length === 0 ? null : (deferredQuery.trim() ? (selecionarMelhorPrescricaoParaPesquisa(fallback, selectedApv, deferredQuery, culturasMap, inimigosMap) ?? fallback[0]) : fallback[0]);
  }, [bundleAtivo.prescricoes, selectedEppo, selectedInimigo, selectedApv, culturasMap, inimigosMap, deferredQuery]);
  const gruposCulturasInimigos = useMemo(() => (selectedApv && selectedApv !== ALL_OPTION_ID ? agruparCulturasInimigosProduto(bundleAtivo.prescricoes.filter((p) => p.apv_acm === selectedApv), culturasMap, inimigosMap) : []), [bundleAtivo.prescricoes, selectedApv, culturasMap, inimigosMap]);
  const parecer = useMemo(() => resolverParecerSeguro(repo, produtosAtivosCatalogo, selectedApv, prescricaoAtual), [repo, produtosAtivosCatalogo, selectedApv, prescricaoAtual]);
  const bloqueiaExportacao = getEstadoSifitoBadgeInfo(parecer?.produto.estado_sifito).bloqueiaExportacao || getEstadoSifitoBadgeInfo(prescricaoAtual?.estado_sifito).bloqueiaExportacao;
  const todosProdutosOptions = useMemo<CatalogSelectOption[]>(() => [{ id: '', label: 'Sem 2.º produto (aplicação isolada)' }, ...produtosAtivosCatalogo.filter((p) => p.apv_acm !== selectedApv).map((p) => ({ id: p.apv_acm, label: `${p.nome_comercial} (${p.apv_acm})`, code: p.apv_acm }))], [produtosAtivosCatalogo, selectedApv]);
  const misturaBase = useMemo(() => (parecer ? avaliarMisturaCalda([parecer.produto], { phAguaInicial: 6.5 }) : null), [parecer]);
  const simularMisturaParcela = (segundoApv: string, phAgua: number): ResultadoCompatibilidadeCalda | null => { if (!repo || !parecer) return null; const extra = segundoApv ? repo.getAllProdutos().find((p) => p.apv_acm === segundoApv) : undefined; return avaliarMisturaCalda(extra ? [parecer.produto, extra] : [parecer.produto], { phAguaInicial: phAgua }); };
  const isTelaInicialBase = !selectedApv && selectedEppo === ALL_OPTION_ID && selectedInimigo === ALL_OPTION_ID && !isSearchListOpen;

  return {
    isLoading, errorMessage, catalogoModo, setCatalogoModo,
    catalogoCounts: { sifito: bundles?.SIFITO.baseLista.length ?? 0, bioprotecao: bundles?.BIOPROTECAO.baseLista.length ?? 0, usoNaoProfissional: bundles?.USO_NAO_PROFISSIONAL.baseLista.length ?? 0 },
    culturaOptions, inimigoOptions, todosProdutosOptions, sdrtOptions: SDRT_BICOS_OPTIONS, estadoMembro: 'PT', filtroSifito, setFiltroSifito,
    selectedEppo, selectedInimigo, selectedApv, isTelaInicialBase, isSearchListOpen, listaProdutosFiltrados, searchQuery, setSearchQuery,
    sugestoesPreditivas, funnelIndex: bundleAtivo.funnelIndex, canVoltarLista: returnListState !== null && Boolean(selectedApv && selectedApv !== ALL_OPTION_ID),
    selecionarProdutoDaLista, voltarParaLista, voltarAoInicio, selecionarFinalidadeProduto, selecionarFunilContexto,
    parecer, prescricaoAtual, prescricoesAtivas: bundleAtivo.prescricoes, produtosCatalogo: produtosAtivosCatalogo, culturasMap, inimigosMap,
    gruposCulturasInimigos, dataRecolha, bloqueiaExportacao, misturaBase, simularMisturaParcela,
  };
}
