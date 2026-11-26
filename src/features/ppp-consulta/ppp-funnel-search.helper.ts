import { getCanonicoTaxonKey, formatMetricRange, type TaxonOption } from './ppp-cascade.helper.ts';
import { classificarCategoriaInimigoSemantica, splitNomeComumECientifico, type InimigoCategoriaSemantica } from './ppp-inimigo-taxonomia.helper.ts';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed.ts';
import { resolverGrupoResistencia } from './ppp-resistencia.helper.ts';
import { normalizeSearchText } from './ppp-search.helper.ts';
import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import { classificarAlvoBiologico, type CategoriaAlvoBiologico } from './ppp-alvo-biologico.helper.ts';

export type FunnelEntryMode = 'produto' | 'cultura' | 'inimigo';
export interface TopItemCount { readonly key: string; readonly label: string; readonly count: number }
export interface CulturaPreditivaSugestao { readonly key: string; readonly label: string; readonly nomeComum: string; readonly nomeCientifico: string; readonly topInimigos: readonly TopItemCount[]; readonly totalInimigos: number; readonly totalProdutos: number }
export interface InimigoPreditivoSugestao { readonly key: string; readonly label: string; readonly nomeComum: string; readonly nomeCientifico: string; readonly categoria: CategoriaAlvoBiologico | null; readonly categoriaSemantica: InimigoCategoriaSemantica; readonly topCulturas: readonly TopItemCount[]; readonly totalCulturas: number; readonly totalProdutos: number }
export interface ProdutoPreditivoSugestao { readonly apv_acm: string; readonly nome_comercial: string; readonly substancias: string; readonly moaTags: readonly string[]; readonly titular: string }
export interface SugestoesPreditivasCruzadas { readonly culturas: readonly CulturaPreditivaSugestao[]; readonly inimigos: readonly InimigoPreditivoSugestao[]; readonly produtos: readonly ProdutoPreditivoSugestao[] }

export const PRINCIPIOS_PROTECAO_INTEGRADA: readonly string[] = [
  '1. Prevenção e supressão (rotações culturais, cultivares resistentes, higiene e proteção de auxiliares).',
  '2. Monitorização dos organismos nocivos por observação em campo e sistemas de aviso agrícola.',
  '3. Decisão de intervenção baseada em estimativas de risco e níveis económicos de ataque (NEA).',
  '4. Prioridade a meios biológicos, físicos e não químicos sustentáveis face a produtos químicos.',
  '5. Seleção de produtos mais seletivos possível e com menor impacto na saúde humana, auxiliares e ambiente.',
  '6. Redução da aplicação de produtos ao estritamente necessário (doses, frequência e localização).',
  '7. Estratégias antirresistência com alternância de modos de ação (códigos FRAC, IRAC e HRAC).',
  '8. Verificação sistemática do sucesso das medidas aplicadas e registo no caderno de campo.',
];

export function isProdutoSifitoHomologado(produto: DimensaoIdentidadeProduto): boolean {
  if (produto.tabela_sifito_origem && /SIFITO/i.test(produto.tabela_sifito_origem)) return true;
  if (produto.tipo_autorizacao && /^(AV|APV|ACP|EXCECIONAL)$/i.test(produto.tipo_autorizacao)) return true;
  return /^(AV|APV|ACP|EXCECIONAL)\b/i.test(produto.apv_acm.trim());
}

export function isSeparadorDroneUavVisivel(produto: DimensaoIdentidadeProduto | null | undefined): boolean {
  if (!produto) return false;
  if (produto.autorizado_drone_uav === true) return true;
  const cat = `${produto.categoria_fitossanitaria ?? ''} ${(produto.distintivos_complementares ?? []).join(' ')} ${produto.tabela_sifito_origem ?? ''}`;
  const isBioprot = /bioprote[cç][aã]o|subst[aâ]ncia(?:s)?\s+de\s+base|bioestimula[cç][aã]o/i.test(cat);
  return isBioprot && !isProdutoSifitoHomologado(produto);
}

