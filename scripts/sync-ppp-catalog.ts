import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PppDatabaseRepository } from '../src/lib/database/ppp-database.repository.ts';
import { exportarSnapshotPpp } from '../src/lib/database/ppp-storage.adapter.ts';
import { resolverNomeCulturaDaterra } from '../src/lib/etl/daterra-crop-taxonomy.service.ts';
import { normalizarNomeCientificoInimigo, resolverNomeInimigoDaterra } from '../src/lib/etl/daterra-pest-taxonomy.service.ts';
import { AgroManualAuxiliaryValidator } from '../src/lib/etl/extractors/agromanual-auxiliary.validator.ts';
import { EfsaZenodoLiveHarvester } from '../src/lib/etl/extractors/efsa-zenodo-live.harvester.ts';
import { EppoGdapiExtractor } from '../src/lib/etl/extractors/eppo-gdapi.extractor.ts';
import { EuDgSanteLiveHarvester } from '../src/lib/etl/extractors/eu-dgsante-live.harvester.ts';
import { PpdbAeruLiveHarvester } from '../src/lib/etl/extractors/ppdb-aeru-live.harvester.ts';
import { enriquecerProdutoCientifico } from '../src/lib/etl/extractors/ppp-scientific-enricher.ts';
import { PubChemPpdbConnector } from '../src/lib/etl/extractors/pubchem-ppdb.connector.ts';
import { SifitoPortalHarvester } from '../src/lib/etl/extractors/sifito-portal.harvester.ts';
import { fetchComResiliencia } from '../src/lib/etl/http-client.service.ts';
import { avaliarDiffGuardEtl } from '../src/lib/etl/ppp-diff-guard.service.ts';
import { buildNormalizedSubstanceIndex, findByPtName, normalizeLookupKey } from '../src/lib/etl/substance-pt-en-matcher.service.ts';
import { getAtribuicaoParaEcra } from '../src/lib/governance/legal-attribution.service.ts';
import type { EcotoxicologiaEfsa, ParametrosFisicoQuimicos } from '../src/lib/models/enriquecimento-cientifico.schema.ts';
import { sanitizeDaterraText, writePublicPppDataFiles } from './ppp-compact-writer.ts';

interface CachedTaxon { readonly id: string; readonly label: string; readonly code: string; readonly nome_cientifico: string; readonly nomes_pt: string[]; }
const EPPO_CACHE_PATH = resolve(process.cwd(), 'resources/ppp-sources/eppo-taxons-cache.json');
const loadEppoCache = (): Record<string, CachedTaxon> => {
  if (!existsSync(EPPO_CACHE_PATH)) return {};
  try { return JSON.parse(readFileSync(EPPO_CACHE_PATH, 'utf8')) as Record<string, CachedTaxon>; } catch { return {}; }
};

