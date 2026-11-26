import { avaliarProdutoParaCultura, type ParecerTecnicoPpp } from '../../lib/database/ppp-query-engine.service.ts';
import type { PppDatabaseRepository } from '../../lib/database/ppp-database.repository.ts';
import type { PppCatalogDexieDatabase } from '../../lib/database/ppp-dexie.store.ts';
import type { DimensaoIdentidadeProduto, TipoFormulacaoGifap } from '../../lib/models/identidade-core.schema.ts';
import { expandirPrescricoesCompactas, type CompactPrescricoesPayload } from './ppp-cascade.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed.ts';

export type PppCatalogoModo = 'SIFITO' | 'BIOPROTECAO' | 'USO_NAO_PROFISSIONAL';

export interface PppEnrichmentTagsPayload {
  readonly gerado_em_iso?: string;
  readonly byApv: Readonly<Record<string, { readonly tags?: readonly string[]; readonly linha_comercial?: string }>>;
}

export interface RawNonSifitoEntrada {
  readonly id?: string; readonly apv_acm?: string; readonly nome_comercial: string;
  readonly titular?: string; readonly linha_comercial?: string; readonly estatuto_regulamentar?: string;
  readonly ambito_utilizacao?: string; readonly tipo_formulacao?: string;
  readonly categoria_fitossanitaria?: string; readonly autorizado_drone_uav?: boolean;
  readonly substancia_nome?: string; readonly concentracao?: number; readonly unidade_concentracao?: string;
  readonly substancias_ativas?: DimensaoIdentidadeProduto['substancias_ativas'];
  readonly tags_enriquecimento?: readonly string[];
  readonly finalidades?: ReadonlyArray<{
    readonly eppo_cultura: string; readonly nome_cultura_pt: string; readonly eppo_inimigo: string;
    readonly nome_inimigo_pt: string; readonly dose_min: number; readonly dose_max: number;
    readonly unidade_ga: string; readonly volume_calda_min: number; readonly volume_calda_max: number;
    readonly bbch: string; readonly condicoes: string;
  }>;
}

const GIFAP_SET = new Set<string>(['WP', 'WG', 'SP', 'EC', 'SC', 'SL', 'EW', 'CS', 'OD']);
const makeUuidV4 = (idx: number) => `00000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`;

export function normalizarEntradaNaoSifito(raw: RawNonSifitoEntrada, idx: number, dataRecolha: string): {
  readonly produto: DimensaoIdentidadeProduto;
  readonly prescricoes: readonly PrescricaoFitofarmaceuticaSeed[];
} {
  const apv = (raw.apv_acm ?? raw.id ?? `NS-${idx + 1}`).trim();
  const form = (raw.tipo_formulacao ?? 'SL').trim().toUpperCase();
  const tags = Array.from(new Set([...(raw.tags_enriquecimento ?? []), ...(raw.linha_comercial ? [raw.linha_comercial] : [])]));
  const substancias = raw.substancias_ativas?.length ? raw.substancias_ativas : [{
    substancia: { id_interno: makeUuidV4(idx), nome_comum_iso: raw.substancia_nome ?? raw.nome_comercial, cas_number: null, estado_aprovacao_ue: 'APROVADA' as const },
    concentracao: raw.concentracao && raw.concentracao > 0 ? raw.concentracao : 100,
    unidade_concentracao: raw.unidade_concentracao ?? 'g/L',
  }];
  const produto: DimensaoIdentidadeProduto = {
    apv_acm: apv, nome_comercial: raw.nome_comercial, substancias_ativas: substancias,
    estado_sifito: 'EM_VIGOR', titular: raw.titular ?? 'BIOSTASIA',
    ambito_utilizacao: raw.ambito_utilizacao ?? raw.estatuto_regulamentar ?? 'Uso profissional (Não-SIFITO)',
    tipo_formulacao: form, tipo_formulacao_gifap: GIFAP_SET.has(form) ? (form as TipoFormulacaoGifap) : undefined,
    categoria_fitossanitaria: raw.categoria_fitossanitaria ?? 'Bioproteção & Bioestimulação',
    distintivos_complementares: tags, autorizado_drone_uav: raw.autorizado_drone_uav === true,
  };
  const fins = raw.finalidades?.length ? raw.finalidades : [{ eppo_cultura: 'VITVI', nome_cultura_pt: 'Culturas Agrícolas', eppo_inimigo: 'STRESSAB', nome_inimigo_pt: 'Proteção e vigor', dose_min: 1, dose_max: 2, unidade_ga: 'L/ha', volume_calda_min: 20, volume_calda_max: 400, bbch: 'BBCH 13-85', condicoes: 'Seguir indicações técnicas da ficha de produto.' }];
  const prescricoes: PrescricaoFitofarmaceuticaSeed[] = fins.map((f) => ({
    estado_membro: 'PT', apv_acm: apv, estado_sifito: 'EM_VIGOR', funcao: raw.categoria_fitossanitaria ?? 'Bioproteção',
    eppo_cultura: f.eppo_cultura, nome_cultura_pt: f.nome_cultura_pt, eppo_inimigo: f.eppo_inimigo, nome_inimigo_pt: f.nome_inimigo_pt,
    ambito_utilizacao: produto.ambito_utilizacao, condicoes_especificas: f.condicoes,
    dose_solo_ga_min: f.dose_min, dose_solo_ga_max: f.dose_max, unidade_ga: f.unidade_ga,
    concentracao_min: null, concentracao_max: null, unidade_concentracao: '', dose_eppo_lwa: 'N/D', dose_eppo_trv: 'N/D',
    nota_validade_pais_3d: 'Produto não abrangido por registo fitofarmacêutico SIFITO; respeitar rótulo comercial.',
    volume_calda_min_l_ha: f.volume_calda_min, volume_calda_max_l_ha: f.volume_calda_max, unidade_volume_calda: 'L/ha',
    modo_preparacao_calda: 'Seguir ordem W.A.L.E.S. com agitação contínua.', modo_utilizacao_aplicacao: f.condicoes,
    precaucoes_biologicas_mistura: f.condicoes, max_aplicacoes: 6, intervalo_minimo_dias: 7, estadios_bbch: f.bbch,
    intervalo_seguranca_dias: 0, intervalo_reentrada_horas: 0, zona_tampao_spe3_metros: 5,
    restricao_abelhas_spe8: 'Baixo risco; evitar aplicação direta sobre polinizadores ativos.',
    codigos_epi: ['EPI-LU-01'], fonte_recolha: raw.linha_comercial ?? 'Catálogo Bioproteção / Não-SIFITO', data_recolha: dataRecolha,
  }));
  return { produto, prescricoes };
}