const cultLabelOf = (p: PrescricaoFitofarmaceuticaSeed, m?: ReadonlyMap<string, TaxonOption>) =>
  m?.get(p.eppo_cultura)?.label ?? (p.nome_cultura_sci ? `${p.nome_cultura_pt ?? p.eppo_cultura} (${p.nome_cultura_sci})` : (p.nome_cultura_pt ?? p.eppo_cultura));

const inimLabelOf = (p: PrescricaoFitofarmaceuticaSeed, m?: ReadonlyMap<string, TaxonOption>) =>
  m?.get(p.eppo_inimigo)?.label ?? (p.nome_inimigo_sci ? `${p.nome_inimigo_pt ?? p.eppo_inimigo} (${p.nome_inimigo_sci})` : (p.nome_inimigo_pt ?? p.eppo_inimigo));

export interface PrecomputedFunnelIndex {
  readonly culturas: ReadonlyArray<CulturaPreditivaSugestao & { readonly normText: string }>;
  readonly inimigos: ReadonlyArray<InimigoPreditivoSugestao & { readonly normText: string }>;
  readonly produtos: ReadonlyArray<ProdutoPreditivoSugestao & { readonly normText: string }>;
}

export function buildFunnelSearchIndex(
  prescricoes: readonly PrescricaoFitofarmaceuticaSeed[], produtos: readonly DimensaoIdentidadeProduto[],
  culturasMap?: ReadonlyMap<string, TaxonOption>, inimigosMap?: ReadonlyMap<string, TaxonOption>,
): PrecomputedFunnelIndex {
  const cultAcc = new Map<string, { label: string; sci?: string; normParts: Set<string>; apvs: Set<string>; inimigos: Map<string, { label: string; apvs: Set<string> }> }>();
  const inimAcc = new Map<string, { label: string; sci?: string; eppo: string; normParts: Set<string>; cat: CategoriaAlvoBiologico | null; funcoes: Set<string>; apvs: Set<string>; culturas: Map<string, { label: string; apvs: Set<string> }> }>();
  for (const p of prescricoes) {
    const cKey = getCanonicoTaxonKey(p.eppo_cultura, culturasMap, p.nome_cultura_sci);
    const iKey = getCanonicoTaxonKey(p.eppo_inimigo, inimigosMap, p.nome_inimigo_sci);
    const cLabel = cultLabelOf(p, culturasMap); const iLabel = inimLabelOf(p, inimigosMap);
    const ce = cultAcc.get(cKey) ?? { label: cLabel, sci: culturasMap?.get(p.eppo_cultura)?.nome_cientifico ?? p.nome_cultura_sci, normParts: new Set(), apvs: new Set(), inimigos: new Map() };
    ce.normParts.add(`${cLabel} ${p.eppo_cultura}`); ce.apvs.add(p.apv_acm);
    const ceInim = ce.inimigos.get(iKey) ?? { label: iLabel, apvs: new Set() };
    ceInim.apvs.add(p.apv_acm); ce.inimigos.set(iKey, ceInim); cultAcc.set(cKey, ce);

    const tax = inimigosMap?.get(p.eppo_inimigo);
    const cat = tax?.categoria_alvo ?? null;
    const ie = inimAcc.get(iKey) ?? { label: iLabel, sci: tax?.nome_cientifico ?? p.nome_inimigo_sci, eppo: p.eppo_inimigo, normParts: new Set(), cat, funcoes: new Set(), apvs: new Set(), culturas: new Map() };
    ie.normParts.add(`${iLabel} ${p.eppo_inimigo}`); ie.apvs.add(p.apv_acm);
    for (const f of (p.funcao ?? '').split(',')) { const t = f.trim(); if (t) ie.funcoes.add(t); }
    const ieCult = ie.culturas.get(cKey) ?? { label: cLabel, apvs: new Set() };
    ieCult.apvs.add(p.apv_acm); ie.culturas.set(cKey, ieCult); inimAcc.set(iKey, ie);
  }
  return {
    culturas: Array.from(cultAcc.entries()).map(([key, v]) => {
      const sp = splitNomeComumECientifico(v.label, v.sci);
      return { key, label: v.label, nomeComum: sp.comum, nomeCientifico: sp.cientifico, normText: normalizeSearchText(Array.from(v.normParts).join(' ')), totalInimigos: v.inimigos.size, totalProdutos: v.apvs.size, topInimigos: Array.from(v.inimigos.entries()).map(([ik, iv]) => ({ key: ik, label: iv.label, count: iv.apvs.size })).sort((a, b) => b.count - a.count).slice(0, 5) };
    }).sort((a, b) => a.nomeComum.localeCompare(b.nomeComum, 'pt-PT')),
    inimigos: Array.from(inimAcc.entries()).map(([key, v]) => {
      const sp = splitNomeComumECientifico(v.label, v.sci);
      const catSem = classificarCategoriaInimigoSemantica({ eppoCode: v.eppo, label: v.label, nomeCientifico: sp.cientifico, categoriaAlvo: v.cat, funcoesProdutos: v.funcoes });
      return { key, label: v.label, nomeComum: sp.comum, nomeCientifico: sp.cientifico, categoria: v.cat, categoriaSemantica: catSem, normText: normalizeSearchText(Array.from(v.normParts).join(' ')), totalCulturas: v.culturas.size, totalProdutos: v.apvs.size, topCulturas: Array.from(v.culturas.entries()).map(([ck, cv]) => ({ key: ck, label: cv.label, count: cv.apvs.size })).sort((a, b) => b.count - a.count).slice(0, 5) };
    }).sort((a, b) => a.nomeComum.localeCompare(b.nomeComum, 'pt-PT')),
    produtos: produtos.map((prod) => {
      const subs = prod.substancias_ativas.map((s) => s.substancia.nome_comum_iso).join(' + ');
      const moas = resolverGrupoResistencia(prod);
      const tags = (prod.distintivos_complementares ?? []).join(' ');
      return { apv_acm: prod.apv_acm, nome_comercial: prod.nome_comercial, substancias: subs, moaTags: moas, titular: prod.titular ?? 'Titular não declarado', normText: normalizeSearchText(`${prod.nome_comercial} ${prod.apv_acm} ${subs} ${moas.join(' ')} ${tags}`) };
    }),
  };
}

