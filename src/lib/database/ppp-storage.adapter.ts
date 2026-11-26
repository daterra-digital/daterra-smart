import type { EtlAtribuicaoLegal } from '../etl/etl-orchestrator.service.ts';
import type {
  EcotoxicologiaEfsa,
  LmrComunitario,
  ParametrosFisicoQuimicos,
} from '../models/enriquecimento-cientifico.schema.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';
import type { ColecaoStewardship } from '../models/stewardship-learning.schema.ts';
import {
  PppDatabaseRepository,
  type IngestaoAuditoriaRecord,
} from './ppp-database.repository.ts';

export const DEFAULT_PPP_STORAGE_KEY = 'daterra:ppp-database:snapshot:v1';

export interface IPppKeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface SerializedLmrComunitario {
  readonly cas_number: string;
  readonly eppo_code: string;
  readonly lmr_mg_kg: number;
  readonly data_entrada_vigor: string;
}

export interface PppDatabaseSnapshot {
  readonly schema_version: 1;
  readonly exportado_em: string;
  readonly produtos: DimensaoIdentidadeProduto[];
  readonly lmrs: SerializedLmrComunitario[];
  readonly ecotoxicologia: EcotoxicologiaEfsa[];
  readonly parametros: ParametrosFisicoQuimicos[];
  readonly stewardship: ColecaoStewardship;
  readonly historico_ingestao: IngestaoAuditoriaRecord[];
  readonly atribuicoes_ativas: Array<[string, EtlAtribuicaoLegal]>;
}

/**
 * Exporta o estado completo do repositório PPP para um snapshot JSON serializável.
 */
export function exportarSnapshotPpp(
  repo: PppDatabaseRepository,
): PppDatabaseSnapshot {
  return {
    schema_version: 1,
    exportado_em: new Date().toISOString(),
    produtos: repo.getAllProdutos(),
    lmrs: repo.getAllLmrs().map((item) => ({
      cas_number: item.cas_number,
      eppo_code: item.eppo_code,
      lmr_mg_kg: item.lmr_mg_kg,
      data_entrada_vigor: item.data_entrada_vigor.toISOString(),
    })),
    ecotoxicologia: repo.getAllEcotoxicologia(),
    parametros: repo.getAllParametros(),
    stewardship: repo.getStewardship(),
    historico_ingestao: repo.getHistoricoIngestao(),
    atribuicoes_ativas: repo.getAtribuicoesEntries(),
  };
}

/**
 * Hidrata uma nova instância de `PppDatabaseRepository` a partir de um snapshot validado,
 * reconvertendo `data_entrada_vigor` dos LMRs para `Date` e restaurando a auditoria.
 */
export function hidratarRepositorioPpp(
  snapshot: PppDatabaseSnapshot,
): PppDatabaseRepository {
  if (snapshot.schema_version !== 1) {
    throw new Error(
      `Versão de snapshot PPP não suportada: ${String(snapshot.schema_version)}.`,
    );
  }

  const repo = new PppDatabaseRepository();
  repo.upsertProdutos(snapshot.produtos);

  const lmrsHidratados: LmrComunitario[] = snapshot.lmrs.map((item) => {
    const parsedDate = new Date(item.data_entrada_vigor);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new Error(
        `Data de entrada em vigor inválida no snapshot LMR (${item.cas_number}|${item.eppo_code}).`,
      );
    }
    return {
      cas_number: item.cas_number,
      eppo_code: item.eppo_code,
      lmr_mg_kg: item.lmr_mg_kg,
      data_entrada_vigor: parsedDate,
    };
  });

  repo.upsertLmrs(lmrsHidratados);
  repo.upsertEcotoxicologia(snapshot.ecotoxicologia);
  repo.upsertParametrosFisicoQuimicos(snapshot.parametros);
  repo.upsertStewardship(snapshot.stewardship);
  repo.restaurarAuditoria(
    snapshot.historico_ingestao,
    snapshot.atribuicoes_ativas,
  );

  return repo;
}

/**
 * Serializa e persiste o repositório num store chave-valor assíncrono (ex.: IndexedDB / Dexie).
 */
export async function salvarRepositorioNoStore(
  repo: PppDatabaseRepository,
  store: IPppKeyValueStore,
  storageKey = DEFAULT_PPP_STORAGE_KEY,
): Promise<void> {
  const snapshot = exportarSnapshotPpp(repo);
  await store.setItem(storageKey, JSON.stringify(snapshot));
}

/**
 * Carrega e hidrata o repositório a partir de um store chave-valor assíncrono.
 */
export async function carregarRepositorioDoStore(
  store: IPppKeyValueStore,
  storageKey = DEFAULT_PPP_STORAGE_KEY,
): Promise<PppDatabaseRepository | null> {
  const raw = await store.getItem(storageKey);
  if (!raw) {
    return null;
  }
  const snapshot = JSON.parse(raw) as PppDatabaseSnapshot;
  return hidratarRepositorioPpp(snapshot);
}