export function enriquecerProdutosSifito(produtos: readonly DimensaoIdentidadeProduto[], payload: PppEnrichmentTagsPayload | null): DimensaoIdentidadeProduto[] {
  const byApv = payload?.byApv ?? {};
  return produtos.map((p) => {
    const entry = byApv[p.apv_acm];
    if (!entry) return p;
    const merged = Array.from(new Set([...(p.distintivos_complementares ?? []), ...(entry.tags ?? []), ...(entry.linha_comercial ? [entry.linha_comercial] : [])]));
    return { ...p, distintivos_complementares: merged };
  });
}

export function segregarCatalogosPorAmbito(
  sifitoEnriquecido: readonly DimensaoIdentidadeProduto[], bioprotecaoRaw: readonly RawNonSifitoEntrada[],
  usoNaoProfRaw: readonly RawNonSifitoEntrada[], prescSifito: readonly PrescricaoFitofarmaceuticaSeed[], dataRecolha: string,
) {
  const unpApvs = new Set(usoNaoProfRaw.filter((u) => u.apv_acm).map((u) => u.apv_acm!));
  const produtosSifito = sifitoEnriquecido.filter((p) => !unpApvs.has(p.apv_acm) && !/n[aã]o profissional/i.test(p.ambito_utilizacao ?? ''));
  const produtosBio: DimensaoIdentidadeProduto[] = [];
  const prescBio: PrescricaoFitofarmaceuticaSeed[] = [];
  bioprotecaoRaw.forEach((raw, i) => {
    if (/petline/i.test(`${raw.nome_comercial} ${raw.categoria_fitossanitaria ?? ''}`)) return;
    const norm = normalizarEntradaNaoSifito(raw, i, dataRecolha);
    produtosBio.push(norm.produto);
    prescBio.push(...norm.prescricoes);
  });

  const sifitoByApv = new Map(sifitoEnriquecido.map((p) => [p.apv_acm, p]));
  const produtosUnp: DimensaoIdentidadeProduto[] = [];
  const prescUnpExtras: PrescricaoFitofarmaceuticaSeed[] = [];
  usoNaoProfRaw.forEach((raw, i) => {
    const existing = raw.apv_acm ? sifitoByApv.get(raw.apv_acm) : undefined;
    if (existing) {
      produtosUnp.push({ ...existing, distintivos_complementares: Array.from(new Set([...(existing.distintivos_complementares ?? []), 'Uso Não Profissional'])) });
    } else {
      const norm = normalizarEntradaNaoSifito(raw, 1000 + i, dataRecolha);
      produtosUnp.push(norm.produto);
      prescUnpExtras.push(...norm.prescricoes);
    }
  });
  const unpAllApvs = new Set(produtosUnp.map((p) => p.apv_acm));
  const sifitoProfApvs = new Set(produtosSifito.map((p) => p.apv_acm));
  return {
    produtosSifito, produtosBioprotecao: produtosBio, produtosUsoNaoProfissional: produtosUnp,
    prescricoesSifito: prescSifito.filter((p) => sifitoProfApvs.has(p.apv_acm)),
    prescricoesBioprotecao: prescBio,
    prescricoesUsoNaoProfissional: [...prescSifito.filter((p) => unpAllApvs.has(p.apv_acm)), ...prescUnpExtras],
  };
}