export function resolverSugestoesPreditivasComIndice(query: string, index: PrecomputedFunnelIndex): SugestoesPreditivasCruzadas {
  const norm = normalizeSearchText(query);
  if (norm.length < 2) return { culturas: [], inimigos: [], produtos: [] };
  const tokens = norm.split(' ').filter(Boolean);
  return {
    culturas: index.culturas.filter((c) => tokens.every((t) => c.normText.includes(t))).slice(0, 3),
    inimigos: index.inimigos.filter((i) => tokens.every((t) => i.normText.includes(t))).slice(0, 3),
    produtos: index.produtos.filter((p) => tokens.every((t) => p.normText.includes(t))).slice(0, 6),
  };
}

export function resolverSugestoesPreditivasCruzadas(
  query: string, prescricoes: readonly PrescricaoFitofarmaceuticaSeed[], produtos: readonly DimensaoIdentidadeProduto[],
  culturasMap?: ReadonlyMap<string, TaxonOption>, inimigosMap?: ReadonlyMap<string, TaxonOption>,
): SugestoesPreditivasCruzadas {
  if (normalizeSearchText(query).length < 2) return { culturas: [], inimigos: [], produtos: [] };
  return resolverSugestoesPreditivasComIndice(query, buildFunnelSearchIndex(prescricoes, produtos, culturasMap, inimigosMap));
}

