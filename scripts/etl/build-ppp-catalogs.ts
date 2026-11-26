import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { DimensaoIdentidadeProduto } from '../../src/lib/models/identidade-core.schema.ts';
import type { CompactPrescricoesPayload } from '../../src/features/ppp-consulta/ppp-cascade.helper.ts';
import {
  ASCENZA_BLEXIA_NAO_SIFITO,
  BIOSTASIA_NAO_PROFISSIONAL_DATA,
  BIOSTASIA_PROFISSIONAL_DATA,
} from './ppp-bioprotecao-catalog.data.ts';

interface AgroManualCacheShape {
  readonly [key: string]: { readonly apvs?: string[]; readonly upperNames?: string[] };
}

export interface PppEnrichmentTagEntry {
  readonly tags: readonly string[];
  readonly linha_comercial?: string;
}

export interface PppEnrichmentTagsPayload {
  readonly gerado_em_iso: string;
  readonly byApv: Readonly<Record<string, PppEnrichmentTagEntry>>;
}

const MPB_SUBS_RX = /(?:cobre|c[uú]prico|bordalesa|enxofre|azadiractina|bacillus|trichoderma|beauveria|spinosad|piretrina|[áa]cidos?\s+gordos|hidrogenocarbonato|caulino|laminarina|fosfato\s+f[eé]rrico|paraf[ií]nico|feromona|poli[eé]drose|granulose|aureobasidium|ampelomyces|cerevisane|quitosan|maltodextrina|extracto|extrato|óleo de laranja|lecitina|equisetum|urtiga)/i;
const APLIC_ESPEC_RX = /(?:fosforeto|metam|da[zs]omete|cloropicrina|dicloropropeno|fluoreto de sulfurilo|oxamil|oxamyl)/i;
const PRAGA_PI_SELETIVA_RX = /(?:bacillus|trichoderma|beauveria|spinosad|azadiractina|clorantraniliprol|ciantraniliprol|feromona|caulino|cobre|enxofre|bicarbonato)/i;

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

function loadJson<T>(relPath: string): T | null {
  const full = resolve(process.cwd(), relPath);
  if (!existsSync(full)) return null;
  return JSON.parse(readFileSync(full, 'utf8')) as T;
}

