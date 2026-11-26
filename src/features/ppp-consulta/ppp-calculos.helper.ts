import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import { classificarCulturaGrupo3D, type DensidadeCulturaGrupo } from './ppp-densidade.data.ts';

export type PppCalcToolId = 'ajuste-eppo' | 'calda-dose' | 'calda-conc' | 'ph-hidrolise' | 'ordem-wales';
export type EppoModelo3D = 'LWA' | 'TRV';
export type ConcentracaoEstadoVegetativo = 'jovem' | 'adulta';

export function parsePtNumber(raw: string): number | null {
  const clean = raw.trim().replace(/\s+/g, '').replace(',', '.');
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

export function formatPtCalc(value: number, decimals = 2): string {
  return new Intl.NumberFormat('pt-PT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false }).format(value);
}

export function calcularLwaEppo(alturaCopaM: number, entrelinhaM: number): number {
  if (alturaCopaM <= 0 || entrelinhaM <= 0 || !Number.isFinite(alturaCopaM) || !Number.isFinite(entrelinhaM)) return 0;
  return (alturaCopaM * 2 * 10000) / entrelinhaM;
}

export function calcularTrvEppo(alturaCopaM: number, larguraCopaM: number, entrelinhaM: number, densidadeIndice = 1.0): number {
  if (alturaCopaM <= 0 || larguraCopaM <= 0 || entrelinhaM <= 0 || densidadeIndice <= 0) return 0;
  return (alturaCopaM * larguraCopaM * densidadeIndice * 10000) / entrelinhaM;
}

export interface EntradaAjusteEppo3D {
  readonly modelo: EppoModelo3D;
  readonly doseReferenciaHa: number;
  readonly areaParcelaHa: number | null;
  readonly alturaCopaM: number | null;
  readonly entrelinhaM: number | null;
  readonly larguraCopaM?: number | null;
  readonly densidadeIndice: number | null;
}

export interface ResultadoAjusteEppo3D {
  readonly isComplete: boolean;
  readonly modelo: EppoModelo3D;
  readonly lwaM2Ha: number;
  readonly trvM3Ha: number;
  readonly indiceAtivo: number;
  readonly fatorAjuste: number;
  readonly doseAjustadaHa: number;
  readonly totalProdutoParcela: number;
}

export function calcularAjusteDoseEppo3D(opts: EntradaAjusteEppo3D): ResultadoAjusteEppo3D {
  const h = opts.alturaCopaM ?? 0;
  const r = opts.entrelinhaM ?? 0;
  const w = opts.larguraCopaM ?? 0;
  const d = opts.densidadeIndice ?? 0;
  const area = opts.areaParcelaHa ?? 0;
  const hasGeom = opts.modelo === 'TRV' ? (h > 0 && r > 0 && w > 0 && d > 0) : (h > 0 && r > 0 && d > 0);
  const isComplete = hasGeom && area > 0 && opts.doseReferenciaHa > 0;
  const lwaM2Ha = h > 0 && r > 0 ? calcularLwaEppo(h, r) * (d > 0 ? d : 1) : 0;
  const trvM3Ha = h > 0 && w > 0 && r > 0 && d > 0 ? calcularTrvEppo(h, w, r, d) : 0;
  if (!isComplete) {
    return { isComplete: false, modelo: opts.modelo, lwaM2Ha, trvM3Ha, indiceAtivo: 0, fatorAjuste: 0, doseAjustadaHa: 0, totalProdutoParcela: 0 };
  }
  const indiceAtivo = opts.modelo === 'TRV' ? trvM3Ha : lwaM2Ha;
  const fatorAjuste = indiceAtivo / 10000;
  const doseAjustadaHa = opts.doseReferenciaHa * fatorAjuste;
  return { isComplete: true, modelo: opts.modelo, lwaM2Ha, trvM3Ha, indiceAtivo, fatorAjuste, doseAjustadaHa, totalProdutoParcela: doseAjustadaHa * area };
}

export function resolverModeloPadraoPorGrupo(culturaTexto?: string | null): { readonly grupo3d: DensidadeCulturaGrupo; readonly modelo: EppoModelo3D } {
  const grupo3d = classificarCulturaGrupo3D(culturaTexto);
  return { grupo3d, modelo: grupo3d === 'fruteiras' ? 'TRV' : 'LWA' };
}

export interface ResultadoMisturaCaldaDose { readonly isComplete: boolean; readonly areaCobertaHa: number; readonly quantidadeProdutoDeposito: number; readonly concentracaoEfetivaHl: number }
export function calcularMisturaCaldaDose(dosePorHa: number, volumeCaldaLHa: number | null, volumeDepositoL: number | null): ResultadoMisturaCaldaDose {
  if (dosePorHa <= 0 || !volumeCaldaLHa || volumeCaldaLHa <= 0 || !volumeDepositoL || volumeDepositoL <= 0) {
    return { isComplete: false, areaCobertaHa: 0, quantidadeProdutoDeposito: 0, concentracaoEfetivaHl: 0 };
  }
  const areaCobertaHa = volumeDepositoL / volumeCaldaLHa;
  return { isComplete: true, areaCobertaHa, quantidadeProdutoDeposito: areaCobertaHa * dosePorHa, concentracaoEfetivaHl: (dosePorHa / volumeCaldaLHa) * 100 };
}

export interface ResultadoMisturaCaldaConc { readonly isComplete: boolean; readonly modoVegetativo: ConcentracaoEstadoVegetativo; readonly quantidadeBase: number; readonly quantidadeConvertidaKgOuL: number; readonly doseEquivalenteHa: number; readonly fatorAjusteVolume: number }
export function calcularMisturaCaldaConcentracao(concentracaoPorHl: number, volumeDepositoL: number | null, modoVegetativo: ConcentracaoEstadoVegetativo = 'jovem', volRecomendadoLHa: number | null = null, volAplicadoLHa: number | null = null): ResultadoMisturaCaldaConc {
  if (concentracaoPorHl <= 0 || !volumeDepositoL || volumeDepositoL <= 0) {
    return { isComplete: false, modoVegetativo, quantidadeBase: 0, quantidadeConvertidaKgOuL: 0, doseEquivalenteHa: 0, fatorAjusteVolume: 0 };
  }
  if (modoVegetativo === 'jovem') {
    const quantidadeBase = (concentracaoPorHl * volumeDepositoL) / 100;
    const doseEquivalenteHa = volAplicadoLHa && volAplicadoLHa > 0 ? (concentracaoPorHl * volAplicadoLHa) / 100000 : 0;
    return { isComplete: true, modoVegetativo, quantidadeBase, quantidadeConvertidaKgOuL: quantidadeBase / 1000, doseEquivalenteHa, fatorAjusteVolume: 1 };
  }
  if (!volAplicadoLHa || volAplicadoLHa <= 0 || !volRecomendadoLHa || volRecomendadoLHa <= 0) {
    return { isComplete: false, modoVegetativo, quantidadeBase: 0, quantidadeConvertidaKgOuL: 0, doseEquivalenteHa: 0, fatorAjusteVolume: 0 };
  }
  const fatorAjusteVolume = volRecomendadoLHa / volAplicadoLHa;
  const quantidadeBase = (volumeDepositoL * concentracaoPorHl * volRecomendadoLHa) / (volAplicadoLHa * 100);
  return { isComplete: true, modoVegetativo, quantidadeBase, quantidadeConvertidaKgOuL: quantidadeBase / 1000, doseEquivalenteHa: (concentracaoPorHl * volRecomendadoLHa) / 100000, fatorAjusteVolume };
}

export function produtoContemCobre(produto: DimensaoIdentidadeProduto | null | undefined): boolean {
  return Boolean(produto?.substancias_ativas.some((s) => /cobre|c[uú]prico|oxicloreto|bordalesa|hidr[oó]xido de cobre/i.test(s.substancia.nome_comum_iso)));
}

export interface PassoWalesItem { readonly ordem: number; readonly codigo: string; readonly descricao: string; readonly ativoParaProduto: boolean }
export function resolverOrdemWalesProduto(formulacaoRaw?: string): PassoWalesItem[] {
  const sig = (formulacaoRaw ?? '').trim().toUpperCase();
  const passos: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['1. Água & Corretores', 'Encher depósito a 50%–75% e corrigir pH antes dos produtos', /^$/],
    ['2. W · Pós/Grânulos (SP, WP, WG, SG)', 'Dissolver pós molháveis e grânulos dispersíveis com agitação ativa', /^(SP|WP|WG|SG|GR|DP)$/],
    ['3. A / CS · Cápsulas (CS, ZC, ZE, ZW)', 'Adicionar suspensões de microcápsulas sem contacto direto com EC', /^(CS|ZC|ZE|ZW)$/],
    ['4. L · Suspensões (SC, SE, FS)', 'Adicionar suspensões concentradas aquosas', /^(SC|SE|FS)$/],
    ['5. E · Emulsões & Óleos (EC, EW, OD, ME)', 'Adicionar emulsões concentradas e dispersões oleosas', /^(EC|EW|OD|ME)$/],
    ['6. S · Solúveis & Adjuvantes (SL, AL, UL)', 'Completar com concentrados solúveis e adjuvantes no final', /^(SL|AL|UL|DC)$/],
  ];
  return passos.map(([codigo, descricao, rx], idx) => ({ ordem: idx + 1, codigo, descricao, ativoParaProduto: idx > 0 && Boolean(sig) && rx.test(sig) }));
}
