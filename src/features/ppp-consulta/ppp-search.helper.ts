import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';

export interface ProdutoListaItem {
  readonly produto: DimensaoIdentidadeProduto;
  readonly tipoProduto: string;
  readonly titular: string;
}

type TaxonLookup = ReadonlyMap<string, CatalogSelectOption & { readonly nome_cientifico?: string }>;

export function normalizeSearchText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function formatRegistoRaw(apvAcm: string, tipoAutorizacao?: string): string {
  const clean = apvAcm.replace(/\s+/g, ' ').trim();
  if (!clean) return tipoAutorizacao ?? '';
  if (/^(AV|APV|ACP|EXCECIONAL)\b/i.test(clean)) return clean;
  return tipoAutorizacao ? `${tipoAutorizacao} ${clean}` : clean;
}

function buildProductSearchText(item: ProdutoListaItem): string {
  const { produto, tipoProduto, titular } = item;
  const substancias = produto.substancias_ativas.map((s) => s.substancia.nome_comum_iso).join(' ');
  const tags = (produto.distintivos_complementares ?? []).join(' ');
  const registo = formatRegistoRaw(produto.apv_acm, produto.tipo_autorizacao);
  return normalizeSearchText(`${produto.nome_comercial} ${substancias} ${produto.apv_acm} ${registo} ${titular} ${tipoProduto} ${tags}`);
}

export interface PrecomputedProdutoSearchIndex { readonly byApv: ReadonlyMap<string, string> }

export function buildProdutosSearchIndex(
  items: readonly ProdutoListaItem[],
  prescFiltradas: readonly PrescricaoFitofarmaceuticaSeed[],
  culturasMap?: TaxonLookup,
  inimigosMap?: TaxonLookup,
): PrecomputedProdutoSearchIndex {
  const prescByApv = new Map<string, string[]>();
  const cultCache = new Map<string, string>();
  const inimCache = new Map<string, string>();
  for (const p of prescFiltradas) {
    const pTxt = buildPrescSearchText(p, culturasMap, inimigosMap, cultCache, inimCache);
    const arr = prescByApv.get(p.apv_acm);
    if (arr) arr.push(pTxt);
    else prescByApv.set(p.apv_acm, [pTxt]);
  }
  const byApv = new Map<string, string>();
  for (const item of items) {
    const base = buildProductSearchText(item);
    const linked = prescByApv.get(item.produto.apv_acm)?.join(' ') ?? '';
    byApv.set(item.produto.apv_acm, linked ? `${base} ${linked}` : base);
  }
  return { byApv };
}

export function filtrarProdutosPesquisaComIndice(
  items: readonly ProdutoListaItem[],
  index: PrecomputedProdutoSearchIndex,
  query: string,
): ProdutoListaItem[] {
  const tokens = normalizeSearchText(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return [...items];
  return items.filter((item) => {
    const txt = index.byApv.get(item.produto.apv_acm) ?? '';
    return tokens.every((t) => txt.includes(t));
  });
}

function resolveTaxonText(eppo: string, map: TaxonLookup | undefined, pt?: string, sci?: string, cache?: Map<string, string>): string {
  const cached = cache?.get(eppo);
  if (cached !== undefined) return cached;
  const opt = map?.get(eppo);
  const text = normalizeSearchText([eppo, opt?.label, opt?.nome_cientifico, pt, sci].filter(Boolean).join(' '));
  cache?.set(eppo, text);
  return text;
}

function buildPrescSearchText(
  p: PrescricaoFitofarmaceuticaSeed,
  culturasMap?: TaxonLookup,
  inimigosMap?: TaxonLookup,
  cultCache?: Map<string, string>,
  inimCache?: Map<string, string>,
): string {
  const cText = resolveTaxonText(p.eppo_cultura, culturasMap, p.nome_cultura_pt, p.nome_cultura_sci, cultCache);
  const iText = resolveTaxonText(p.eppo_inimigo, inimigosMap, p.nome_inimigo_pt, p.nome_inimigo_sci, inimCache);
  return `${cText} ${iText} ${normalizeSearchText([p.funcao, p.tipo_utilizacao, p.situacao_particular].filter(Boolean).join(' '))}`;
}

export function filtrarProdutosPesquisaGoogle(
  items: readonly ProdutoListaItem[],
  prescFiltradas: readonly PrescricaoFitofarmaceuticaSeed[],
  query: string,
  culturasMap?: TaxonLookup,
  inimigosMap?: TaxonLookup,
): ProdutoListaItem[] {
  const tokens = normalizeSearchText(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return [...items];

  const prescByApv = new Map<string, PrescricaoFitofarmaceuticaSeed[]>();
  for (const p of prescFiltradas) {
    const arr = prescByApv.get(p.apv_acm);
    if (arr) arr.push(p);
    else prescByApv.set(p.apv_acm, [p]);
  }

  const cultCache = new Map<string, string>();
  const inimCache = new Map<string, string>();
  return items.filter((item) => {
    const prodText = buildProductSearchText(item);
    const missing = tokens.filter((t) => !prodText.includes(t));
    if (missing.length === 0) return true;
    const prescs = prescByApv.get(item.produto.apv_acm) ?? [];
    return prescs.some((p) => {
      const pText = buildPrescSearchText(p, culturasMap, inimigosMap, cultCache, inimCache);
      return missing.every((t) => pText.includes(t));
    });
  });
}

export function selecionarMelhorPrescricaoParaPesquisa(
  prescFiltradas: readonly PrescricaoFitofarmaceuticaSeed[],
  apv: string,
  query: string,
  culturasMap?: TaxonLookup,
  inimigosMap?: TaxonLookup,
): PrescricaoFitofarmaceuticaSeed | undefined {
  const candidates = prescFiltradas.filter((p) => p.apv_acm === apv);
  if (candidates.length === 0) return undefined;
  const tokens = normalizeSearchText(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return candidates[0];
  let best = candidates[0];
  let bestScore = -1;
  for (const p of candidates) {
    const pText = buildPrescSearchText(p, culturasMap, inimigosMap);
    const score = tokens.reduce((acc, t) => acc + (pText.includes(t) ? 1 : 0), 0);
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

export function resolverCulturasHomologadasProduto(
  prescricoes: readonly PrescricaoFitofarmaceuticaSeed[],
  apv: string,
  culturasMap?: TaxonLookup,
): string[] {
  if (!apv) return [];
  const seen = new Map<string, string>();
  for (const p of prescricoes) {
    if (p.apv_acm !== apv) continue;
    const opt = culturasMap?.get(p.eppo_cultura);
    const label = opt?.label ?? (p.nome_cultura_sci ? `${p.nome_cultura_pt ?? p.eppo_cultura} (${p.nome_cultura_sci})` : (p.nome_cultura_pt ?? p.eppo_cultura));
    const key = normalizeSearchText(opt?.nome_cientifico ?? p.nome_cultura_sci ?? label);
    if (key && !seen.has(key)) seen.set(key, label);
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'pt-PT'));
}