export function resolverCockpitCultura(
  culturaKey: string, prescricoes: readonly PrescricaoFitofarmaceuticaSeed[], produtos: readonly DimensaoIdentidadeProduto[],
  culturasMap?: ReadonlyMap<string, TaxonOption>, inimigosMap?: ReadonlyMap<string, TaxonOption>,
) {
  const prodByApv = new Map(produtos.map((p) => [p.apv_acm, p]));
  let culturaLabel = culturaKey; const bbchSet = new Set<string>();
  const inimMap = new Map<string, { label: string; eppo: string; sci: string; cat: CategoriaAlvoBiologico | null; funcoes: Set<string>; apvs: Set<string> }>();
  const prodMap = new Map<string, ProdutoPreditivoSugestao>();
  for (const p of prescricoes) {
    if (getCanonicoTaxonKey(p.eppo_cultura, culturasMap, p.nome_cultura_sci) !== culturaKey && p.eppo_cultura !== culturaKey) continue;
    culturaLabel = cultLabelOf(p, culturasMap);
    const bbch = (p.estadios_bbch || p.epoca_fenologica || '').trim();
    if (bbch && bbch !== '-' && bbch !== 'N/D') bbchSet.add(bbch);
    const iKey = getCanonicoTaxonKey(p.eppo_inimigo, inimigosMap, p.nome_inimigo_sci);
    const tax = inimigosMap?.get(p.eppo_inimigo);
    const ie = inimMap.get(iKey) ?? { label: inimLabelOf(p, inimigosMap), eppo: p.eppo_inimigo, sci: tax?.nome_cientifico || p.nome_inimigo_sci || '', cat: tax?.categoria_alvo ?? null, funcoes: new Set(), apvs: new Set() };
    for (const f of (p.funcao ?? '').split(',')) { const t = f.trim(); if (t) ie.funcoes.add(t); }
    ie.apvs.add(p.apv_acm); inimMap.set(iKey, ie);
    if (!prodMap.has(p.apv_acm)) {
      const prod = prodByApv.get(p.apv_acm);
      if (prod) prodMap.set(p.apv_acm, { apv_acm: prod.apv_acm, nome_comercial: prod.nome_comercial, substancias: prod.substancias_ativas.map((s) => s.substancia.nome_comum_iso).join(' + '), moaTags: resolverGrupoResistencia(prod), titular: prod.titular ?? 'Titular não declarado' });
    }
  }
  return {
    culturaKey, culturaLabel, janelasBbch: Array.from(bbchSet).slice(0, 8),
    inimigos: Array.from(inimMap.entries()).map(([key, v]) => ({ key, label: v.label, count: v.apvs.size, categoriaSemantica: classificarCategoriaInimigoSemantica({ eppoCode: v.eppo, label: v.label, nomeCientifico: v.sci, categoriaAlvo: v.cat, funcoesProdutos: v.funcoes }) })).sort((a, b) => a.label.localeCompare(b.label, 'pt-PT')),
    produtos: Array.from(prodMap.values()).sort((a, b) => a.nome_comercial.localeCompare(b.nome_comercial, 'pt-PT')),
  };
}

