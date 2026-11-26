// src/features/application-efficiency/batch-filename-parser.helper.ts
// Parser de importação em lote de coletores: AAAA-MM-DD_01..12, _D1E e _D1D (.png/.jpg/.webp) (<= 95 LOC)

export interface ParsedBatchCollectorFilename {
  originalName: string;
  /** Data civil extraída (YYYY-MM-DD) quando presente no nome do ficheiro. */
  dateIso: string | null;
  /** Código normalizado da posição ('01'..'12', 'D1E', 'D1D'), ou null se não identificado. */
  positionCode: string | null;
  /** Índice numérico 1..14 da posição no esquema 2D (13=D1E, 14=D1D). */
  positionIndex: number | null;
}

const DRIFT_FULL_PATTERN = /(\d{4}-\d{2}-\d{2})[_-](D1[ED])(?:\.[a-z0-9]+)?$/i;
const DRIFT_SUFFIX_PATTERN = /(?:^|[_-])(D1[ED])(?:\.[a-z0-9]+)?$/i;
const FULL_PATTERN = /(\d{4}-\d{2}-\d{2})[_-](\d{1,2})(?:\.[a-z0-9]+)?$/i;
const SUFFIX_PATTERN = /(?:^|[_-])(\d{1,2})(?:\.[a-z0-9]+)?$/i;

function resolveDriftSlot(rawCode: string): { positionCode: 'D1E' | 'D1D'; positionIndex: 13 | 14 } {
  const upper = rawCode.toUpperCase() === 'D1D' ? 'D1D' : 'D1E';
  return { positionCode: upper, positionIndex: upper === 'D1E' ? 13 : 14 };
}

/**
 * Extrai data (`AAAA-MM-DD`) e posição (`01`..`12`, `D1E`, `D1D`) de nomes como:
 * `2026-11-26_01.png`, `2026-11-26_12.jpg`, `2026-11-26_D1E.png`, `ensaio_D1D.webp`.
 */
export function parseBatchCollectorFilename(
  fileName: string,
  maxPositions = 14
): ParsedBatchCollectorFilename {
  const clean = fileName.trim();

  const driftFull = clean.match(DRIFT_FULL_PATTERN);
  if (driftFull) {
    const drift = resolveDriftSlot(driftFull[2]);
    return { originalName: clean, dateIso: driftFull[1], ...drift };
  }
  const driftSuffix = clean.match(DRIFT_SUFFIX_PATTERN);
  if (driftSuffix) {
    const drift = resolveDriftSlot(driftSuffix[1]);
    return { originalName: clean, dateIso: null, ...drift };
  }

  const maxNumeric = Math.min(12, maxPositions);
  const full = clean.match(FULL_PATTERN);
  if (full) {
    const idx = Number(full[2]);
    const valid = Number.isInteger(idx) && idx >= 1 && idx <= maxNumeric;
    return { originalName: clean, dateIso: full[1], positionIndex: valid ? idx : null, positionCode: valid ? String(idx).padStart(2, '0') : null };
  }

  const suffix = clean.match(SUFFIX_PATTERN);
  if (suffix) {
    const idx = Number(suffix[1]);
    const valid = Number.isInteger(idx) && idx >= 1 && idx <= maxNumeric;
    return { originalName: clean, dateIso: null, positionIndex: valid ? idx : null, positionCode: valid ? String(idx).padStart(2, '0') : null };
  }

  return { originalName: clean, dateIso: null, positionCode: null, positionIndex: null };
}

export function mapBatchFilesToPositions<T extends { name: string }>(
  files: readonly T[],
  maxPositions = 14
): Array<{ file: T; parsed: ParsedBatchCollectorFilename; assignedIndex: number }> {
  const used = new Set<number>();
  const resolved = files.map((file) => ({ file, parsed: parseBatchCollectorFilename(file.name, maxPositions) }));

  for (const r of resolved) {
    if (r.parsed.positionIndex !== null && !used.has(r.parsed.positionIndex)) {
      used.add(r.parsed.positionIndex);
    }
  }

  let nextFallback = 1;
  return resolved.map((r) => {
    if (r.parsed.positionIndex !== null) return { ...r, assignedIndex: r.parsed.positionIndex };
    while (used.has(nextFallback) && nextFallback < maxPositions) nextFallback += 1;
    const assignedIndex = Math.min(maxPositions, nextFallback);
    used.add(assignedIndex);
    nextFallback += 1;
    return { ...r, assignedIndex };
  });
}
