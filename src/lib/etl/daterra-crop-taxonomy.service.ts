import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface ValidatedCropsFile {
  readonly culturas?: Readonly<Record<string, string>>;
}

const DEFAULT_CROPS_PATH = resolve(process.cwd(), 'resources/ppp-sources/daterra-validated-crops.json');

const BUILTIN_CROPS_MAP: Readonly<Record<string, string>> = {
  'malus domestica': 'Macieira',
  'malus pumila': 'Macieira',
  'prunus domestica': 'Ameixeira',
  'prunus dulcis': 'Amendoeira',
  'prunus amygdalus': 'Amendoeira',
  'prunus armeniaca': 'Damasqueiro',
  'ribes rubrum': 'Groselheira-vermelha',
  'vitis vinifera': 'Videira',
  'olea europaea': 'Oliveira',
  'solanum tuberosum': 'Batateira',
  'solanum lycopersicum': 'Tomateiro',
  'lycopersicon esculentum': 'Tomateiro',
  'persea americana': 'Abacateiro',
};

let cachedCropsMap: Record<string, string> | null = null;

function getCropsMap(): Readonly<Record<string, string>> {
  if (cachedCropsMap) return cachedCropsMap;
  const merged: Record<string, string> = { ...BUILTIN_CROPS_MAP };
  if (existsSync(DEFAULT_CROPS_PATH)) {
    try {
      const parsed = JSON.parse(readFileSync(DEFAULT_CROPS_PATH, 'utf8')) as ValidatedCropsFile;
      for (const [k, v] of Object.entries(parsed.culturas ?? {})) {
        merged[k.trim().toLowerCase()] = v.trim();
      }
    } catch { /* usa built-in */ }
  }
  cachedCropsMap = merged;
  return cachedCropsMap;
}

/**
 * Normaliza um nome científico removendo autores botânicos (ex.: "L.", "Mill.") e símbolos híbridos.
 */
export function normalizarNomeCientifico(raw: string): string {
  const cleaned = raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(?:L\.|Mill\.|DC\.|Batsch|Borkh\.|Pers\.|Sw\.|Web\.|Karst\.)\b/gi, ' ')
    .replace(/[×x]\s+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  const parts = cleaned.split(' ').filter(Boolean);
  return parts.length >= 2 ? `${parts[0]} ${parts[1]}` : cleaned;
}

function capitalizarPt(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Resolve o nome comum validado e capitalizado em PT-PT a partir do `nome_cientifico`.
 */
export function resolverNomeCulturaDaterra(
  nomeCientifico: string,
  fallbackPt = '',
): string {
  const norm = normalizarNomeCientifico(nomeCientifico);
  const map = getCropsMap();
  if (norm && map[norm]) return map[norm];
  return capitalizarPt(fallbackPt) || capitalizarPt(nomeCientifico);
}
