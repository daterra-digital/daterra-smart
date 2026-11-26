import type { EtlBatchEnvelope } from '../etl/etl-orchestrator.service.ts';
import type {
  EcotoxicologiaEfsa,
  LmrComunitario,
  ParametrosFisicoQuimicos,
} from '../models/enriquecimento-cientifico.schema.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';
import type { ColecaoStewardship } from '../models/stewardship-learning.schema.ts';
import { PppDatabaseRepository } from './ppp-database.repository.ts';
import {
  carregarCatalogoPppOffline,
  guardarCatalogoPppOffline,
} from './ppp-dexie.store.ts';
import type { IPppKeyValueStore } from './ppp-storage.adapter.ts';

export interface PppSyncPayload {
  readonly produtos?: readonly DimensaoIdentidadeProduto[];
  readonly lmrEnvelopes?: readonly EtlBatchEnvelope<LmrComunitario>[];
  readonly ecotoxicologiaEnvelopes?: readonly EtlBatchEnvelope<EcotoxicologiaEfsa>[];
  readonly parametros?: readonly ParametrosFisicoQuimicos[];
  readonly stewardship?: ColecaoStewardship;
}

export interface PppSyncSummary {
  readonly total_produtos: number;
  readonly total_lmrs: number;
  readonly total_ecotoxicologia: number;
  readonly total_atribuicoes_legais: number;
  readonly sincronizado_em: string;
}

export interface InicializarCatalogoOptions {
  readonly store?: IPppKeyValueStore;
  readonly seedInicial?: PppSyncPayload;
}

let syncMutexQueue: Promise<void> = Promise.resolve();

async function withSyncLock<T>(operation: () => Promise<T>): Promise<T> {
  const previous = syncMutexQueue;
  let releaseLock!: () => void;
  syncMutexQueue = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });

  await previous;
  try {
    return await operation();
  } finally {
    releaseLock();
  }
}

function applyPayloadToRepo(
  repo: PppDatabaseRepository,
  payload?: PppSyncPayload,
): void {
  if (!payload) {
    return;
  }
  if (payload.produtos?.length) {
    repo.upsertProdutos(payload.produtos);
  }
  if (payload.lmrEnvelopes?.length) {
    for (const envelope of payload.lmrEnvelopes) {
      repo.ingestLmrEnvelope(envelope);
    }
  }
  if (payload.ecotoxicologiaEnvelopes?.length) {
    for (const envelope of payload.ecotoxicologiaEnvelopes) {
      repo.ingestEcotoxicologiaEnvelope(envelope);
    }
  }
  if (payload.parametros?.length) {
    repo.upsertParametrosFisicoQuimicos(payload.parametros);
  }
  if (payload.stewardship) {
    repo.upsertStewardship(payload.stewardship);
  }
}

function buildSyncSummary(repo: PppDatabaseRepository): PppSyncSummary {
  return {
    total_produtos: repo.getAllProdutos().length,
    total_lmrs: repo.getAllLmrs().length,
    total_ecotoxicologia: repo.getAllEcotoxicologia().length,
    total_atribuicoes_legais: repo.getAtribuicoesLegaisAtivas().length,
    sincronizado_em: new Date().toISOString(),
  };
}

/**
 * Inicializa o catálogo PPP em modo offline-first:
 * devolve o repositório persistido se já existir, ou aplica o `seedInicial` no primeiro arranque.
 */
export async function inicializarCatalogoPppOffline(
  options: InicializarCatalogoOptions = {},
): Promise<PppDatabaseRepository> {
  return withSyncLock(async () => {
    const existing = await carregarCatalogoPppOffline(options.store);
    if (existing) {
      return existing;
    }

    const repo = new PppDatabaseRepository();
    applyPayloadToRepo(repo, options.seedInicial);
    await guardarCatalogoPppOffline(repo, options.store);
    return repo;
  });
}

/**
 * Aplica atualizações incrementais idempotentes ao catálogo PPP local e persiste no store.
 */
export async function sincronizarDadosPppOffline(
  payload: PppSyncPayload,
  store?: IPppKeyValueStore,
): Promise<{
  readonly repo: PppDatabaseRepository;
  readonly resumo: PppSyncSummary;
}> {
  return withSyncLock(async () => {
    const repo =
      (await carregarCatalogoPppOffline(store)) ?? new PppDatabaseRepository();

    applyPayloadToRepo(repo, payload);
    await guardarCatalogoPppOffline(repo, store);

    return {
      repo,
      resumo: buildSyncSummary(repo),
    };
  });
}