export async function readOrFetchSafe<T>(dexie: PppCatalogDexieDatabase, key: string, relPath: string, allowCache: boolean): Promise<T | null> {
  if (allowCache) { const c = await dexie.kv_store.get(key).catch(() => undefined); if (c?.value) return JSON.parse(c.value) as T; }
  const base = typeof import.meta !== 'undefined' && (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ? (import.meta as { env?: { BASE_URL?: string } }).env!.BASE_URL! : '/';
  const res = await fetch(`${base}${relPath}`);
  if (!res.ok) return null;
  const raw = await res.text();
  await dexie.kv_store.put({ key, value: raw, updatedAt: new Date().toISOString() }).catch(() => {});
  return JSON.parse(raw) as T;
}

export async function carregarEcossistemaPpp(dexie: PppCatalogDexieDatabase, sigMatches: boolean) {
  const [prodRes, finRes, bioRes, unpRes, tagsRes] = await Promise.allSettled([
    readOrFetchSafe<DimensaoIdentidadeProduto[]>(dexie, 'ppp_produtos', 'data/ppp-produtos.json', sigMatches),
    readOrFetchSafe<CompactPrescricoesPayload>(dexie, 'ppp_fin_auth', 'data/ppp-finalidades-autorizadas.json', sigMatches),
    readOrFetchSafe<RawNonSifitoEntrada[]>(dexie, 'ppp_bioprotecao', 'data/ppp-bioprotecao.json', sigMatches),
    readOrFetchSafe<RawNonSifitoEntrada[]>(dexie, 'ppp_uso_nao_prof', 'data/ppp-uso-nao-profissional.json', sigMatches),
    readOrFetchSafe<PppEnrichmentTagsPayload>(dexie, 'ppp_enrichment_tags', 'data/ppp-enrichment-tags.json', sigMatches),
  ]);
  const produtosRaw = prodRes.status === 'fulfilled' && prodRes.value ? prodRes.value : [];
  const compactAuth = finRes.status === 'fulfilled' ? finRes.value : null;
  const bioRaw = bioRes.status === 'fulfilled' && bioRes.value ? bioRes.value : [];
  const unpRaw = unpRes.status === 'fulfilled' && unpRes.value ? unpRes.value : [];
  const tagsPayload = tagsRes.status === 'fulfilled' ? tagsRes.value : null;
  const dataRecolha = compactAuth?.data_recolha ?? '22/11/2026';
  const prescAuth = compactAuth ? expandirPrescricoesCompactas(compactAuth) : [];
  const sifitoEnriquecido = enriquecerProdutosSifito(produtosRaw, tagsPayload);
  const seg = segregarCatalogosPorAmbito(sifitoEnriquecido, bioRaw, unpRaw, prescAuth, dataRecolha);
  return { ...seg, dataRecolha, allProdutosForRepo: [...seg.produtosSifito, ...seg.produtosBioprotecao, ...seg.produtosUsoNaoProfissional] };
}

export function resolverParecerSeguro(
  repo: PppDatabaseRepository | null,
  produtosAtivos: readonly DimensaoIdentidadeProduto[],
  selectedApv: string,
  prescricaoAtual: PrescricaoFitofarmaceuticaSeed | null,
): ParecerTecnicoPpp | null {
  if (!selectedApv || selectedApv === 'ALL') return null;
  const eppo = prescricaoAtual?.eppo_cultura ?? 'VITVI';
  if (repo) {
    try { return avaliarProdutoParaCultura(repo, { apv_acm: selectedApv, eppo_code: eppo }); } catch { /* fallback below */ }
  }
  const prod = produtosAtivos.find((p) => p.apv_acm === selectedApv);
  if (!prod) return null;
  return {
    produto: prod, eppo_code: eppo, data_avaliacao: new Date().toISOString(),
    avaliacoes_substancias: prod.substancias_ativas.map((s) => ({
      nome_comum_iso: s.substancia.nome_comum_iso, cas_number: s.substancia.cas_number ?? null,
      lmr_vigente: null, parametros_fisico_quimicos: null, ecotoxicologia: null,
      classificacao_abelhas: null, classificacao_lixiviacao: null,
    })),
    alertas: [], nivel_risco_global: 'BAIXO',
    disclaimer_legal: 'Consulta informativa DATERRA Smart. Verificar sempre o rótulo comercial.',
    atribuicoes_legais: [], stewardship: { pilulas: [], regras_mitigacao: [] },
  };
}