async function resolveTaxon(code: string, tipo: 'CULTURA' | 'INIMIGO', fbPt: string, fbSci: string, extractor: EppoGdapiExtractor, apiToken: string, cache: Record<string, CachedTaxon>) {
  const cKey = `${tipo}:${code}`;
  if (cache[cKey]) {
    const rawSci = cache[cKey].nome_cientifico;
    const pt = tipo === 'CULTURA' ? resolverNomeCulturaDaterra(rawSci, cache[cKey].nomes_pt[0]) : resolverNomeInimigoDaterra(rawSci, cache[cKey].nomes_pt[0]);
    const cleanSci = tipo === 'INIMIGO' ? (normalizarNomeCientificoInimigo(rawSci) || rawSci) : rawSci;
    const capSci = cleanSci.charAt(0).toUpperCase() + cleanSci.slice(1);
    return { live: true, item: { ...cache[cKey], nome_cientifico: capSci, label: sanitizeDaterraText(`${pt} (${capSci})`), nomes_pt: [pt, ...cache[cKey].nomes_pt.filter((n) => n.toLowerCase() !== pt.toLowerCase())] } };
  }
  let nomesPt: string[] = [];
  let prefname: string | null = null;
  let live = false;
  if (apiToken) {
    try {
      const [ovResp, names] = await Promise.all([
        fetchComResiliencia(`https://api.eppo.int/gd/v2/taxons/taxon/${code}/overview`, { headers: { Accept: 'application/json', 'X-Api-Key': apiToken } }, { maxRetries: 1, baseDelayMs: 200 }).then((r) => r.json() as Promise<{ prefname?: unknown }>).catch(() => null),
        extractor.extrairNomesPortugueses(code),
      ]);
      prefname = typeof ovResp?.prefname === 'string' ? ovResp.prefname.trim() : null;
      nomesPt = names;
      live = Boolean(prefname || nomesPt.length > 0);
    } catch { live = false; }
  }
  const sci = sanitizeDaterraText(prefname ?? fbSci);
  const ptPrimary = sanitizeDaterraText(tipo === 'CULTURA' ? resolverNomeCulturaDaterra(sci, nomesPt[0] ?? fbPt) : resolverNomeInimigoDaterra(sci, nomesPt[0] ?? fbPt));
  const item: CachedTaxon = { id: code, label: `${ptPrimary} (${sci})`, code, nome_cientifico: sci, nomes_pt: nomesPt.length > 0 ? [ptPrimary, ...nomesPt.filter((n) => n !== ptPrimary).map(sanitizeDaterraText)] : [ptPrimary] };
  if (live) cache[cKey] = item;
  return { item, live };
}

async function mapBatched<T, R>(items: readonly T[], batchSize: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += batchSize) out.push(...(await Promise.all(items.slice(i, i + batchSize).map(fn))));
  return out;
}

