import { db } from '../../db/db.ts';
import { PppCatalogDexieDatabase } from '../../lib/database/ppp-dexie.store.ts';
import { getOutboxSessionUser } from '../../services/outbox/outboxService.ts';
import { LEGACY_UNASSIGNED_MARKER } from '../../types/calculator.ts';
import type { PppCalcToolId } from './ppp-calculos.helper.ts';

export interface CalculoPppGuardado {
  readonly id: string;
  readonly createdAt: string;
  readonly apvAcm: string;
  readonly produtoNome: string;
  readonly eppoCultura?: string;
  readonly eppoInimigo?: string;
  readonly tool: PppCalcToolId;
  readonly tituloTool: string;
  readonly resumoPrincipal: string;
  readonly areaHa?: number | null;
  readonly depositoL?: number | null;
  readonly volumeCaldaLHa?: number | null;
  readonly doseAjustadaHa?: number | null;
  readonly totalProdutoParcela?: number | null;
  readonly produtoPorDeposito?: number | null;
  readonly phAgua?: number | null;
  readonly acidoTotalDeposito?: number | null;
  readonly acidoUnidade?: 'g' | 'mL';
  readonly acidoLabel?: string;
  readonly densidadeLabel?: string;
  readonly origem: 'exploracao' | 'parcela';
}

const KV_CALCULOS_KEY = 'ppp_calculos_guardados_v1';
const LS_CALCULOS_KEY = 'daterra_ppp_calculos_guardados_v1';

async function lerListaCrua(): Promise<CalculoPppGuardado[]> {
  try {
    const rec = await new PppCatalogDexieDatabase().kv_store.get(KV_CALCULOS_KEY);
    if (rec?.value) return JSON.parse(rec.value) as CalculoPppGuardado[];
  } catch {
    // Fallback localStorage
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(LS_CALCULOS_KEY);
      if (raw) return JSON.parse(raw) as CalculoPppGuardado[];
    } catch {
      return [];
    }
  }
  return [];
}

async function gravarListaCrua(items: readonly CalculoPppGuardado[]): Promise<void> {
  const serialized = JSON.stringify(items.slice(0, 60));
  const now = new Date().toISOString();
  try {
    await new PppCatalogDexieDatabase().kv_store.put({ key: KV_CALCULOS_KEY, value: serialized, updatedAt: now });
  } catch {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LS_CALCULOS_KEY, serialized);
  }
}

export async function listarCalculosGuardadosProduto(apvAcm?: string): Promise<CalculoPppGuardado[]> {
  const todos = await lerListaCrua();
  if (!apvAcm) return todos;
  return todos.filter((c) => c.apvAcm === apvAcm);
}

export async function guardarCalculoPpp(
  calculo: Omit<CalculoPppGuardado, 'id' | 'createdAt'>,
  enviarOutbox: boolean,
): Promise<CalculoPppGuardado> {
  const createdAt = new Date().toISOString();
  const entry: CalculoPppGuardado = {
    ...calculo,
    id: `calc:${calculo.apvAcm}:${calculo.tool}:${Date.now()}`,
    createdAt,
  };
  const prev = await lerListaCrua();
  await gravarListaCrua([entry, ...prev]);

  if (enviarOutbox) {
    try {
      await db.mutation_outbox.add({
        entityId: entry.id,
        entityType: 'ppp_calculo_exploracao',
        operation: 'CREATE',
        payload: entry,
        synced: 0,
        updatedAt: createdAt,
        attempts: 0,
        userId: getOutboxSessionUser() ?? LEGACY_UNASSIGNED_MARKER,
      });
    } catch {
      // Offline / kv_store já garantido
    }
  }
  return entry;
}

export async function eliminarCalculoGuardado(id: string): Promise<CalculoPppGuardado[]> {
  const prev = await lerListaCrua();
  const next = prev.filter((c) => c.id !== id);
  await gravarListaCrua(next);
  return next;
}
