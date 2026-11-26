export type CategoriaAlvoBiologico =
  | 'DOENCA_FUNGICA_BACTERIANA'
  | 'PRAGA_INSETO_ACARO'
  | 'INFESTANTE'
  | 'MOLUSCO_NEMATODO'
  | 'FITORREGULACAO';

export const CANONICAL_CATEGORIA_ALVO: Readonly<Record<string, CategoriaAlvoBiologico>> = {
  'phyllosticta ampelicida': 'DOENCA_FUNGICA_BACTERIANA',
  'guignardia bidwellii': 'DOENCA_FUNGICA_BACTERIANA',
  'fomitiporia mediterranea': 'DOENCA_FUNGICA_BACTERIANA',
  'phaeomoniella chlamydospora': 'DOENCA_FUNGICA_BACTERIANA',
  'venturia inaequalis': 'DOENCA_FUNGICA_BACTERIANA',
  'venturia pyrina': 'DOENCA_FUNGICA_BACTERIANA',
  'plasmopara viticola': 'DOENCA_FUNGICA_BACTERIANA',
  'erysiphe necator': 'DOENCA_FUNGICA_BACTERIANA',
  'uncinula necator': 'DOENCA_FUNGICA_BACTERIANA',
  'botrytis cinerea': 'DOENCA_FUNGICA_BACTERIANA',
  'erwinia amylovora': 'DOENCA_FUNGICA_BACTERIANA',
  'empoasca vitis': 'PRAGA_INSETO_ACARO',
  'scaphoideus titanus': 'PRAGA_INSETO_ACARO',
  'colomerus vitis': 'PRAGA_INSETO_ACARO',
  'epitrimerus vitis': 'PRAGA_INSETO_ACARO',
  'tetranychus urticae': 'PRAGA_INSETO_ACARO',
  'panonychus ulmi': 'PRAGA_INSETO_ACARO',
  'aculus schlechtendali': 'PRAGA_INSETO_ACARO',
  'lobesia botrana': 'PRAGA_INSETO_ACARO',
  'cydia pomonella': 'PRAGA_INSETO_ACARO',
  'bactrocera oleae': 'PRAGA_INSETO_ACARO',
  'prays oleae': 'PRAGA_INSETO_ACARO',
  'cacopsylla pyri': 'PRAGA_INSETO_ACARO',
  'myzus persicae': 'PRAGA_INSETO_ACARO',
  'aphis gossypii': 'PRAGA_INSETO_ACARO',
  'conyza bonariensis': 'INFESTANTE',
  'chenopodium album': 'INFESTANTE',
  'amaranthus retroflexus': 'INFESTANTE',
  'echinochloa crus-galli': 'INFESTANTE',
  'solanum nigrum': 'INFESTANTE',
  'portulaca oleracea': 'INFESTANTE',
};