function writeUtf8NoBom(relPath: string, data: unknown): void {
  const full = resolve(process.cwd(), relPath);
  writeFileSync(full, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8' });
}

function main(): void {
  const produtos = loadJson<DimensaoIdentidadeProduto[]>('public/data/ppp-produtos.json') ?? [];
  const finAuth = loadJson<CompactPrescricoesPayload>('public/data/ppp-finalidades-autorizadas.json');
  const agroCache = loadJson<AgroManualCacheShape>('resources/ppp-sources/agromanual/agromanual-cache.json') ?? {};

  // 1. public/data/ppp-bioprotecao.json (exclui 100% PetLine, PetWash, Repell, Land Control; 36 Biostasia + 4 Ascenza Blexia = 40)
  const bioprotecao = [...BIOSTASIA_PROFISSIONAL_DATA, ...ASCENZA_BLEXIA_NAO_SIFITO].filter(
    (item) => !/petline|petwash|repell|land control/i.test(`${item.gama} ${item.nome_comercial}`),
  );
  if (bioprotecao.length !== 40) {
    throw new Error(`Contagem inesperada em ppp-bioprotecao.json: esperado 40, obtido ${bioprotecao.length}`);
  }
  writeUtf8NoBom('public/data/ppp-bioprotecao.json', bioprotecao);

  // 2. public/data/ppp-uso-nao-profissional.json (SIFITO Uso Não Profissional + Biostasia Repell / Land Control)
  const unpAgroApvs = new Set((agroCache['uso-nao-prof']?.apvs ?? []).map((a) => a.toUpperCase()));
  const unpAgroNames = new Set((agroCache['uso-nao-prof']?.upperNames ?? []).map(norm));
  const sifitoNaoProf = produtos
    .filter((p) => /n[aã]o profissional/i.test(p.ambito_utilizacao ?? '') || unpAgroApvs.has(p.apv_acm.toUpperCase()) || unpAgroNames.has(norm(p.nome_comercial)))
    .map((p) => ({
      ...p,
      origem: 'SIFITO / Agro Manual 2025',
      autorizado_drone_uav: false,
      tags_enriquecimento: ['Uso Não Profissional'],
    }));
  const biostasiaUrbanos = BIOSTASIA_NAO_PROFISSIONAL_DATA.map((b) => ({ ...b, origem: 'Biostasia · Uso Não Profissional' }));
  const usoNaoProfissional = [...sifitoNaoProf, ...biostasiaUrbanos];
  writeUtf8NoBom('public/data/ppp-uso-nao-profissional.json', usoNaoProfissional);

  // 3. public/data/ppp-enrichment-tags.json (MPB, Proteção Integrada, Aplicação Especializada, Usos Menores + Exceção Blexia)
  const umApvs = new Set<string>((agroCache['usos-menores']?.apvs ?? []).map((a) => a.toUpperCase()));
  const umNames = new Set<string>((agroCache['usos-menores']?.upperNames ?? []).map(norm));
  if (finAuth?.extras) {
    for (const r of finAuth.rows) {
      if (r[21] === undefined) continue;
      const ex = (finAuth.extras[r[21]] ?? '').split('\u001f');
      if (ex[2] && /sim/i.test(ex[2])) umApvs.add(r[0].toUpperCase());
    }
  }
  const mpbAgroApvs = new Set((agroCache.mpb?.apvs ?? []).map((a) => a.toUpperCase()));
  const espAgroApvs = new Set((agroCache['aplic-espec']?.apvs ?? []).map((a) => a.toUpperCase()));

  const byApv: Record<string, PppEnrichmentTagEntry> = {};
  for (const p of produtos) {
    const apvUp = p.apv_acm.toUpperCase();
    const nomeUp = norm(p.nome_comercial);
    const subs = p.substancias_ativas.map((s) => s.substancia.nome_comum_iso);
    const tags = new Set<string>();

    if (mpbAgroApvs.has(apvUp) || (subs.length > 0 && subs.every((s) => MPB_SUBS_RX.test(s)))) {
      tags.add('Modo de Produção Biológico');
    }
    if (tags.has('Modo de Produção Biológico') || subs.some((s) => PRAGA_PI_SELETIVA_RX.test(s))) {
      tags.add('Proteção Integrada');
    }
    if (/especializado/i.test(p.ambito_utilizacao ?? '') || espAgroApvs.has(apvUp) || subs.some((s) => APLIC_ESPEC_RX.test(s))) {
      tags.add('Aplicação Especializada');
    }
    if (umApvs.has(apvUp) || umNames.has(nomeUp)) {
      tags.add('Usos Menores');
    }

    // Exceção pragmática Ascenza Blexia homologada na DGAV: ACP 0172 (DOCTRIN 32) e AV 2345 (MIRINGO PRAYS)
    let linhaComercial: string | undefined;
    if (apvUp === 'ACP 0172' || apvUp === 'AV 2345' || /doctrin\s*32|miringo\s*prays/i.test(p.nome_comercial)) {
      linhaComercial = 'Linha Blexia · Ascenza';
      tags.add(linhaComercial);
    }

    if (tags.size > 0 || linhaComercial) {
      byApv[p.apv_acm] = linhaComercial
        ? { tags: Array.from(tags), linha_comercial: linhaComercial }
        : { tags: Array.from(tags) };
    }
  }

  const enrichmentPayload: PppEnrichmentTagsPayload = { gerado_em_iso: new Date().toISOString(), byApv };
  writeUtf8NoBom('public/data/ppp-enrichment-tags.json', enrichmentPayload);

  console.log(
    `[ETL Fase B] Gerados: ppp-bioprotecao.json (${bioprotecao.length}), ppp-uso-nao-profissional.json (${usoNaoProfissional.length}), ppp-enrichment-tags.json (${Object.keys(byApv).length} produtos enriquecidos).`,
  );
}

main();