export function resolverCockpitInimigo(
  inimigoKey: string, prescricoes: readonly PrescricaoFitofarmaceuticaSeed[],
  culturasMap?: ReadonlyMap<string, TaxonOption>, inimigosMap?: ReadonlyMap<string, TaxonOption>,
) {
  let inimigoLabel = inimigoKey; let eppo = inimigoKey; let sci = '';
  let categoria: CategoriaAlvoBiologico | null = null; const funcoes = new Set<string>();
  const cultMap = new Map<string, { label: string; apvs: Set<string> }>();
  for (const p of prescricoes) {
    if (getCanonicoTaxonKey(p.eppo_inimigo, inimigosMap, p.nome_inimigo_sci) !== inimigoKey && p.eppo_inimigo !== inimigoKey) continue;
    inimigoLabel = inimLabelOf(p, inimigosMap); eppo = p.eppo_inimigo;
    const tax = inimigosMap?.get(p.eppo_inimigo);
    sci = sci || tax?.nome_cientifico || p.nome_inimigo_sci || '';
    categoria = categoria ?? tax?.categoria_alvo ?? null;
    for (const f of (p.funcao ?? '').split(',')) { const t = f.trim(); if (t) funcoes.add(t); }
    const cKey = getCanonicoTaxonKey(p.eppo_cultura, culturasMap, p.nome_cultura_sci);
    const ce = cultMap.get(cKey) ?? { label: cultLabelOf(p, culturasMap), apvs: new Set() };
    ce.apvs.add(p.apv_acm); cultMap.set(cKey, ce);
  }
  const sem = classificarCategoriaInimigoSemantica({ eppoCode: eppo, label: inimigoLabel, nomeCientifico: sci, categoriaAlvo: categoria, funcoesProdutos: funcoes });
  const alvos = sem === 'Praga' ? ['Ovicida', 'Larvicida', 'Adulticida (Contacto / Ingestão)'] : sem === 'Infestante' ? ['Pré-emergência', 'Pós-emergência'] : ['Preventivo', 'Curativo', 'Antiesporulante'];
  return { inimigoKey, inimigoLabel, categoria: categoria ?? classificarAlvoBiologico(sci, inimigoLabel), alvosBiologicos: alvos, culturas: Array.from(cultMap.entries()).map(([key, v]) => ({ key, label: v.label, count: v.apvs.size })).sort((a, b) => a.label.localeCompare(b.label, 'pt-PT')) };
}

export function resolverComparativoIntersecao(
  culturaKey: string, inimigoKey: string, prescricoes: readonly PrescricaoFitofarmaceuticaSeed[], produtos: readonly DimensaoIdentidadeProduto[],
  culturasMap?: ReadonlyMap<string, TaxonOption>, inimigosMap?: ReadonlyMap<string, TaxonOption>,
) {
  const prodByApv = new Map(produtos.map((p) => [p.apv_acm, p]));
  let culturaLabel = culturaKey; let inimigoLabel = inimigoKey;
  const itensMap = new Map<string, { apv_acm: string; nome_comercial: string; titular: string; moaTags: readonly string[]; doseTexto: string; intervaloSeguranca: string }>();
  for (const p of prescricoes) {
    const matchC = getCanonicoTaxonKey(p.eppo_cultura, culturasMap, p.nome_cultura_sci) === culturaKey || p.eppo_cultura === culturaKey;
    const matchI = getCanonicoTaxonKey(p.eppo_inimigo, inimigosMap, p.nome_inimigo_sci) === inimigoKey || p.eppo_inimigo === inimigoKey;
    if (!matchC || !matchI) continue;
    culturaLabel = cultLabelOf(p, culturasMap); inimigoLabel = inimLabelOf(p, inimigosMap);
    if (itensMap.has(p.apv_acm)) continue;
    const prod = prodByApv.get(p.apv_acm);
    if (prod) itensMap.set(p.apv_acm, { apv_acm: prod.apv_acm, nome_comercial: prod.nome_comercial, titular: prod.titular ?? 'Titular não declarado', moaTags: resolverGrupoResistencia(prod), doseTexto: formatMetricRange(p.dose_solo_ga_min, p.dose_solo_ga_max, p.unidade_ga, 2), intervaloSeguranca: p.intervalo_seguranca_dias === 1 ? '1 dia' : `${p.intervalo_seguranca_dias} dias` });
  }
  return { culturaLabel, inimigoLabel, itens: Array.from(itensMap.values()).sort((a, b) => a.nome_comercial.localeCompare(b.nome_comercial, 'pt-PT')) };
}
