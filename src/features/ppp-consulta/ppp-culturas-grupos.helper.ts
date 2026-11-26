export const CULTURAS_GRUPO_PAGE_SIZE = 8;

export const GRUPOS_CULTURAS_ORDEM = [
  'Vinha',
  'Olival',
  'Fruteiras',
  'Hortícolas',
  'Cereais e Arvenses',
  'Ornamentais e Relvados',
  'Outras Culturas',
] as const;

export type GrupoCulturaAgronomico = (typeof GRUPOS_CULTURAS_ORDEM)[number];

export interface GrupoCulturasHomologadas {
  readonly grupo: GrupoCulturaAgronomico;
  readonly culturas: readonly string[];
}

export interface PaginacaoCulturasResult {
  readonly items: readonly string[];
  readonly total: number;
  readonly page: number;
  readonly totalPages: number;
  readonly start: number;
  readonly end: number;
}

export function normalizarTextoCultura(raw: string): string {
  return raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

const GRUPO_RULES: ReadonlyArray<readonly [GrupoCulturaAgronomico, RegExp]> = [
  ['Vinha', /\b(videira|vinha|vitis\s+vinifera|vitis\s+sp)\b/],
  ['Olival', /\b(oliveira|olival|olea\s+europaea)\b/],
  [
    'Fruteiras',
    /(macieira|maceira|pereira|marmeleiro|nespereira|ameixeira|amendoeira|cerejeira|damasqueiro|pessegueiro|guinjeira|laran[jg]eira|limoeiro|lim[aã]o|mandarim|cimboa|citrus|figueira|romeira|caquizeiro|kiwi|abacateiro|bananeira|mamaeiro|maracuj|manga|abacaxi|castanheiro|nogueira|aveleira|alfostigo|morangueiro|framboesa|groselheira|arando|silvas|amoreira|caj[uú]|uva-do-norte|prunus|malus|pyrus|rubus|ribes|vaccinium|fragaria|actinidia|ficus\s+carica|punica|diospyros|persea|juglans|castanea|corylus|pistacia)/,
  ],
  [
    'Hortícolas',
    /(tomate|batat|alface|couve|cebola|alho|pimento|piment[aã]o|pepino|beringela|ab[oó]b|mel[aã]o|melancia|cenoura|espinafre|ervilha|fava|feij[aã]o|alcachofra|aipo|espargo|nabo|rabanet|acelga|agri[aã]o|ruibarbo|cardo|chic[oó]ria|end[ií]via|almeir[aã]o|beldroega|chirivia|topinambo|cogumelo|eruca|oruga|mizuna|tatsoi|komatsuna|mostarda|lentilha|cabaceiro|caba[cç]a|salsa|coentro|ceandro|manjeric[aã]o|alfavaca|hortel[aã]|or[eé]g[aã]o|tomilho|rosmaninho|salva|estrag[aã]o|loureiro|endro|funcho|camomila|erva-cidreira|borragem|cerefolho|mastruco|viveiros\s+de\s+hort|solanum|lactuca|brassica\s+(?:oleracea|rapa|juncea|narinosa|perviridis)|allium|capsicum|cucumis|cucurbita|daucus|phaseolus|pisum|vicia\s+faba|spinacia|apium|cichorium)/,
  ],
  [
    'Cereais e Arvenses',
    /(trigo|cevada|centeio|aveia|arroz|milho|triticale|sorgo|beterraba|girassol|colza|soja|gravan[cç]o|tremo[cç]eiro|luzerna|ervilhaca|trevo|prados|pastagens|pousios|algodoeiro|cana-de-a[cç][uú]car|tabaco|l[uú]pulo|can[aá]bis|maconha|a[cç]afr[aã]o|triticum|hordeum|avena|secale|oryza|zea\s+mays|helianthus|brassica\s+napus|glycine\s+max|medicago|trifolium|non-crop\s+land|grassland)/,
  ],
  [
    'Ornamentais e Relvados',
    /(relvado|grama-bermuda|ornamenta|roseira|craveiro|cravo|cris[aâ]ntemo|d[aá]lia|beg[oó]nia|pet[uú]nia|ger[aâ]nio|sardinheira|pelarg[oó]nio|t[uú]lipa|l[ií]rio|hibisco|violeta|z[ií]nia|ant[uú]rio|impatiens|lob[eé]lia|verbena|tagete|alfazema|buxo|ajania|aptenia|pampilho|diascia|diplad[eé]nia|papagaio|cam[aá]ra|margarida|sanvitalia|scaevola|sutera|aquilegia|bocas-de-lobo|belas-noites|cosmos|estatice|fidalguinhos|floges|goiveiro|alcea|mimulus|pentas|amaranto|rosas-da-p[aá]scoa|floresta|pinheiro|sobreiro|azinheira|eucalipto|cedro|rosa\s+sp|chrysanthemum|dianthus|pelargonium|lawn\s+plants|forest)/,
  ],
];

export function classificarGrupoCultura(culturaLabel: string): GrupoCulturaAgronomico {
  const norm = normalizarTextoCultura(culturaLabel);
  if (!norm) return 'Outras Culturas';
  for (const [grupo, rx] of GRUPO_RULES) {
    if (rx.test(norm)) return grupo;
  }
  return 'Outras Culturas';
}

export function agruparCulturasHomologadas(culturas: readonly string[]): GrupoCulturasHomologadas[] {
  const buckets = new Map<GrupoCulturaAgronomico, Set<string>>();
  for (const c of culturas) {
    const clean = c.trim();
    if (!clean) continue;
    const grupo = classificarGrupoCultura(clean);
    const set = buckets.get(grupo);
    if (set) set.add(clean);
    else buckets.set(grupo, new Set([clean]));
  }
  return GRUPOS_CULTURAS_ORDEM.reduce<GrupoCulturasHomologadas[]>((acc, grupo) => {
    const set = buckets.get(grupo);
    if (set && set.size > 0) {
      acc.push({ grupo, culturas: Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-PT')) });
    }
    return acc;
  }, []);
}

export function filtrarCulturasDoGrupo(culturas: readonly string[], query: string): string[] {
  const tokens = normalizarTextoCultura(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return [...culturas];
  return culturas.filter((c) => {
    const norm = normalizarTextoCultura(c);
    return tokens.every((t) => norm.includes(t));
  });
}

export function paginarCulturasGrupo(
  culturas: readonly string[],
  page: number,
  pageSize = CULTURAS_GRUPO_PAGE_SIZE,
): PaginacaoCulturasResult {
  const total = culturas.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const items = culturas.slice(startIdx, startIdx + pageSize);
  return {
    items,
    total,
    page: safePage,
    totalPages,
    start: total === 0 ? 0 : startIdx + 1,
    end: startIdx + items.length,
  };
}