async function main(): Promise<void> {
  const apiToken = (process.env.EPPO_API_TOKEN ?? '').trim();
  const [sifitoLive, dgSanteLive, efsaLive] = await Promise.all([
    new SifitoPortalHarvester().recolher(),
    new EuDgSanteLiveHarvester().recolher(),
    new EfsaZenodoLiveHarvester().recolher(),
  ]);

  const dgByKey = buildNormalizedSubstanceIndex(dgSanteLive.substancias.filter((s) => s.cas_number), (s) => s.nome_comum_iso);
  const efsaByKey = new Map<string, string>();
  for (const [k, cas] of efsaLive.nameToCas.entries()) {
    const nk = normalizeLookupKey(k);
    if (nk && !efsaByKey.has(nk)) efsaByKey.set(nk, cas);
  }

  const nomesSubst = Array.from(new Set(sifitoLive.produtos.flatMap((p) => p.substancias_ativas.map((s) => s.substancia.nome_comum_iso))));
  const unmatchedForPubchem = nomesSubst.filter((n) => !findByPtName(n, dgByKey) && !findByPtName(n, efsaByKey));
  const pubchemMap = await new PubChemPpdbConnector({ rateLimitMs: 35 }).consultarPorChaves(unmatchedForPubchem);

  const casToName: Record<string, string> = {};
  const produtosComCas = sifitoLive.produtos.map((p) => ({
    ...p,
    substancias_ativas: p.substancias_ativas.map((s) => {
      const pt = s.substancia.nome_comum_iso;
      const dg = findByPtName(pt, dgByKey);
      const efsaCas = findByPtName(pt, efsaByKey);
      const pc = pubchemMap.get(pt);
      const cas = s.substancia.cas_number ?? dg?.cas_number ?? efsaCas ?? pc?.cas_number ?? null;
      if (cas) casToName[cas] = dg?.nome_comum_iso ?? pt;
      return { ...s, substancia: { ...s.substancia, cas_number: cas, estado_aprovacao_ue: dg?.estado_aprovacao_ue ?? s.substancia.estado_aprovacao_ue } };
    }),
  })).map(enriquecerProdutoCientifico);

  const agroRes = await new AgroManualAuxiliaryValidator().validarProdutos(produtosComCas);
  const seenCas = new Set<string>();
  const baseParams: ParametrosFisicoQuimicos[] = [];
  for (const cas of Object.keys(casToName)) {
    if (seenCas.has(cas)) continue;
    seenCas.add(cas);
    const pc = [...pubchemMap.values()].find((v) => v.cas_number === cas);
    baseParams.push({ cas_number: cas, solubilidade_mg_l: 0, dt50_solo_dias: 0, log_kow: pc?.log_kow ?? undefined });
  }
  const ppdbHarvester = new PpdbAeruLiveHarvester({ casToNameMap: casToName });
  const ppdbRes = await ppdbHarvester.enriquecerParametros(baseParams);

  const efsaByCas = new Map(efsaLive.ecotoxicologia.map((e) => [e.cas_number, e]));
  const mergedEco: EcotoxicologiaEfsa[] = [...efsaLive.ecotoxicologia];
  for (const [cas, fb] of ppdbHarvester.ecoFallbackPorCas.entries()) {
    if (efsaByCas.has(cas)) continue;
    mergedEco.push({ cas_number: cas, adi: fb.adi ?? 0, arfd: fb.arfd ?? 0, aoel: fb.aoel ?? 0, apis_tox_ld50: fb.apis_ld50 ?? 100, indice_gus: 0 });
  }

  const repo = new PppDatabaseRepository();
  repo.upsertProdutos(agroRes.produtos);
  repo.upsertLmrs(dgSanteLive.lmrs);
  repo.upsertEcotoxicologia(mergedEco);
  repo.upsertParametrosFisicoQuimicos(ppdbRes.parametros);

  const apvsSet = new Set(agroRes.produtos.map((p) => p.apv_acm));
  const prescricoesReais = sifitoLive.prescricoes.filter((pr) => apvsSet.has(pr.apv_acm));
  const cultMap = new Map<string, { pt: string; sci: string }>();
  const inimMap = new Map<string, { pt: string; sci: string }>();
  for (const pr of prescricoesReais) {
    if (!cultMap.has(pr.eppo_cultura)) cultMap.set(pr.eppo_cultura, { pt: pr.nome_cultura_pt, sci: pr.nome_cultura_sci });
    if (!inimMap.has(pr.eppo_inimigo)) inimMap.set(pr.eppo_inimigo, { pt: pr.nome_inimigo_pt, sci: pr.nome_inimigo_sci });
  }

  const eppoCache = loadEppoCache();
  const eppoExtractor = new EppoGdapiExtractor({ apiToken, resiliencia: { maxRetries: 1, baseDelayMs: 200 } });
  const culturasRes = await mapBatched(Array.from(cultMap.entries()), 8, ([c, i]) => resolveTaxon(c, 'CULTURA', i.pt, i.sci, eppoExtractor, apiToken, eppoCache));
  const inimigosRes = await mapBatched(Array.from(inimMap.entries()), 8, ([p, i]) => resolveTaxon(p, 'INIMIGO', i.pt, i.sci, eppoExtractor, apiToken, eppoCache));
  writeFileSync(EPPO_CACHE_PATH, `${JSON.stringify(eppoCache, null, 2)}\n`, { encoding: 'utf8' });

  const fontesAtivas = ['eppo-gdapi', 'eu-pesticides-active-substances', 'eu-pesticides-mrl', 'efsa-openfoodtox', 'sifito-produtos', 'agriguide-reference'];
  const atribuicoesSanitizadas = getAtribuicaoParaEcra(fontesAtivas).map(sanitizeDaterraText);
  const repoSnapshot = exportarSnapshotPpp(repo);
  const diffGuard = avaliarDiffGuardEtl({ anterior: null, novosProdutos: repoSnapshot.produtos, novosLmrs: repoSnapshot.lmrs, fontesRecolhidas: fontesAtivas });
  const eppoLiveCount = [...culturasRes, ...inimigosRes].filter((r) => r.live).length;

  const metaObj = {
    gerado_em_iso: diffGuard.report.gerado_em_iso, eppo_v2_modo: eppoLiveCount > 0 ? 'LIVE' : 'FALLBACK',
    fontes_ativas: fontesAtivas, atribuicoes_legais: atribuicoesSanitizadas,
    eppo_taxons: { culturas: culturasRes.map((r) => r.item), inimigos: inimigosRes.map((r) => r.item) },
    parametros: repoSnapshot.parametros, stewardship: repoSnapshot.stewardship,
    lmrs: repoSnapshot.lmrs, ecotoxicologia: repoSnapshot.ecotoxicologia,
  };
  const publicStats = writePublicPppDataFiles({ meta: metaObj, produtos: repoSnapshot.produtos, prescricoes: prescricoesReais });
  const contagemRegistos = { produtos: agroRes.produtos.length, substancias_ue: dgSanteLive.substancias.length, cas_resolvidos: seenCas.size, prescricoes: prescricoesReais.length, lmrs: repoSnapshot.lmrs.length, ecotoxicologia: repoSnapshot.ecotoxicologia.length, parametros: ppdbRes.parametros.length, culturas_eppo: culturasRes.length, inimigos_eppo: inimigosRes.length };

  const estadoPorFonte = [
    { fonte: 'SIFITO / DGAV (4 Categorias)', estado: sifitoLive.fonte_estado, registos: agroRes.produtos.length + prescricoesReais.length, diagnostico: sifitoLive.diagnostico },
    { fonte: 'EU Pesticides DG SANTE v3.0', estado: dgSanteLive.fonte_estado, registos: dgSanteLive.substancias.length + dgSanteLive.lmrs.length, diagnostico: dgSanteLive.diagnostico },
    { fonte: 'EFSA OpenFoodTox (Zenodo 8120114)', estado: efsaLive.fonte_estado === 'LIVE' ? 'REAL_EXTRAIDO' : 'INDISPONIVEL_SEM_FALLBACK_FICTICIO', registos: efsaLive.ecotoxicologia.length, diagnostico: efsaLive.dataset_versao ?? 'N/D' },
    { fonte: 'PubChem + PPDB / AERU', estado: ppdbRes.fonte_estado, registos: ppdbRes.parametros.length, diagnostico: `${seenCas.size} Nº CAS resolvidos` },
    { fonte: 'EPPO Global Database v2', estado: eppoLiveCount > 0 ? 'REAL_EXTRAIDO' : 'INDISPONIVEL_SEM_FALLBACK_FICTICIO', registos: eppoLiveCount, diagnostico: `${culturasRes.length} culturas, ${inimigosRes.length} inimigos` },
    { fonte: 'AgroManual (Auxiliar Subordinado)', estado: agroRes.report.fonte_estado, registos: agroRes.report.correspondencias_apv + agroRes.report.correspondencias_nome, diagnostico: `${agroRes.report.recursos_ativos}/6 recursos` },
  ];

  writeFileSync(resolve(process.cwd(), 'src/features/ppp-consulta/ppp-sync-report.json'), `${JSON.stringify({ ...diffGuard.report, por_estado_sifito: sifitoLive.por_estado, agromanual: agroRes.report, ficheiros_publicos: publicStats, estado_por_fonte: estadoPorFonte }, null, 2)}\n`, { encoding: 'utf8' });
  writeFileSync(resolve(process.cwd(), 'src/features/ppp-consulta/ppp-catalog.snapshot.json'), `${JSON.stringify({ gerado_em_iso: diffGuard.report.gerado_em_iso, eppo_v2_modo: metaObj.eppo_v2_modo, fontes_ativas: fontesAtivas, atribuicoes_legais: atribuicoesSanitizadas, contagem_registos: contagemRegistos, eppo_taxons: metaObj.eppo_taxons, prescricoes: [], snapshot_repositorio: { ...repoSnapshot, produtos: [] } }, null, 2)}\n`, { encoding: 'utf8' });
  console.table(estadoPorFonte);
  console.table(publicStats);
  console.log(JSON.stringify({ status: 'OK_EXTRACAO_COMPLETA', por_estado_sifito: sifitoLive.por_estado, contagem_registos: contagemRegistos }));
}
await main();
