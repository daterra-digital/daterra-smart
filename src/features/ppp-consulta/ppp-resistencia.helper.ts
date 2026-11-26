import type { DimensaoIdentidadeProduto, SubstanciaComConcentracao } from '../../lib/models/identidade-core.schema.ts';

const RESISTENCIA_RULES: ReadonlyArray<readonly [RegExp, string, string]> = [
  [/\benxofre\b/i, 'FRAC M02 · Inorgânicos (Multi-sítio)', 'Inorgânicos (Enxofre)'],
  [/cobre|c[uú]prico|bordalesa|oxicloreto|hidr[oó]xido de cobre/i, 'FRAC M01 · Compostos cúpricos (Multi-sítio)', 'Compostos cúpricos (Inorgânicos)'],
  [/folpete|captana/i, 'FRAC M04 · Ftalimidas (Multi-sítio)', 'Ftalimidas'],
  [/mancozebe|metiram/i, 'FRAC M03 · Ditiocarbamatos (Multi-sítio)', 'Ditiocarbamatos'],
  [/ditian[aã]o/i, 'FRAC M09 · Quinonas (Multi-sítio)', 'Quinonas'],
  [/fosetil|fosfonato/i, 'FRAC P07 · Fosfonatos (Indutor de defesas)', 'Fosfonatos'],
  [/metalaxil/i, 'FRAC 4 · Fenilamidas', 'Fenilamidas'],
  [/cimoxanil/i, 'FRAC 27 · Cianoacetamida-oxima', 'Cianoacetamida-oximas'],
  [/dimetomorfe|mandipropamida/i, 'FRAC 40 · Amidas de ácido carboxílico (CAA)', 'Amidas de ácido carboxílico (CAA)'],
  [/propamocarbe/i, 'FRAC 28 · Carbamatos', 'Carbamatos (Fungicidas)'],
  [/azoxistrobina|piraclostrobina|trifloxistrobina|cresoxime/i, 'FRAC 11 · Estrobilurinas (QoI)', 'Estrobilurinas (QoI)'],
  [/tebuconazol|difenoconazol|penconazol|metconazol|protioconazol|ciproconazol|epoxiconazol|tetraconazol|miclobutanil|flutriafol/i, 'FRAC 3 · Triazóis (DMI)', 'Triazóis (DMI)'],
  [/boscalide|fluopiram|fluxapiroxade/i, 'FRAC 7 · Inibidores da SDH (SDHI)', 'Carboxamidas (SDHI)'],
  [/ciprodinil|pirimetanil/i, 'FRAC 9 · Anilinopirimidinas', 'Anilinopirimidinas'],
  [/fludioxonil/i, 'FRAC 12 · Fenilpirróis', 'Fenilpirróis'],
  [/fluaziname?/i, 'FRAC 29 · Desacopladores da fosforilação oxidativa', 'Fenilpiridinilaminas (Dinitroanilinas)'],
  [/zoxamida/i, 'FRAC 22 · Benzamidas', 'Benzamidas'],
  [/deltametrina|lambda-?cialotrina|esfenvalerato|cipermetrina|piretrinas/i, 'IRAC 3A · Piretróides', 'Piretróides / Piretrinas'],
  [/abamectina/i, 'IRAC 6 · Avermectinas', 'Avermectinas'],
  [/spinosade/i, 'IRAC 5 · Espinosinas', 'Espinosinas'],
  [/acetamiprid/i, 'IRAC 4A · Neonicotinoides', 'Neonicotinoides'],
  [/clorantraniliprol|ciantraniliprol/i, 'IRAC 28 · Diamidas', 'Diamidas antranílicas'],
  [/hexitiazox/i, 'IRAC 10A · Inibidores de crescimento de ácaros', 'Tiazolidinonas'],
  [/piriproxifena/i, 'IRAC 7C · Miméticos da hormona juvenil', 'Éteres piridiloxipropílicos'],
  [/glifosato/i, 'HRAC 9 · Inibidores da EPSPS', 'Glicinas (Organofosforados EPSPS)'],
  [/pendimetalina/i, 'HRAC 3 · Dinitroanilinas', 'Dinitroanilinas'],
  [/terbutilazina|metribuzina/i, 'HRAC 5 · Triazinas', 'Triazinas / Triazinonas'],
  [/bentazona/i, 'HRAC 6 · Benzotiadiazinonas', 'Benzotiadiazinonas'],
  [/pross?ulfocarbe|S-?metolacloro/i, 'HRAC 15 · Ácidos gordos de cadeia muito longa', 'Cloroacetamidas / Tiocarbamatos'],
  [/nicossulfur[aã]o|iodossulfur[aã]o|tribenur[aã]o|rimsulfur[aã]o|flazassulfur[aã]o|florasulame/i, 'HRAC 2 · Inibidores da ALS', 'Sulfonilureias / Triazolopirimidinas'],
  [/mesotriona|sulcotriona/i, 'HRAC 27 · Inibidores da HPPD', 'Tricetonas'],
  [/diflufenic[aã]o/i, 'HRAC 12 · Inibidores da PDS', 'Piridinocarboxamidas'],
  [/fluroxipir/i, 'HRAC 4 · Auxinas sintéticas', 'Ácidos piridiloxiacéticos'],
  [/oxifluorfena/i, 'HRAC 14 · Inibidores da PPO', 'Éteres difenílicos'],
  [/clomazona/i, 'HRAC 13 · Inibidores da DOXP', 'Isoxazolidinonas'],
  [/aclonifena/i, 'HRAC 32 · Inibidores de solanesil difosfato', 'Éteres difenílicos'],
  [/[áa]cidos gordos|sais de pot[aá]ssio/i, 'Ação física / biológica (baixo risco de resistência)', 'Ácidos gordos / Sabões'],
  [/[áa]cido pelarg[oó]nico/i, 'Ação física / biológica (baixo risco de resistência)', 'Ácidos gordos (Ácido pelargónico)'],
  [/[óo]leo paraf|parafina/i, 'Ação física / biológica (baixo risco de resistência)', 'Óleos parafínicos (Hidrocarbonetos)'],
  [/bacillus|trichoderma|beauveria/i, 'Ação física / biológica (baixo risco de resistência)', 'Biológico (Microrganismos)'],
];

