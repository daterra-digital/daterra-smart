import type { EstadoSifito, SubstanciaComConcentracao } from '../../models/identidade-core.schema.ts';
import { buildDeterministicUuidV4 } from './eu-pesticides-active.extractor.ts';

const EPPO_REGEX = /^[A-Z0-9]{5,6}$/;
const FUNCAO_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/acaricida/i, 'Acaricida'],
  [/bactericida/i, 'Bactericida'],
  [/fitorregulador|reg\.?\s*cresc|regulador.*cresc/i, 'Fitorregulador'],
  [/fungicida/i, 'Fungicida'],
  [/herbicida/i, 'Herbicida'],
  [/in[sc]eticida/i, 'Inseticida'],
  [/moluscicida|limacida/i, 'Moluscicida'],
  [/nematicida/i, 'Nematicida'],
  [/repelente/i, 'Repelente'],
];
const OUTROS_TIPO = 'Outros (Adjuvantes / Pós-colheita / Diversos)';

export function normalizarFuncaoSifito(rawFuncao: string, descrit = ''): string {
  const src = `${rawFuncao}; ${descrit}`.trim();
  if (!src) return OUTROS_TIPO;
  const tags = new Set<string>();
  for (const [rx, label] of FUNCAO_RULES) {
    if (rx.test(src)) tags.add(label);
  }
  if (tags.size === 0) tags.add(OUTROS_TIPO);
  return Array.from(tags).sort((a, b) => a.localeCompare(b, 'pt-PT')).join(', ');
}

export function splitEppoCodes(raw: unknown): string[] {
  const tokens = String(raw ?? '').split(/[;,/|\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
  return Array.from(new Set(tokens.filter((t) => EPPO_REGEX.test(t))));
}

function normalizeUnit(unit: string): string {
  return unit
    .replace(/\s+/g, '')
    .replace(/10m2/gi, '10m²')
    .replace(/m2$/i, 'm²')
    .replace(/hl$/i, 'hL')
    .replace(/^ml\//i, 'mL/')
    .replace(/^l\//i, 'L/');
}

export function parseRangeWithUnit(
  raw: string,
  fallbackUnit: string,
): { readonly min: number; readonly max: number; readonly unit: string; readonly present: boolean } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || /^n\/?d$/i.test(trimmed)) {
    return { min: 0, max: 0, unit: '', present: false };
  }
  const unitRx = /\s*([a-zA-Zµμ%]+\s*\/\s*(?:10\s*m[²2]|m[²2]|ha|hl|l|kg|g|ml|t|ton|unid\w*)|[a-zA-Zµμ%]+)$/i;
  const uMatch = unitRx.exec(trimmed);
  const unit = uMatch ? normalizeUnit(uMatch[1]) : fallbackUnit;
  const numPart = uMatch ? trimmed.slice(0, uMatch.index).trim() : trimmed;
  const nums = (numPart.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => Number(n.replace(',', '.'))).filter(Number.isFinite);
  if (nums.length === 0) return { min: 0, max: 0, unit: '', present: false };
  const min = nums[0];
  return { min, max: nums[1] ?? min, unit, present: true };
}

export function parseSaSinSubstancias(
  saSinRaw: string,
  teoresRaw: string,
  teoresPRaw: unknown,
  candSubst: boolean,
): SubstanciaComConcentracao[] {
  const parts = saSinRaw
    .split(/(?:\s+\+\s+|;|\s\/\s)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !/^\d+(?:[.,]\d+)?$/.test(s));
  const nomes = parts.length > 0 ? parts : ['Substância ativa SIFITO'];
  const teoresParts = teoresRaw.split(/(?:\s*\+\s*|;)/).map((s) => s.trim());

  return nomes.map((nome, idx) => {
    const tStr = teoresParts[idx] ?? teoresParts[0] ?? '';
    const m = /(\d+(?:[.,]\d+)?)\s*([a-zA-Z%/]+)?/.exec(tStr);
    const conc = (m ? Number(m[1].replace(',', '.')) : Number(teoresPRaw ?? 1)) || 1;
    return {
      substancia: {
        id_interno: buildDeterministicUuidV4(`sifito|${nome.toLowerCase()}`),
        nome_comum_iso: nome,
        cas_number: null,
        estado_aprovacao_ue: candSubst ? 'CANDIDATA_SUBSTITUICAO' : 'APROVADA',
      },
      concentracao: conc > 0 ? conc : 1,
      unidade_concentracao: m?.[2] || 'g/kg',
    };
  });
}

export function normalizarAmbienteSifito(raw: unknown): string {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!s || s === '-') return '';
  if (s === 'A' || s === 'AL') return 'Ar Livre';
  if (s === 'P') return 'Protegida';
  if (s === 'I') return 'Interior';
  if ((s.includes('A') || s.includes('AL')) && s.includes('P')) return 'Ar Livre e Protegida';
  return String(raw ?? '').trim();
}

export function cleanSifitoCampo(raw: unknown): string {
  const s = String(raw ?? '').trim();
  return !s || s === '-' || s === 'NA' ? '' : s;
}

export function formatIsoDate10(raw: unknown): string {
  return typeof raw === 'string' && raw.length >= 10 ? raw.slice(0, 10) : '';
}

export interface SifitoUsoParseMeta {
  readonly dataRecolha: string;
  readonly estadoSifito: EstadoSifito;
  readonly tabelaOrigem: string;
}
