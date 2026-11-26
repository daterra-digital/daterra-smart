import type { PppCatalogoModo } from './ppp-catalog-loader.helper.ts';
import { classificarGrupoCultura, GRUPOS_CULTURAS_ORDEM, type GrupoCulturaAgronomico } from './ppp-culturas-grupos.helper.ts';
import { correspondeFiltroBioprotecao } from './ppp-estado-visual.helper.ts';
import type { CulturaPreditivaSugestao, InimigoPreditivoSugestao } from './ppp-funnel-search.helper.ts';
import type { InimigoCategoriaSemantica } from './ppp-inimigo-taxonomia.helper.ts';
import { normalizeSearchText, type ProdutoListaItem } from './ppp-search.helper.ts';

export const DIRECTORY_PAGE_SIZE = 25;

export function getQuickFilterPillsForCatalog(modo: PppCatalogoModo): readonly string[] {
  if (modo === 'BIOPROTECAO') return ['Todos', 'Bioproteção & Defesas', 'Bioestimulação & Nutrição', 'Substâncias de Base', 'Condicionadores de Calda'];
  if (modo === 'USO_NAO_PROFISSIONAL') return ['Todos', 'Fungicida', 'Inseticida', 'Herbicida', 'Acaricida', 'Repelentes & Outros'];
  return ['Todos', 'Fungicida', 'Inseticida', 'Herbicida', 'Acaricida', 'Modo de Produção Biológico'];
}

export function filtrarListaPorPilulaRapida(items: readonly ProdutoListaItem[], pill: string, modo: PppCatalogoModo): ProdutoListaItem[] {
  if (!pill || pill === 'Todos') return [...items];
  if (modo === 'BIOPROTECAO') return items.filter((i) => correspondeFiltroBioprotecao(i.produto, pill));
  if (modo === 'USO_NAO_PROFISSIONAL') {
    if (pill === 'Repelentes & Outros') return items.filter((i) => /repelente|moluscicida|fitorregulador|outros|adjuvante/i.test(i.tipoProduto));
    return items.filter((i) => i.tipoProduto.toLowerCase().includes(pill.toLowerCase()));
  }
  if (pill === 'Modo de Produção Biológico') return items.filter((i) => (i.produto.distintivos_complementares ?? []).includes(pill));
  return items.filter((i) => i.tipoProduto.toLowerCase().includes(pill.toLowerCase()));
}

export type CulturaItemComGrupo = CulturaPreditivaSugestao & { readonly grupo: GrupoCulturaAgronomico; readonly normText: string };

export function prepararCulturasComGrupo(culturas: ReadonlyArray<CulturaPreditivaSugestao & { readonly normText: string }>): CulturaItemComGrupo[] {
  return culturas.map((c) => ({ ...c, grupo: classificarGrupoCultura(c.label) }));
}

export function paginarItens<T>(items: readonly T[], page: number, pageSize = DIRECTORY_PAGE_SIZE) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  return { items: items.slice(startIdx, startIdx + pageSize), total, page: safePage, totalPages };
}

export function filtrarCulturasDiretorio(culturas: readonly CulturaItemComGrupo[], pill: string, query: string) {
  const tokens = normalizeSearchText(query).split(' ').filter(Boolean);
  return culturas.filter((c) => (pill === 'Todos' || c.grupo === pill) && tokens.every((t) => c.normText.includes(t)));
}

export const CULTURA_PILLS: readonly string[] = ['Todos', ...GRUPOS_CULTURAS_ORDEM];
export const INIMIGO_PILLS: readonly string[] = ['Todos', 'Doenças', 'Pragas', 'Infestantes'];

const PILL_TO_SEM: Readonly<Record<string, InimigoCategoriaSemantica>> = {
  Doenças: 'Doença',
  Pragas: 'Praga',
  Infestantes: 'Infestante',
};

export function filtrarInimigosDiretorio(
  inimigos: ReadonlyArray<InimigoPreditivoSugestao & { readonly normText: string }>,
  pill: string,
  query: string,
) {
  const tokens = normalizeSearchText(query).split(' ').filter(Boolean);
  const targetCat = PILL_TO_SEM[pill];
  return inimigos.filter((i) => (!targetCat || i.categoriaSemantica === targetCat) && tokens.every((t) => i.normText.includes(t)));
}