export interface ResistenciaTagParsed {
  readonly codigo: string | null;
  readonly texto: string;
}

export function resolverGrupoResistencia(produto: DimensaoIdentidadeProduto): string[] {
  const out = new Set<string>(produto.grupos_resistencia ?? []);
  const modoAcao = (produto as { modo_acao?: { codigo_moa?: string; grupo_quimico?: string } }).modo_acao;
  if (modoAcao?.codigo_moa) out.add(modoAcao.grupo_quimico ? `${modoAcao.codigo_moa} · ${modoAcao.grupo_quimico}` : modoAcao.codigo_moa);
  for (const s of produto.substancias_ativas) {
    for (const [rx, label] of RESISTENCIA_RULES) if (rx.test(s.substancia.nome_comum_iso)) { out.add(label); break; }
  }
  return out.size > 0 ? Array.from(out) : ['Consultar rótulo (grupo FRAC/IRAC/HRAC)'];
}

export function resolverGrupoQuimicoSubstancia(
  item: SubstanciaComConcentracao | string,
  produto?: DimensaoIdentidadeProduto,
): string {
  if (typeof item !== 'string') {
    const subExtra = item.substancia as { grupo_quimico?: string; familia_quimica?: string };
    const itemExtra = item as { grupo_quimico?: string; familia_quimica?: string };
    const direto = itemExtra.grupo_quimico?.trim() || itemExtra.familia_quimica?.trim() || subExtra.grupo_quimico?.trim() || subExtra.familia_quimica?.trim();
    if (direto) return direto;
  }
  const nome = typeof item === 'string' ? item : item.substancia.nome_comum_iso;
  for (const [rx, , grupoQuimico] of RESISTENCIA_RULES) {
    if (rx.test(nome)) return grupoQuimico;
  }
  const prodMoa = (produto as { modo_acao?: { grupo_quimico?: string } } | undefined)?.modo_acao?.grupo_quimico?.trim();
  if (prodMoa) return prodMoa;
  return 'Grupo químico não especificado no catálogo';
}

export function parseResistenciaTag(raw: string): ResistenciaTagParsed {
  const m = /^((?:FRAC|IRAC|HRAC)\s+[A-Z0-9]+)\s*·\s*(.+)$/i.exec(raw.trim());
  if (m) return { codigo: m[1].toUpperCase(), texto: m[2].trim() };
  const codeOnly = /^((?:FRAC|IRAC|HRAC)\s+[A-Z0-9]+)$/i.exec(raw.trim());
  if (codeOnly) return { codigo: codeOnly[1].toUpperCase(), texto: '' };
  return { codigo: null, texto: raw.trim() };
}
