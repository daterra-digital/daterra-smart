import { db } from '../../db/db.ts';
import { getOutboxSessionUser } from '../../services/outbox/outboxService.ts';
import { LEGACY_UNASSIGNED_MARKER } from '../../types/calculator.ts';
import { normalizeSearchText } from './ppp-search.helper.ts';

export interface EmpresaDistribuidora {
  readonly id: string;
  readonly nome_comercial: string;
  readonly titulares_associados: readonly string[];
  readonly morada: string;
  readonly telefone: string;
  readonly email: string;
  readonly website: string;
  readonly descricao_tecnica: string;
}

export interface ResolucaoDistribuidora {
  readonly distribuidora: EmpresaDistribuidora | null;
  readonly detentoraAutorizacao: string;
}

export interface CamposDistribuidorSnapshot {
  readonly empresaDistribuidora?: string; readonly morada?: string; readonly codigoPostal?: string;
  readonly telefone?: string; readonly email?: string; readonly website?: string;
}

export interface AtualizacaoDistribuidorInput {
  readonly empresaDistribuidora: string; readonly morada?: string; readonly codigoPostal?: string;
  readonly telefone?: string; readonly email?: string; readonly website: string;
  readonly empresaDetentora: string; readonly produtoApv: string;
  readonly detalheAtualizacao: string; readonly contactoOpcional?: string;
  readonly valoresAnteriores?: CamposDistribuidorSnapshot;
}

export function extrairCodigoPostalMorada(morada?: string | null): string {
  const match = morada ? /\b\d{4}-\d{3}\b/.exec(morada) : null;
  return match ? match[0] : '';
}