const INFESTANTE_RX = /(?:infestante|erva-|gram[íi]neas?|folhas[- ]largas|broad-?leaved|grasses|avoadinha|catassol|bredo|milh[ãa]|beldroega|cardo|papoila|azev[eé]m|junco|ciper[áa]cea|conyza|erigeron|chenopodium|amaranthus|echinochloa|lolium|poa\b|avena|sinapis|raphanus|stellaria|malva|sonchus|polygonum|rumex|cyperus|sorghum|digitaria|setaria|taraxacum|plantago|veronica|galium|bromus|phalaris|panicum|solanum nigrum)/i;
const MOLUSCO_NEM_RX = /(?:lesma|caracol|molusco|nem[áa]todo|nematode|meloidogyne|heterodera|globodera|pratylenchus|xiphinema|deroceras|arion|helix)/i;
const FITORREG_RX = /(?:pgr\b|fitorregul|regulador|desladroamento|supress[ãa]o|inibição|inibi[çc][aã]o|mond[ao]|vingamento|matura[çc][aã]o|abrolhamento|rebenta[çc][aã]o|enraizamento|desfolha|queda\s+dos?\s+fruto)/i;
const PRAGA_RX = /(?:cicadela|cigarrinha|erinose|eriof[íi]deo|[áa]caro|acaro|aranhi[çc]o|tra[çc]a|bichado|bicho-da|mosca|pulg[ãa]o|pulg[õo]es|piolho|af[íi]deo|psila|cochonilha|tripes?|lagarta|mineira|gorgulho|besouro|broca|filoxera|n[óo]ctua|tortric|percevejo|vespa|hoplocampa|balanino|c[áa]pua|piral|ses[âa]mia|formiga|alfinete|escaravelho|larva|rosca|empoasca|scaphoideus|colomerus|epitrimerus|tetranychus|panonychus|aculus|lobesia|cydia|bactrocera|prays|cacopsylla|myzus|aphis|dysaphis|bemisia|trialeurodes|helicoverpa|spodoptera|tuta|agrotis|frankliniella|thrips|ceratitis|drosophila|grapholita|zeuzera|otiorhynchus|ostrinia|plutella|brevicoryne|brachycaudus|phyllocnistis|planococcus|phyllonorycter|tribolium|plodia|lepidosaphes|phthorimaea|adoxophyes|pammene)/i;
const DOENCA_RX = /(?:m[íi]ldio|o[íi]dio|pedrado|podrid[ãa]o|esca\b|ferrugem|moniliose|septoriose|estenfiliose|alternariose|botr[íi]tis|antracnose|crivado|lepra|fumagina|escoriose|black-?rot|fogo-?bacteriano|tuberculose|olho-?de-?pav[ãa]o|cancro|fusariose|verticiliose|cercosporiose|cilindrosporiose|oidiopsis|bacteriose|virose|mancha|carv[ãa]o|murchid[ãa]o|gomose|sarna|plasmopara|erysiphe|uncinula|podosphaera|venturia|botrytis|monilinia|fomitiporia|phaeomoniella|phyllosticta|guignardia|phytophthora|alternaria|taphrina|stemphylium|erwinia|pseudomonas|spilocaea|wilsonomyces|diaporthe|puccinia|septoria|colletotrichum|fusarium|verticillium|sclerotinia|rhizoctonia|penicillium|glomerella|neofabraea|leveillula|pythium)/i;

function normBinomial(raw: string): string {
  const clean = raw.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const p = clean.split(' ').filter(Boolean);
  return p.length >= 2 ? `${p[0]} ${p[1]}` : clean;
}

export function classificarAlvoBiologico(nomeCientifico: string, nomeComum = ''): CategoriaAlvoBiologico | null {
  const key = normBinomial(nomeCientifico);
  if (key && CANONICAL_CATEGORIA_ALVO[key]) return CANONICAL_CATEGORIA_ALVO[key];
  const txt = `${nomeCientifico} ${nomeComum}`;
  if (FITORREG_RX.test(txt)) return 'FITORREGULACAO';
  if (MOLUSCO_NEM_RX.test(txt)) return 'MOLUSCO_NEMATODO';
  if (INFESTANTE_RX.test(txt)) return 'INFESTANTE';
  if (PRAGA_RX.test(txt)) return 'PRAGA_INSETO_ACARO';
  if (DOENCA_RX.test(txt)) return 'DOENCA_FUNGICA_BACTERIANA';
  return null;
}

export function isCategoriaCoerenteComTipo(tipoProduto: string, categoria: CategoriaAlvoBiologico | null): boolean {
  if (!tipoProduto) return true;
  if (tipoProduto === 'Fungicida' || tipoProduto === 'Bactericida') return categoria === 'DOENCA_FUNGICA_BACTERIANA';
  if (tipoProduto === 'Inseticida' || tipoProduto === 'Acaricida') return categoria === 'PRAGA_INSETO_ACARO';
  if (tipoProduto === 'Herbicida') return categoria === 'INFESTANTE';
  if (tipoProduto === 'Moluscicida' || tipoProduto === 'Nematicida') return categoria === 'MOLUSCO_NEMATODO';
  if (tipoProduto === 'Fitorregulador') return categoria === 'FITORREGULACAO';
  return true;
}
