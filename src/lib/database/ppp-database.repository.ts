import type {
  EtlAtribuicaoLegal,
  EtlBatchEnvelope,
  EtlExecutionStatus,
} from '../etl/etl-orchestrator.service.ts';
import type {
  EcotoxicologiaEfsa,
  LmrComunitario,
  ParametrosFisicoQuimicos,
} from '../models/enriquecimento-cientifico.schema.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';
import type {
  ColecaoStewardship,
  ConteudoMicroLearning,
  RegraMitigacaoPes,
} from '../models/stewardship-learning.schema.ts';

export interface IngestaoAuditoriaRecord {
  readonly source_id: string;
  readonly status: EtlExecutionStatus;
  readonly executado_em: string;
  readonly registos_validos: number;
  readonly registos_quarentena: number;
  readonly atribuicao_legal: EtlAtribuicaoLegal;
}

function buildLmrKey(item: LmrComunitario): string {
  const utcDay = item.data_entrada_vigor.toISOString().slice(0, 10);
  return `${item.cas_number.trim()}|${item.eppo_code.trim().toUpperCase()}|${utcDay}`;
}

/**
 * Repositório idempotente em memória para a PPP DATERRA Smart Database.
 * Prepara os dados canónicos e atribuições legais para sincronização com Dexie.js 4 ou PostgreSQL.
 */
export class PppDatabaseRepository {
  private readonly produtos = new Map<string, DimensaoIdentidadeProduto>();
  private readonly lmrs = new Map<string, LmrComunitario>();
  private readonly ecotoxicologia = new Map<string, EcotoxicologiaEfsa>();
  private readonly parametros = new Map<string, ParametrosFisicoQuimicos>();
  private readonly pilulas = new Map<string, ConteudoMicroLearning>();
  private readonly regrasMitigacao = new Map<string, RegraMitigacaoPes>();
  private readonly historicoIngestao: IngestaoAuditoriaRecord[] = [];
  private readonly atribuicoesAtivas = new Map<string, EtlAtribuicaoLegal>();

  public upsertProdutos(produtos: readonly DimensaoIdentidadeProduto[]): number {
    for (const produto of produtos) {
      const key = produto.apv_acm.trim().toUpperCase();
      this.produtos.set(key, produto);
    }
    return this.produtos.size;
  }

  public ingestLmrEnvelope(envelope: EtlBatchEnvelope<LmrComunitario>): void {
    this.registarAuditoria(envelope);
    for (const lmr of envelope.dados) {
      this.lmrs.set(buildLmrKey(lmr), lmr);
    }
  }

  public ingestEcotoxicologiaEnvelope(
    envelope: EtlBatchEnvelope<EcotoxicologiaEfsa>,
  ): void {
    this.registarAuditoria(envelope);
    for (const item of envelope.dados) {
      this.ecotoxicologia.set(item.cas_number.trim(), item);
    }
  }

  public upsertParametrosFisicoQuimicos(
    params: readonly ParametrosFisicoQuimicos[],
  ): number {
    for (const param of params) {
      this.parametros.set(param.cas_number.trim(), param);
    }
    return this.parametros.size;
  }

  public upsertStewardship(colecao: ColecaoStewardship): void {
    for (const pilula of colecao.pilulas) {
      this.pilulas.set(pilula.id_pilula, pilula);
    }
    for (const regra of colecao.regras_mitigacao) {
      const key = `${regra.etapa}|${regra.condicao_disparo.trim().toLowerCase()}`;
      this.regrasMitigacao.set(key, regra);
    }
  }

  public getAllProdutos(): DimensaoIdentidadeProduto[] {
    return Array.from(this.produtos.values());
  }

  public getAllLmrs(): LmrComunitario[] {
    return Array.from(this.lmrs.values());
  }

  public getAllEcotoxicologia(): EcotoxicologiaEfsa[] {
    return Array.from(this.ecotoxicologia.values());
  }

  public getAllParametros(): ParametrosFisicoQuimicos[] {
    return Array.from(this.parametros.values());
  }

  public upsertLmrs(items: readonly LmrComunitario[]): number {
    for (const lmr of items) {
      this.lmrs.set(buildLmrKey(lmr), lmr);
    }
    return this.lmrs.size;
  }

  public upsertEcotoxicologia(items: readonly EcotoxicologiaEfsa[]): number {
    for (const item of items) {
      this.ecotoxicologia.set(item.cas_number.trim(), item);
    }
    return this.ecotoxicologia.size;
  }

  public getAtribuicoesEntries(): Array<[string, EtlAtribuicaoLegal]> {
    return Array.from(this.atribuicoesAtivas.entries());
  }

  public restaurarAuditoria(
    historico: readonly IngestaoAuditoriaRecord[],
    atribuicoes: ReadonlyArray<readonly [string, EtlAtribuicaoLegal]>,
  ): void {
    this.historicoIngestao.length = 0;
    this.historicoIngestao.push(...historico);
    this.atribuicoesAtivas.clear();
    for (const [sourceId, atribuicao] of atribuicoes) {
      this.atribuicoesAtivas.set(sourceId, atribuicao);
    }
  }

  public getEcotoxicologiaByCas(casNumber: string): EcotoxicologiaEfsa | undefined {
    return this.ecotoxicologia.get(casNumber.trim());
  }

  public getParametrosByCas(
    casNumber: string,
  ): ParametrosFisicoQuimicos | undefined {
    return this.parametros.get(casNumber.trim());
  }

  public getLmrsByCasAndEppo(
    casNumber: string,
    eppoCode: string,
  ): LmrComunitario[] {
    const cas = casNumber.trim();
    const eppo = eppoCode.trim().toUpperCase();
    return Array.from(this.lmrs.values()).filter(
      (item) => item.cas_number === cas && item.eppo_code === eppo,
    );
  }

  public getStewardship(): ColecaoStewardship {
    return {
      pilulas: Array.from(this.pilulas.values()),
      regras_mitigacao: Array.from(this.regrasMitigacao.values()),
    };
  }

  public getHistoricoIngestao(): IngestaoAuditoriaRecord[] {
    return [...this.historicoIngestao];
  }

  public getAtribuicoesLegaisAtivas(): EtlAtribuicaoLegal[] {
    return Array.from(this.atribuicoesAtivas.values());
  }

  private registarAuditoria<T>(envelope: EtlBatchEnvelope<T>): void {
    this.historicoIngestao.push({
      source_id: envelope.source_id,
      status: envelope.status,
      executado_em: envelope.executado_em,
      registos_validos: envelope.registos_validos,
      registos_quarentena: envelope.registos_quarentena,
      atribuicao_legal: envelope.atribuicao_legal,
    });
    this.atribuicoesAtivas.set(envelope.source_id, envelope.atribuicao_legal);
  }
}
