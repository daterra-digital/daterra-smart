export type FonteSyncEstado = 'LIVE' | 'LAST_KNOWN_GOOD' | 'FALLBACK';

export interface FonteAuditoriaEstado {
  readonly fonte: string;
  readonly estado: FonteSyncEstado;
  readonly registos: number;
}

/**
 * Resolve uma fonte com preservação automática Last-Known-Good quando a extração remota
 * devolve lista vazia ou falha temporariamente.
 */
export function resolverLastKnownGoodPorFonte<T>(params: {
  readonly nomeFonte: string;
  readonly novosRegistos: readonly T[];
  readonly registosAnteriores: readonly T[];
  readonly fallbackSeed: readonly T[];
  readonly extracaoLiveOk: boolean;
}): { readonly registos: T[]; readonly auditoria: FonteAuditoriaEstado } {
  if (params.extracaoLiveOk && params.novosRegistos.length > 0) {
    return {
      registos: [...params.novosRegistos],
      auditoria: { fonte: params.nomeFonte, estado: 'LIVE', registos: params.novosRegistos.length },
    };
  }

  if (params.registosAnteriores.length > 0) {
    return {
      registos: [...params.registosAnteriores],
      auditoria: { fonte: params.nomeFonte, estado: 'LAST_KNOWN_GOOD', registos: params.registosAnteriores.length },
    };
  }

  return {
    registos: [...params.fallbackSeed],
    auditoria: { fonte: params.nomeFonte, estado: 'FALLBACK', registos: params.fallbackSeed.length },
  };
}
