import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';

export interface SnapshotResumoComparavel {
  readonly contagem_registos?: {
    readonly produtos?: number;
    readonly lmrs?: number;
  };
  readonly snapshot_repositorio?: {
    readonly produtos?: readonly DimensaoIdentidadeProduto[];
    readonly lmrs?: ReadonlyArray<{ readonly cas_number: string; readonly eppo_code: string; readonly lmr_mg_kg: number }>;
  };
}

export interface PppSyncReport {
  readonly gerado_em_iso: string;
  readonly fontes_recolhidas: readonly string[];
  readonly guard_bloqueado: boolean;
  readonly motivo_bloqueio: string | null;
  readonly novidades_produtos: readonly string[];
  readonly produtos_cancelados_ou_graca: readonly string[];
  readonly alteracoes_lmr: readonly string[];
  readonly totais: {
    readonly produtos_anterior: number;
    readonly produtos_novo: number;
    readonly lmrs_anterior: number;
    readonly lmrs_novo: number;
  };
}

export interface DiffGuardResult {
  readonly aprovado: boolean;
  readonly report: PppSyncReport;
}

const MAX_DROP_RATIO = 0.15;

export function avaliarDiffGuardEtl(params: {
  readonly anterior: SnapshotResumoComparavel | null;
  readonly novosProdutos: readonly DimensaoIdentidadeProduto[];
  readonly novosLmrs: ReadonlyArray<{ readonly cas_number: string; readonly eppo_code: string; readonly lmr_mg_kg: number }>;
  readonly fontesRecolhidas: readonly string[];
  readonly agoraIso?: string;
}): DiffGuardResult {
  const agoraIso = params.agoraIso ?? new Date().toISOString();
  const prevProds = params.anterior?.snapshot_repositorio?.produtos ?? [];
  const prevLmrs = params.anterior?.snapshot_repositorio?.lmrs ?? [];

  const prevProdMap = new Map(prevProds.map((p) => [p.apv_acm, p]));
  const newProdMap = new Map(params.novosProdutos.map((p) => [p.apv_acm, p]));

  const novidades = params.novosProdutos
    .filter((p) => !prevProdMap.has(p.apv_acm))
    .map((p) => `${p.apv_acm} (${p.nome_comercial})`);

  const canceladosOuGraca = prevProds
    .filter((p) => !newProdMap.has(p.apv_acm) || Boolean(p.datas_autorizacao?.limite_comercializacao))
    .filter((p) => !newProdMap.has(p.apv_acm))
    .map((p) => `${p.apv_acm} (${p.nome_comercial})`);

  const prevLmrMap = new Map(prevLmrs.map((l) => [`${l.cas_number}|${l.eppo_code}`, l.lmr_mg_kg]));
  const alteracoesLmr = params.novosLmrs
    .filter((l) => {
      const oldVal = prevLmrMap.get(`${l.cas_number}|${l.eppo_code}`);
      return oldVal !== undefined && oldVal !== l.lmr_mg_kg;
    })
    .map((l) => `${l.cas_number} · ${l.eppo_code}: ${prevLmrMap.get(`${l.cas_number}|${l.eppo_code}`)} -> ${l.lmr_mg_kg} mg/kg`);

  const dropProdutos = prevProds.length > 0 ? (prevProds.length - params.novosProdutos.length) / prevProds.length : 0;
  const dropLmrs = prevLmrs.length > 0 ? (prevLmrs.length - params.novosLmrs.length) / prevLmrs.length : 0;

  let guardBloqueado = false;
  let motivoBloqueio: string | null = null;
  if (dropProdutos > MAX_DROP_RATIO) {
    guardBloqueado = true;
    motivoBloqueio = `Quebra anómala de produtos (${Math.round(dropProdutos * 100)}% > 15%). Dados anteriores preservados.`;
  } else if (dropLmrs > MAX_DROP_RATIO) {
    guardBloqueado = true;
    motivoBloqueio = `Quebra anómala de LMRs (${Math.round(dropLmrs * 100)}% > 15%). Dados anteriores preservados.`;
  }

  return {
    aprovado: !guardBloqueado,
    report: {
      gerado_em_iso: agoraIso,
      fontes_recolhidas: params.fontesRecolhidas,
      guard_bloqueado: guardBloqueado,
      motivo_bloqueio: motivoBloqueio,
      novidades_produtos: novidades,
      produtos_cancelados_ou_graca: canceladosOuGraca,
      alteracoes_lmr: alteracoesLmr,
      totais: {
        produtos_anterior: prevProds.length,
        produtos_novo: params.novosProdutos.length,
        lmrs_anterior: prevLmrs.length,
        lmrs_novo: params.novosLmrs.length,
      },
    },
  };
}
