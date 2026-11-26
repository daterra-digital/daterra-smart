const EXACT_PT_EN: Readonly<Record<string, readonly string[]>> = {
  enxofre: ['sulfur', 'sulphur'],
  cobre: ['copper'],
  'oxicloreto de cobre': ['copper oxychloride'],
  'hidróxido de cobre': ['copper hydroxide'],
  'hidroxido de cobre': ['copper hydroxide'],
  'sulfato de cobre': ['copper sulfate', 'copper sulphate'],
  'calda bordalesa': ['bordeaux mixture', 'copper sulfate'],
  ditianao: ['dithianon'],
  'ditianão': ['dithianon'],
  'acidos gordos': ['fatty acids', 'potassium salts of fatty acids'],
  'ácidos gordos': ['fatty acids', 'potassium salts of fatty acids'],
  'fosfonatos de potassio': ['potassium phosphonates'],
  'fosfonatos de potássio': ['potassium phosphonates'],
  'oleo parafinico': ['paraffin oil', 'paraffin oils'],
  'óleo parafínico': ['paraffin oil', 'paraffin oils'],
  'butoxido de piperonilo': ['piperonyl butoxide'],
  'butóxido de piperonilo': ['piperonyl butoxide'],
  piretrinas: ['pyrethrins', 'pyrethrum'],
  clorantraniliprol: ['chlorantraniliprole'],
  lambdacialotrina: ['lambda-cyhalothrin'],
  'lambda-cialotrina': ['lambda-cyhalothrin'],
  prossulfocarbe: ['prosulfocarb'],
  prosufocarbe: ['prosulfocarb'],
  'pirimifos-metilo': ['pirimiphos-methyl'],
  glifosato: ['glyphosate'],
  spinosade: ['spinosad'],
  fluaziname: ['fluazinam'],
};

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export function normalizeLookupKey(s: string): string {
  return stripAccents(s).replace(/[^a-z0-9]/g, '');
}

function applyMorphRules(word: string): string[] {
  const out = new Set<string>([word]);
  const w = word
    .replace(/-metilo$/i, '-methyl')
    .replace(/-etilo$/i, '-ethyl')
    .replace(/-butilo$/i, '-butyl');
  out.add(w);

  const rules: ReadonlyArray<readonly [RegExp, string]> = [
    [/iname$/, 'inam'], [/name$/, 'nam'], [/zol$/, 'zole'],
    [/ina$/, 'in'], [/ina$/, 'ine'], [/ida$/, 'id'], [/ide$/, 'id'], [/ide$/, 'ide'],
    [/ato$/, 'ate'], [/orfe$/, 'orph'], [/orfo$/, 'orph'], [/carbe$/, 'carb'],
    [/sulfur[ao]{1,2}$/, 'sulfuron'], [/ur[ao]{1,2}$/, 'uron'], [/ao$/, 'on'],
    [/oxilo$/, 'oxyl'], [/oxil$/, 'oxyl'], [/ope(-p)?$/, 'op$1'], [/ame$/, 'am'],
    [/[eo]$/, ''],
  ];

  for (const base of Array.from(out)) {
    for (const [rx, rep] of rules) {
      if (rx.test(base)) out.add(base.replace(rx, rep));
    }
  }

  for (const cand of Array.from(out)) {
    if (cand.startsWith('ci')) out.add(`cy${cand.slice(2)}`);
    if (cand.startsWith('clor')) out.add(`chlor${cand.slice(4)}`);
    if (cand.includes('clor')) out.add(cand.replace(/clor/g, 'chlor'));
    if (cand.includes('tio')) out.add(cand.replace(/tio/g, 'thio'));
    if (cand.includes('fos')) out.add(cand.replace(/fos/g, 'phos'));
    if (cand.includes('f')) out.add(cand.replace(/f/g, 'ph'));
    if (cand.includes('ss')) out.add(cand.replace(/ss/g, 's'));
    if (cand.includes('ci')) out.add(cand.replace(/ci/g, 'cy'));
    if (cand.includes('ti')) out.add(cand.replace(/ti/g, 'thi'));
  }
  return Array.from(out).filter((v) => v.length >= 2);
}

export function gerarCandidatosEn(ptNameRaw: string): string[] {
  const clean = stripAccents(ptNameRaw);
  const candidates = new Set<string>();
  const addExact = EXACT_PT_EN[ptNameRaw.trim().toLowerCase()] ?? EXACT_PT_EN[clean];
  if (addExact) for (const e of addExact) candidates.add(e);

  const noParen = clean.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  for (const variant of [clean, noParen].filter(Boolean)) {
    const exactV = EXACT_PT_EN[variant];
    if (exactV) for (const e of exactV) candidates.add(e);
    for (const m of applyMorphRules(variant)) candidates.add(m);
    const parentOnly = variant.replace(/\s+(?:na forma de|sal|ester|metilo|etilo).*$/i, '').replace(/-(?:p|methyl|ethyl)$/i, '').trim();
    if (parentOnly && parentOnly !== variant) {
      for (const m of applyMorphRules(parentOnly)) candidates.add(m);
    }
  }
  return Array.from(candidates);
}

export interface SubstanceMatchTarget<T> {
  buildLookup(items: readonly T[], getName: (item: T) => string): ReadonlyMap<string, T>;
}

export function buildNormalizedSubstanceIndex<T>(items: readonly T[], getName: (item: T) => string): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    const raw = getName(item);
    const key = normalizeLookupKey(raw);
    if (key && !map.has(key)) map.set(key, item);
  }
  return map;
}

export function findByPtName<T>(ptName: string, index: ReadonlyMap<string, T>): T | undefined {
  for (const cand of gerarCandidatosEn(ptName)) {
    const exact = index.get(cand) ?? index.get(normalizeLookupKey(cand));
    if (exact) return exact;
  }
  return undefined;
}
