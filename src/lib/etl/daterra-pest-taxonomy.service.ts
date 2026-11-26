import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  classificarAlvoBiologico as classificarBrowser,
  type CategoriaAlvoBiologico,
} from '../../features/ppp-consulta/ppp-alvo-biologico.helper.ts';

type PestEntry = string | { readonly nome_pt: string; readonly categoria_alvo?: CategoriaAlvoBiologico };
interface ValidatedPestsFile { readonly inimigos?: Readonly<Record<string, PestEntry>>; }

const DEFAULT_PESTS_PATH = resolve(process.cwd(), 'resources/ppp-sources/daterra-validated-pests.json');

const SYNONYM_SCI_MAP: Readonly<Record<string, string>> = {
  'guignardia bidwellii': 'phyllosticta ampelicida',
  'uncinula necator': 'erysiphe necator',
  'erigeron bonariensis': 'conyza bonariensis',
  'venturia oleaginea': 'spilocaea oleagina',
  'stigmina carpophila': 'wilsonomyces carpophilus',
  'phaeoacremonium aleophilum': 'phaeomoniella chlamydospora',
  'phaeoacremonium minimum': 'phaeomoniella chlamydospora',
};

const BUILTIN_PESTS_MAP: Readonly<Record<string, string>> = {
  'phyllosticta ampelicida': 'Podridão-negra', 'empoasca vitis': 'Cicadela-da-vinha',
  'scaphoideus titanus': 'Cigarrinha-da-flavescência-dourada', 'colomerus vitis': 'Erinose-da-videira',
  'epitrimerus vitis': 'Eriofídeo-da-videira', 'fomitiporia mediterranea': 'Esca',
  'phaeomoniella chlamydospora': 'Esca', 'venturia inaequalis': 'Pedrado',
  'venturia pyrina': 'Pedrado-da-pereira', 'plasmopara viticola': 'Míldio',
  'erysiphe necator': 'Oídio', 'botrytis cinerea': 'Podridão-cinzenta',
  'lobesia botrana': 'Traça-da-uva', 'cydia pomonella': 'Bichado-da-fruta',
  'bactrocera oleae': 'Mosca-da-azeitona', 'prays oleae': 'Traça-da-oliveira',
  'tetranychus urticae': 'Aranhiço-vermelho', 'panonychus ulmi': 'Ácaro-vermelho-dos-fruteiros',
  'aculus schlechtendali': 'Ácaro-eriofídeo-das-pomóideas', 'cacopsylla pyri': 'Psila-da-pereira',
  'myzus persicae': 'Piolho-verde-do-pessegueiro', 'aphis gossypii': 'Piolho-do-algodoeiro',
  'phytophthora infestans': 'Míldio-da-batateira', 'alternaria solani': 'Alternariose',
  'monilinia laxa': 'Moniliose', 'taphrina deformans': 'Lepra-do-pessegueiro',
  'stemphylium vesicarium': 'Estenfiliose', 'erwinia amylovora': 'Fogo-bacteriano',
  'pseudomonas savastanoi': 'Tuberculose-da-oliveira', 'spilocaea oleagina': 'Olho-de-pavão',
  'conyza bonariensis': 'Avoadinha', 'chenopodium album': 'Catassol',
  'amaranthus retroflexus': 'Bredos', 'echinochloa crus-galli': 'Milhã-pé-de-galo',
  'solanum nigrum': 'Erva-moira', 'portulaca oleracea': 'Beldroega',
};

let cachedNames: Record<string, string> | null = null;
let cachedCats: Record<string, CategoriaAlvoBiologico> | null = null;

function loadPestsData(): void {
  if (cachedNames && cachedCats) return;
  const names: Record<string, string> = { ...BUILTIN_PESTS_MAP };
  const cats: Record<string, CategoriaAlvoBiologico> = {};
  if (existsSync(DEFAULT_PESTS_PATH)) {
    try {
      const parsed = JSON.parse(readFileSync(DEFAULT_PESTS_PATH, 'utf8')) as ValidatedPestsFile;
      for (const [k, v] of Object.entries(parsed.inimigos ?? {})) {
        const key = k.trim().toLowerCase();
        if (typeof v === 'string') names[key] = v.trim();
        else {
          if (v.nome_pt) names[key] = v.nome_pt.trim();
          if (v.categoria_alvo) cats[key] = v.categoria_alvo;
        }
      }
    } catch { /* fallback built-in */ }
  }
  cachedNames = names;
  cachedCats = cats;
}

/** Normaliza nome científico de inimigo/efeito removendo autores, sinónimos e anotações. */
export function normalizarNomeCientificoInimigo(raw: string): string {
  const cleaned = raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(?:L\.|Mill\.|DC\.|Batsch|Borkh\.|Pers\.|Sw\.|Web\.|Karst\.|Fr\.|Fries|Sacc\.|Cav\.|Berl\.|Speg\.|Desm\.|Fabr\.|Schiff\.|Hbn\.|De Geer)\b/gi, ' ')
    .replace(/["'“”]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const parts = cleaned.split(' ').filter(Boolean);
  const binomial = parts.length >= 2 && !parts[1].startsWith('sp') ? `${parts[0]} ${parts[1]}` : (parts[0] ?? cleaned);
  return SYNONYM_SCI_MAP[binomial] ?? binomial;
}

function limparECapitalizarInimigoPt(raw: string): string {
  const cleaned = raw.replace(/\(\s*=[^)]*\)/g, '').replace(/\(\s*["'][^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : '';
}

/** Resolve o nome comum PT-PT validado da DATERRA Smart a partir do `nome_cientifico`. */
export function resolverNomeInimigoDaterra(nomeCientifico: string, fallbackPt = ''): string {
  loadPestsData();
  const norm = normalizarNomeCientificoInimigo(nomeCientifico);
  if (norm && cachedNames?.[norm]) return cachedNames[norm];
  return limparECapitalizarInimigoPt(fallbackPt) || limparECapitalizarInimigoPt(nomeCientifico);
}

/** Classifica o alvo biológico usando a base canónica por `nome_cientifico` e léxico PT/latim. */
export function classificarAlvoBiologico(nomeCientifico: string, nomeComum = ''): CategoriaAlvoBiologico | null {
  loadPestsData();
  const norm = normalizarNomeCientificoInimigo(nomeCientifico);
  if (norm && cachedCats?.[norm]) return cachedCats[norm];
  return classificarBrowser(nomeCientifico, nomeComum);
}

export type { CategoriaAlvoBiologico };
