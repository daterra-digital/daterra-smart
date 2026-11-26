import Dexie, { type Table } from 'dexie';
import type { PppDatabaseRepository } from './ppp-database.repository.ts';
import {
  carregarRepositorioDoStore,
  salvarRepositorioNoStore,
  type IPppKeyValueStore,
} from './ppp-storage.adapter.ts';

export const DEFAULT_PPP_DEXIE_DB_NAME = 'daterra-ppp-db';

export interface PppKvEntry {
  readonly key: string;
  readonly value: string;
  readonly updatedAt: string;
}

export interface PppDexieStoreOptions {
  readonly dbName?: string;
  readonly indexedDB?: IDBFactory;
  readonly IDBKeyRange?: typeof IDBKeyRange;
}

/**
 * Base de dados Dexie dedicada exclusivamente ao catálogo global canónico PPP.
 * Isolada de `DaterraDatabase` (v13) para evitar colisões de migração e apagamento em logout.
 */
export class PppCatalogDexieDatabase extends Dexie {
  public kv_store!: Table<PppKvEntry, string>;

  constructor(options: PppDexieStoreOptions = {}) {
    const dbName = options.dbName ?? DEFAULT_PPP_DEXIE_DB_NAME;
    const dexieOptions =
      options.indexedDB || options.IDBKeyRange
        ? {
            indexedDB: options.indexedDB,
            IDBKeyRange: options.IDBKeyRange,
          }
        : undefined;

    super(dbName, dexieOptions);
    this.version(1).stores({
      kv_store: '&key',
    });
  }
}

/**
 * Adaptador transacional `IPppKeyValueStore` suportado por IndexedDB via Dexie.js 4.
 */
export class DexiePppKeyValueStore implements IPppKeyValueStore {
  private readonly db: PppCatalogDexieDatabase;

  constructor(options: PppDexieStoreOptions = {}) {
    this.db = new PppCatalogDexieDatabase(options);
  }

  public async getItem(key: string): Promise<string | null> {
    const entry = await this.db.kv_store.get(key);
    return entry ? entry.value : null;
  }

  public async setItem(key: string, value: string): Promise<void> {
    await this.db.transaction('rw', this.db.kv_store, async () => {
      await this.db.kv_store.put({
        key,
        value,
        updatedAt: new Date().toISOString(),
      });
    });
  }

  public async close(): Promise<void> {
    this.db.close();
  }
}

let defaultStoreInstance: DexiePppKeyValueStore | null = null;

function getDefaultStore(): DexiePppKeyValueStore {
  if (!defaultStoreInstance) {
    defaultStoreInstance = new DexiePppKeyValueStore();
  }
  return defaultStoreInstance;
}

/**
 * Persiste o catálogo PPP completo em IndexedDB (offline-first).
 */
export async function guardarCatalogoPppOffline(
  repo: PppDatabaseRepository,
  store: IPppKeyValueStore = getDefaultStore(),
): Promise<void> {
  await salvarRepositorioNoStore(repo, store);
}

/**
 * Carrega e hidrata o catálogo PPP a partir do IndexedDB (devolve `null` se vazio).
 */
export async function carregarCatalogoPppOffline(
  store: IPppKeyValueStore = getDefaultStore(),
): Promise<PppDatabaseRepository | null> {
  return carregarRepositorioDoStore(store);
}