export const DISTRIBUIDOR_FALLBACK_LIST: readonly EmpresaDistribuidora[] = [
  { id: 'ascenza', nome_comercial: 'ASCENZA Agro, S.A.', titulares_associados: ['ASCENZA', 'SAPEC', 'TRADECORP'], morada: 'Setúbal, Portugal', telefone: '+351 265 710 100', email: 'info.pt@ascenza.rovensa.com', website: 'https://www.ascenza.pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'bayer', nome_comercial: 'Bayer Crop Science Portugal', titulares_associados: ['BAYER', 'MONSANTO'], morada: 'Carnaxide, Portugal', telefone: '+351 214 172 121', email: 'cropscience.pt@bayer.com', website: 'https://www.cropscience.bayer.pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'syngenta', nome_comercial: 'Syngenta Crop Protection Portugal', titulares_associados: ['SYNGENTA'], morada: 'Lisboa, Portugal', telefone: '+351 217 943 300', email: 'syngenta.portugal@syngenta.com', website: 'https://www.syngenta.pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'basf', nome_comercial: 'BASF Portuguesa, S.A.', titulares_associados: ['BASF', 'BASFAGRI'], morada: 'Prior Velho, Portugal', telefone: '+351 219 499 900', email: 'agro.pt@basf.com', website: 'https://www.agro.basf.pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'corteva', nome_comercial: 'Corteva Agriscience Portugal', titulares_associados: ['CORTEVA', 'CTVA'], morada: 'Carnaxide, Portugal', telefone: '+351 214 257 600', email: 'portugal.info@corteva.com', website: 'https://www.corteva.pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'adama', nome_comercial: 'ADAMA Portugal, Lda.', titulares_associados: ['ADAMA'], morada: 'Lisboa, Portugal', telefone: '+351 217 220 790', email: 'portugal@adama.com', website: 'https://www.adama.com/portugal/pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'sipcam', nome_comercial: 'Sipcam Portugal, S.A.', titulares_associados: ['SIPCAM', 'SIPCAM P', 'SIPCAMOX'], morada: 'Carnaxide, Portugal', telefone: '+351 214 164 490', email: 'sipcam@sipcam.pt', website: 'https://www.sipcam.pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'nufarm', nome_comercial: 'Nufarm Portugal, Lda.', titulares_associados: ['NUFARM', 'NUFARM_P'], morada: 'Lisboa, Portugal', telefone: '+351 218 923 440', email: 'info.pt@nufarm.com', website: 'https://nufarm.com/pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'upl', nome_comercial: 'UPL Portugal', titulares_associados: ['UPL', 'UPLHCOOP', 'UPL LTD', 'ARYSTABN'], morada: 'Carnaxide, Portugal', telefone: '+351 214 245 100', email: 'upl.portugal@upl-ltd.com', website: 'https://www.upl-ltd.com/pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'fmc', nome_comercial: 'FMC Agricultural Solutions Portugal', titulares_associados: ['FMC', 'FMC_ES', 'CHE'], morada: 'Algés, Portugal', telefone: '+351 214 121 930', email: 'portugal.agro@fmc.com', website: 'https://ag.fmc.com/pt/pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'certis-belchim', nome_comercial: 'Certis Belchim Portugal', titulares_associados: ['CERTBEL', 'CERTIS', 'BELCHIM', 'ISK'], morada: 'Lisboa, Portugal', telefone: '+351 213 513 000', email: 'info.pt@certisbelchim.com', website: 'https://www.certisbelchim.pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
  { id: 'selectis', nome_comercial: 'Selectis — Produtos Agrícolas, S.A.', titulares_associados: ['SELECTIS', 'AGROTART', 'LAINCO', 'IQV', 'GLOBAC', 'SHAESP', 'ALBTKI'], morada: 'Batalha, Portugal', telefone: '+351 244 769 200', email: 'geral@selectis.pt', website: 'https://www.selectis.pt', descricao_tecnica: 'Empresa distribuidora em Portugal.' },
];

let cachedList: readonly EmpresaDistribuidora[] | null = null;
const LS_FALLBACK_KEY = 'daterra_ppp_distribuidor_updates';

export function sanitizeWebsiteUrl(rawUrl?: string): string | null {
  const clean = (rawUrl ?? '').trim();
  if (!clean) return null;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export async function carregarDistribuidoresCatalogo(): Promise<readonly EmpresaDistribuidora[]> {
  if (cachedList) return cachedList;
  if (typeof fetch !== 'function') return DISTRIBUIDOR_FALLBACK_LIST;
  try {
    const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/';
    const res = await fetch(`${base}data/ppp-distribuidores.json`);
    if (!res.ok) return DISTRIBUIDOR_FALLBACK_LIST;
    const data = (await res.json()) as EmpresaDistribuidora[];
    if (Array.isArray(data) && data.length > 0) {
      cachedList = data;
      return data;
    }
  } catch {
    return DISTRIBUIDOR_FALLBACK_LIST;
  }
  return DISTRIBUIDOR_FALLBACK_LIST;
}

export function resolverEmpresaDistribuidora(
  titularRaw?: string,
  lista: readonly EmpresaDistribuidora[] = cachedList ?? DISTRIBUIDOR_FALLBACK_LIST,
): ResolucaoDistribuidora {
  const detentora = titularRaw?.trim() || 'Titular não declarado no SIFITO';
  const norm = normalizeSearchText(detentora);
  if (!norm || norm === 'titular nao declarado no sifito') return { distribuidora: null, detentoraAutorizacao: detentora };

  const match = lista.find((emp) => {
    if (normalizeSearchText(emp.nome_comercial).includes(norm)) return true;
    return emp.titulares_associados.some((t) => {
      const nt = normalizeSearchText(t);
      return nt === norm || norm.includes(nt) || nt.includes(norm);
    });
  }) ?? null;

  return { distribuidora: match, detentoraAutorizacao: detentora };
}

export async function registarAtualizacaoDistribuidorOffline(
  input: AtualizacaoDistribuidorInput,
): Promise<{ readonly channel: 'dexie-outbox' | 'local-storage'; readonly timestamp: string }> {
  const timestamp = new Date().toISOString();
  const website = sanitizeWebsiteUrl(input.website) ?? input.website.trim();
  const payload = {
    ...input, website, submetido_em: timestamp, origem: 'ppp-consulta-distribuidor-modal',
    valores_anteriores: input.valoresAnteriores ?? null,
    valores_novos: { empresaDistribuidora: input.empresaDistribuidora, morada: input.morada ?? '', codigoPostal: input.codigoPostal ?? '', telefone: input.telefone ?? '', email: input.email ?? '', website },
  };
  try {
    await db.mutation_outbox.add({
      entityId: `distribuidor:${input.produtoApv || input.empresaDetentora || 'geral'}:${Date.now()}`,
      entityType: 'ppp_distribuidor_update',
      operation: 'UPDATE',
      payload,
      synced: 0,
      updatedAt: timestamp,
      attempts: 0,
      userId: getOutboxSessionUser() ?? LEGACY_UNASSIGNED_MARKER,
    });
    return { channel: 'dexie-outbox', timestamp };
  } catch {
    if (typeof localStorage !== 'undefined') {
      const prevRaw = localStorage.getItem(LS_FALLBACK_KEY);
      const prev = prevRaw ? (JSON.parse(prevRaw) as unknown[]) : [];
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify([...prev, payload]));
    }
    return { channel: 'local-storage', timestamp };
  }
}
