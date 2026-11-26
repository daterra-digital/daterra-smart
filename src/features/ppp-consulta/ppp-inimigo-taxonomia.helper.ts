import { classificarAlvoBiologico, type CategoriaAlvoBiologico } from './ppp-alvo-biologico.helper.ts';

export type InimigoCategoriaSemantica = 'Doença' | 'Praga' | 'Infestante';

const WEED_BOTANICAL_RX = /\b(?:acacia|abutilon|agrostis|alisma|alopecurus|amaranthus|ammi|anagallis|anthemis|apera|artemisia|atriplex|avena|bidens|brassica|bromus|calendula|capsella|cardaria|carduus|carex|centaurea|cerastium|chenopodium|chrysanthemum|cirsium|convolvulus|conyza|coronopus|cuscuta|cynodon|cyperus|datura|daucus|digitaria|diplotaxis|echinochloa|eleusine|epilobium|equisetum|erigeron|erodium|euphorbia|fallopia|festuca|fumaria|galinsoga|galium|geranium|gnaphalium|heliotropium|hibiscus|hordeum|hypericum|ipomoea|juncus|kickxia|lactuca|lamium|lapsana|lathyrus|leersia|lepidium|linaria|lolium|lotus|malva|matricaria|medicago|melilotus|mercurialis|myosotis|oxalis|panicum|papaver|paspalum|phalaris|picris|plantago|poa|polygonum|portulaca|potentilla|ranunculus|raphanus|rapistrum|rubus|rumex|salsola|scirpus|senecio|setaria|silene|silybum|sinapis|sisymbrium|solanum|sonchus|sorghum|spergula|stellaria|taraxacum|thlaspi|torilis|tribulus|trifolium|tussilago|typha|urtica|veronica|vicia|viola|xanthium)\b/i;
const WEED_PT_RX = /(?:infestante|erva-|gram[íi]nea|dicotiled[oó]nea|monocotiled[oó]nea|ac[áa]cia|abr[óo]tano|agrostis|alisma|amor-perfeito|armoles|arroz-selvagem|azev[eé]m|balanco|beldroega|bredo|cardo|carri[çc]o|catassol|escalracho|jun[çc]a|laba[çc]a|milh[ãa]|orelha-de-mula|papoila|saramago|serralha|tanchagem|urze|violeta-dos-campos|[âa]mio)/i;
const EPPO_WEED_GROUP_RX = /^(?:1[A-Z]{4,5}|3[A-Z]{4,5}|TTTTT)$/;

export function splitNomeComumECientifico(rawLabel: string, fallbackSci?: string): { readonly comum: string; readonly cientifico: string } {
  const m = /^(.+?)\s*\(([^()]+)\)\s*$/.exec(rawLabel.trim());
  if (m) return { comum: m[1].trim(), cientifico: m[2].trim() };
  return { comum: rawLabel.trim(), cientifico: fallbackSci?.trim() ?? '' };
}

export function classificarCategoriaInimigoSemantica(opts: {
  readonly eppoCode?: string;
  readonly label: string;
  readonly nomeCientifico?: string;
  readonly categoriaAlvo?: CategoriaAlvoBiologico | null;
  readonly funcoesProdutos?: ReadonlySet<string>;
}): InimigoCategoriaSemantica {
  const { eppoCode = '', label, nomeCientifico = '', categoriaAlvo, funcoesProdutos } = opts;
  const txt = `${label} ${nomeCientifico}`;

  if (categoriaAlvo === 'INFESTANTE') return 'Infestante';
  if (categoriaAlvo === 'PRAGA_INSETO_ACARO' || categoriaAlvo === 'MOLUSCO_NEMATODO') return 'Praga';
  if (categoriaAlvo === 'DOENCA_FUNGICA_BACTERIANA') return 'Doença';

  if (WEED_BOTANICAL_RX.test(txt) || WEED_PT_RX.test(txt) || EPPO_WEED_GROUP_RX.test(eppoCode.trim().toUpperCase())) {
    return 'Infestante';
  }

  const base = classificarAlvoBiologico(nomeCientifico, label);
  if (base === 'INFESTANTE') return 'Infestante';
  if (base === 'PRAGA_INSETO_ACARO' || base === 'MOLUSCO_NEMATODO') return 'Praga';
  if (base === 'DOENCA_FUNGICA_BACTERIANA') return 'Doença';

  if (funcoesProdutos && funcoesProdutos.size > 0) {
    const hasHerb = funcoesProdutos.has('Herbicida');
    const hasInsect = funcoesProdutos.has('Inseticida') || funcoesProdutos.has('Acaricida') || funcoesProdutos.has('Moluscicida') || funcoesProdutos.has('Nematicida');
    const hasFung = funcoesProdutos.has('Fungicida') || funcoesProdutos.has('Bactericida');
    if (hasHerb && !hasInsect && !hasFung) return 'Infestante';
    if (hasInsect && !hasFung) return 'Praga';
  }

  return 'Doença';
}

export function getInimigoCategoriaBadgeClass(cat: InimigoCategoriaSemantica): string {
  if (cat === 'Infestante') return 'border-amber-300 bg-amber-50 text-amber-950';
  if (cat === 'Praga') return 'border-orange-300 bg-orange-50 text-orange-950';
  return 'border-emerald-300 bg-emerald-50 text-[#114037]';
}
