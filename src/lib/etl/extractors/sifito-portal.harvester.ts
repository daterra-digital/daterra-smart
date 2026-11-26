import type { DimensaoIdentidadeProduto, EstadoSifito } from '../../models/identidade-core.schema.ts';
import { fetchComResiliencia } from '../http-client.service.ts';
import { SIFITO_PRODUTOS_ENDPOINTS, SIFITO_USOS_ENDPOINTS, type SifitoTabelaEndpoint } from './sifito-endpoints.config.ts';
import { importarProdutosSifito } from './sifito-ppdb-tabular.importer.ts';
import {
  cleanSifitoCampo,
  formatIsoDate10,
  normalizarAmbienteSifito,
  normalizarFuncaoSifito,
  parseRangeWithUnit,
  parseSaSinSubstancias,
  splitEppoCodes,
} from './sifito-row-parser.helper.ts';

export interface SifitoUsoAutorizadoReal {
  readonly estado_membro: 'PT'; readonly apv_acm: string; readonly estado_sifito: EstadoSifito; readonly tabela_sifito_origem: string;
  readonly funcao: string; readonly eppo_cultura: string; readonly eppo_inimigo: string; readonly nome_cultura_pt: string;
  readonly nome_cultura_sci: string; readonly nome_inimigo_pt: string; readonly nome_inimigo_sci: string;
  readonly situacao_particular: string; readonly ambiente_cultivo: string; readonly uso_menor: string;
  readonly um_no_rotulo: string; readonly requerente_um: string; readonly tipo_utilizacao: string;
  readonly epoca_fenologica: string; readonly tecnica_equipamento: string; readonly condicoes_especificas: string;
  readonly autorizacao_finalidade: string; readonly validade_finalidade: string;
  readonly limite_comercializacao_finalidade: string; readonly limite_utilizacao_finalidade: string;
  readonly dose_solo_ga_min: number; readonly dose_solo_ga_max: number; readonly unidade_ga: string;
  readonly concentracao_min: number | null; readonly concentracao_max: number | null; readonly unidade_concentracao: string;
  readonly dose_eppo_lwa: string; readonly dose_eppo_trv: string; readonly nota_validade_pais_3d: string;
  readonly volume_calda_min_l_ha: number; readonly volume_calda_max_l_ha: number; readonly unidade_volume_calda: string;
  readonly modo_preparacao_calda: string; readonly modo_utilizacao_aplicacao: string; readonly precaucoes_biologicas_mistura: string;
  readonly max_aplicacoes: number; readonly intervalo_minimo_dias: number; readonly estadios_bbch: string;
  readonly intervalo_seguranca_dias: number; readonly intervalo_reentrada_horas: number; readonly zona_tampao_spe3_metros: number;
  readonly restricao_abelhas_spe8: string; readonly codigos_epi: readonly string[]; readonly fonte_recolha: string; readonly data_recolha: string;
}

export interface SifitoHarvestResult {
  readonly fonte_estado: 'REAL_EXTRAIDO' | 'INDISPONIVEL_SEM_FALLBACK_FICTICIO';
  readonly diagnostico: string; readonly produtos: DimensaoIdentidadeProduto[];
  readonly prescricoes: SifitoUsoAutorizadoReal[];
  readonly por_estado: Readonly<Record<EstadoSifito, { readonly produtos: number; readonly prescricoes: number }>>;
}

const SIFITO_UA = 'DATERRA-Smart-ETL/1.0 (+https://daterra.pt)';

export function parseSifitoHtmlCards(html: string): Array<Record<string, unknown>> {
  const rows: Array<Record<string, unknown>> = [];
  const rx = /data-apv="([^"]+)"[^>]*data-nome="([^"]+)"[^>]*data-substancia="([^"]+)"[^>]*data-cas="([^"]*)"[^>]*data-conc="([^"]+)"[^>]*data-unid="([^"]+)"/gi;
  for (let m = rx.exec(html); m !== null; m = rx.exec(html)) {
    rows.push({ apv_acm: m[1], nome_comercial: m[2], substancia_ativa: m[3], cas_number: m[4] || undefined, concentracao: Number(m[5].replace(',', '.')), unidade_concentracao: m[6] });
  }
  return rows;
}

export function parseSifitoUsoRows(
  item: Record<string, unknown>, dataRecolha: string, estadoSifito: EstadoSifito = 'EM_VIGOR', tabelaOrigem = 'SIFITO · Finalidades em Vigor',
): SifitoUsoAutorizadoReal[] {
  const apv = `${String(item.TipoAutProd ?? 'APV').trim()} ${String(item.NumAutProd ?? '').trim()}`.trim();
  const cultCodes = splitEppoCodes(item.Oeppcult);
  const inimCodes = splitEppoCodes(item.Oeppinim);
  if (!apv || cultCodes.length === 0 || inimCodes.length === 0) return [];

  const funcao = normalizarFuncaoSifito(String(item.Funcao ?? ''));
  const dose = parseRangeWithUnit(String(item.Dose ?? ''), 'L/ha');
  const conc = parseRangeWithUnit(String(item.Concentracao ?? ''), 'g/hL');
  const vol = parseRangeWithUnit(String(item.VolumeCalda ?? ''), 'L/ha');
  const maxParts = String(item['NºMaxAplic'] ?? '').split('/');
  const isIrParts = String(item.IsIr ?? '').split('/');
  const cond = cleanSifitoCampo(item['Condições']) || 'Consultar condições no rótulo.';
  const spe3Match = /(\d+)\s*m(?:etros)?\s*(?:de\s*zona|a\s*linhas|tamp[aã]o)/i.exec(cond);
  const epoca = cleanSifitoCampo(item['ÉpocaAplic']) || 'Pulverização conforme rótulo.';
  const bbchMatch = /BBCH\s*\d+\s*[-–]\s*\d+/i.exec(epoca);
  const umFlag = /^s/i.test(String(item.Um ?? '').trim()) ? 'Sim' : 'Não';

  const out: SifitoUsoAutorizadoReal[] = [];
  for (const eppoCult of cultCodes) {
    for (const eppoInim of inimCodes) {
      out.push({
        estado_membro: 'PT', apv_acm: apv, estado_sifito: estadoSifito, tabela_sifito_origem: tabelaOrigem, funcao,
        eppo_cultura: eppoCult, eppo_inimigo: eppoInim,
        nome_cultura_pt: String(item.NomeCultura ?? eppoCult).trim(), nome_cultura_sci: String(item.NomeCientCult ?? eppoCult).trim(),
        nome_inimigo_pt: String(item.NomeInimigo ?? eppoInim).trim(), nome_inimigo_sci: String(item.NomeCientInim ?? eppoInim).trim(),
        situacao_particular: cleanSifitoCampo(item.SitPartic), ambiente_cultivo: normalizarAmbienteSifito(item.ArLivreProtInt),
        uso_menor: umFlag, um_no_rotulo: cleanSifitoCampo(item['Umrótulo']), requerente_um: cleanSifitoCampo(item.ReqUm),
        tipo_utilizacao: cleanSifitoCampo(item.TipoUtilDivulg1), epoca_fenologica: epoca, tecnica_equipamento: cleanSifitoCampo(item['TécnAplic']) || 'Pulverização',
        condicoes_especificas: cond, autorizacao_finalidade: formatIsoDate10(item.DataAutF1), validade_finalidade: formatIsoDate10(item.DataValidF1),
        limite_comercializacao_finalidade: formatIsoDate10(item.DataLimComF1), limite_utilizacao_finalidade: formatIsoDate10(item.DataLimUtilF1),
        dose_solo_ga_min: dose.min, dose_solo_ga_max: dose.max, unidade_ga: dose.unit || 'L/ha',
        concentracao_min: conc.present ? conc.min : null, concentracao_max: conc.present ? conc.max : null, unidade_concentracao: conc.present ? conc.unit : '',
        dose_eppo_lwa: 'N/D', dose_eppo_trv: 'N/D', nota_validade_pais_3d: 'Prevalece a dose regulamentar autorizada no SIFITO/DGAV.',
        volume_calda_min_l_ha: vol.min, volume_calda_max_l_ha: vol.max, unidade_volume_calda: vol.present ? vol.unit : '',
        modo_preparacao_calda: 'Seguir ordem W.A.L.E.S. com agitação contínua.', modo_utilizacao_aplicacao: epoca,
        precaucoes_biologicas_mistura: cond, max_aplicacoes: Number((maxParts[0]?.match(/\d+/) ?? ['1'])[0]) || 1,
        intervalo_minimo_dias: Number((maxParts[1]?.match(/\d+/) ?? ['0'])[0]) || 0, estadios_bbch: bbchMatch?.[0] ?? 'Conforme rótulo',
        intervalo_seguranca_dias: Number((isIrParts[0]?.match(/\d+/) ?? ['0'])[0]) || 0, intervalo_reentrada_horas: Number((isIrParts[1]?.match(/\d+/) ?? ['0'])[0]) || 0,
        zona_tampao_spe3_metros: spe3Match ? Number(spe3Match[1]) : 5, restricao_abelhas_spe8: /abelha|flora[çc][aã]o|SPe8/i.test(cond) ? cond : 'Respeitar ausência de abelhas.',
        codigos_epi: ['EPI-LU-01', 'EPI-FA-02', 'EPI-OC-03'], fonte_recolha: tabelaOrigem, data_recolha: dataRecolha,
      });
    }
  }
  return out;
}

export function parseSifitoUsoRow(item: Record<string, unknown>, dataRecolha: string, estadoSifito: EstadoSifito = 'EM_VIGOR', tabelaOrigem = 'SIFITO · Finalidades em Vigor'): SifitoUsoAutorizadoReal | null {
  return parseSifitoUsoRows(item, dataRecolha, estadoSifito, tabelaOrigem)[0] ?? null;
}

function mapSifitoKendoProduto(item: Record<string, unknown>, ep: SifitoTabelaEndpoint): Record<string, unknown> {
  const tipo = String(item.TipoAutProd ?? 'APV').trim();
  const num = String(item.NumAutProd ?? '').trim();
  const cand = String(item.PfCandSubstA50 ?? '').toLowerCase() === 'sim';
  const picts = String(item.ClassifPicts ?? '').split(';').map((s) => s.trim()).filter((s) => /^GHS\d{2}$/.test(s));
  return {
    apv_acm: num ? `${tipo} ${num}` : '', nome_comercial: String(item.DesignCom ?? '').trim(),
    tipo_autorizacao: ['AV', 'APV', 'ACP', 'EXCECIONAL'].includes(tipo) ? tipo : 'APV',
    estado_sifito: ep.estado_sifito, tabela_sifito_origem: ep.tabela_origem,
    categoria_fitossanitaria: normalizarFuncaoSifito('', String(item.descrit ?? '')),
    titular: String(item.Req2 ?? '').trim() || undefined, ambito_utilizacao: String(item.TipoUtilDivulg1 ?? '').trim() || undefined,
    tipo_formulacao: String(item.TipoFormul2 ?? '').trim() || undefined,
    datas_autorizacao: { submissao_dossier: formatIsoDate10(item['DataAutorização']) || undefined, validade_dossier: formatIsoDate10(item.DataValidAut) || undefined, limite_comercializacao: formatIsoDate10(item.DataLimCom) || undefined, limite_aplicacao: formatIsoDate10(item.DataLimUtil) || undefined },
    pictogramas_clp: picts.length > 0 ? picts : undefined, classificacao_toxicologica: String(item.PalavraSinalFrases ?? '').trim() || undefined,
    substancias_ativas: parseSaSinSubstancias(String(item.SaSin ?? ''), String(item.Teores ?? ''), item.TeoresP, cand),
  };
}

async function fetchPageSifito(ep: SifitoTabelaEndpoint, page: number): Promise<{ rows: Array<Record<string, unknown>>; total: number }> {
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', 'User-Agent': SIFITO_UA };
  const resp = await fetchComResiliencia(ep.url, { method: 'POST', headers, body: `sort=DesignCom-asc&page=${page}&pageSize=${ep.pageSize}&group=&filter=` }, { maxRetries: 2, baseDelayMs: 350 });
  const json = (await resp.json()) as { Data?: Array<Record<string, unknown>>; Total?: number };
  return { rows: json?.Data ?? [], total: json?.Total ?? 0 };
}

async function fetchPaginadoSifito(ep: SifitoTabelaEndpoint): Promise<Array<Record<string, unknown>>> {
  const first = await fetchPageSifito(ep, 1);
  if (first.rows.length === 0) return [];
  const all = [...first.rows];
  const totalPages = Math.min(ep.maxPages, Math.max(1, Math.ceil((first.total || first.rows.length) / ep.pageSize)));
  for (let start = 2; start <= totalPages; start += 4) {
    const pages = Array.from({ length: Math.min(4, totalPages - start + 1) }, (_, i) => start + i);
    for (const part of await Promise.all(pages.map((p) => fetchPageSifito(ep, p)))) all.push(...part.rows);
  }
  return all;
}

export class SifitoPortalHarvester {
  private readonly enableLiveFetch: boolean;
  constructor(options: { readonly enableLiveFetch?: boolean } = {}) { this.enableLiveFetch = options.enableLiveFetch ?? true; }

  public async recolher(): Promise<SifitoHarvestResult> {
    const porEstado: Record<EstadoSifito, { produtos: number; prescricoes: number }> = {
      EM_VIGOR: { produtos: 0, prescricoes: 0 }, CANCELADA_VENDA_PERMITIDA: { produtos: 0, prescricoes: 0 },
      CANCELADA_USO_PERMITIDO: { produtos: 0, prescricoes: 0 }, CANCELADA_INTERDITA: { produtos: 0, prescricoes: 0 },
    };
    if (!this.enableLiveFetch) return { fonte_estado: 'INDISPONIVEL_SEM_FALLBACK_FICTICIO', diagnostico: 'Fetch desativado', produtos: [], prescricoes: [], por_estado: porEstado };
    try {
      const produtos: DimensaoIdentidadeProduto[] = [];
      const prescricoes: SifitoUsoAutorizadoReal[] = [];
      const hoje = new Date().toLocaleDateString('pt-PT');
      for (const ep of SIFITO_PRODUTOS_ENDPOINTS) {
        const parsed = importarProdutosSifito((await fetchPaginadoSifito(ep)).map((r) => mapSifitoKendoProduto(r, ep))).validos;
        produtos.push(...parsed);
        porEstado[ep.estado_sifito].produtos += parsed.length;
      }
      for (const ep of SIFITO_USOS_ENDPOINTS) {
        const parsed = (await fetchPaginadoSifito(ep)).flatMap((u) => parseSifitoUsoRows(u, hoje, ep.estado_sifito, ep.tabela_origem));
        prescricoes.push(...parsed);
        porEstado[ep.estado_sifito].prescricoes += parsed.length;
      }
      return { fonte_estado: produtos.length > 0 ? 'REAL_EXTRAIDO' : 'INDISPONIVEL_SEM_FALLBACK_FICTICIO', diagnostico: `${produtos.length} produtos e ${prescricoes.length} finalidades extraídas das 4 categorias SIFITO`, produtos, prescricoes, por_estado: porEstado };
    } catch (err) {
      return { fonte_estado: 'INDISPONIVEL_SEM_FALLBACK_FICTICIO', diagnostico: err instanceof Error ? err.message : 'Falha SIFITO', produtos: [], prescricoes: [], por_estado: porEstado };
    }
  }
}
