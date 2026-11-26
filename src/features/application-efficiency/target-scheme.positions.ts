// src/features/application-efficiency/target-scheme.positions.ts
// Esquemas 2D oficiais: Vertical #1..#12 + Deriva Solo (D1E/D1D), Horizontal 3 Plantas x 4 papéis e Transecto Linear (<= 175 LOC)

import type { ApplicationEfficiencyCollector, CollectorTargetPosition } from './application-efficiency.types.ts';

export type TargetSchemeMode = 'vertical_12' | 'horizontal_plants' | 'horizontal_strip';
export type DropletSizeClassPt = 'Muito Fina' | 'Fina' | 'Média' | 'Grossa' | 'Muito Grossa';
export type VegetativePhaseId = 'baixa_inicial' | 'media' | 'alta_fechada';

export const VEGETATIVE_PHASE_LABELS: Readonly<Record<VegetativePhaseId, string>> = {
  baixa_inicial: 'Baixa / Inicial',
  media: 'Média',
  alta_fechada: 'Alta / Fechada'
};

export interface TargetSchemeSlot {
  readonly code: string; // '01'..'12', 'D1E', 'D1D'
  readonly index: number; // 1..14
  readonly shortLabel: string;
  readonly fullLabel: string;
  readonly side?: 'esquerda' | 'direita';
  readonly tier?: 'superior' | 'medio' | 'inferior' | 'solo';
  readonly depth?: 'exterior' | 'interior';
  readonly plantGroup?: 'A' | 'B' | 'C';
  readonly isGroundDrift?: boolean;
  readonly targetPosition: CollectorTargetPosition;
}

/**
 * Sequência oficial de campo em cultura vertical:
 * - Árvore Esquerda Exterior baixo->cima: #1 Inf., #2 Méd., #3 Sup.
 * - Árvore Esquerda Interior cima->baixo: #4 Sup., #5 Méd., #6 Inf.
 * - Árvore Direita Exterior cima->baixo: #7 Sup., #8 Méd., #9 Inf.
 * - Árvore Direita Interior cima->baixo: #10 Sup., #11 Méd., #12 Inf.
 */
export const VERTICAL_12_SLOTS: readonly TargetSchemeSlot[] = [
  { code: '01', index: 1, shortLabel: '#1 · Esq. Inf. Ext.', fullLabel: '#1: Árvore Esq. — Terço Inferior Exterior', side: 'esquerda', tier: 'inferior', depth: 'exterior', targetPosition: 'copa_inferior' },
  { code: '02', index: 2, shortLabel: '#2 · Esq. Méd. Ext.', fullLabel: '#2: Árvore Esq. — Terço Médio Exterior', side: 'esquerda', tier: 'medio', depth: 'exterior', targetPosition: 'copa_media' },
  { code: '03', index: 3, shortLabel: '#3 · Esq. Sup. Ext.', fullLabel: '#3: Árvore Esq. — Terço Superior Exterior', side: 'esquerda', tier: 'superior', depth: 'exterior', targetPosition: 'copa_superior' },
  { code: '04', index: 4, shortLabel: '#4 · Esq. Sup. Int.', fullLabel: '#4: Árvore Esq. — Terço Superior Interior', side: 'esquerda', tier: 'superior', depth: 'interior', targetPosition: 'copa_superior' },
  { code: '05', index: 5, shortLabel: '#5 · Esq. Méd. Int.', fullLabel: '#5: Árvore Esq. — Terço Médio Interior', side: 'esquerda', tier: 'medio', depth: 'interior', targetPosition: 'copa_media' },
  { code: '06', index: 6, shortLabel: '#6 · Esq. Inf. Int.', fullLabel: '#6: Árvore Esq. — Terço Inferior Interior', side: 'esquerda', tier: 'inferior', depth: 'interior', targetPosition: 'copa_inferior' },
  { code: '07', index: 7, shortLabel: '#7 · Dir. Sup. Ext.', fullLabel: '#7: Árvore Dir. — Terço Superior Exterior', side: 'direita', tier: 'superior', depth: 'exterior', targetPosition: 'copa_superior' },
  { code: '08', index: 8, shortLabel: '#8 · Dir. Méd. Ext.', fullLabel: '#8: Árvore Dir. — Terço Médio Exterior', side: 'direita', tier: 'medio', depth: 'exterior', targetPosition: 'copa_media' },
  { code: '09', index: 9, shortLabel: '#9 · Dir. Inf. Ext.', fullLabel: '#9: Árvore Dir. — Terço Inferior Exterior', side: 'direita', tier: 'inferior', depth: 'exterior', targetPosition: 'copa_inferior' },
  { code: '10', index: 10, shortLabel: '#10 · Dir. Sup. Int.', fullLabel: '#10: Árvore Dir. — Terço Superior Interior', side: 'direita', tier: 'superior', depth: 'interior', targetPosition: 'copa_superior' },
  { code: '11', index: 11, shortLabel: '#11 · Dir. Méd. Int.', fullLabel: '#11: Árvore Dir. — Terço Médio Interior', side: 'direita', tier: 'medio', depth: 'interior', targetPosition: 'copa_media' },
  { code: '12', index: 12, shortLabel: '#12 · Dir. Inf. Int.', fullLabel: '#12: Árvore Dir. — Terço Inferior Interior', side: 'direita', tier: 'inferior', depth: 'interior', targetPosition: 'copa_inferior' }
];

export const VERTICAL_DRIFT_SLOTS: readonly TargetSchemeSlot[] = [
  { code: 'D1E', index: 13, shortLabel: 'D1E · Solo Esq.', fullLabel: 'D1E: Deriva / Escorrimento no Solo (Esquerda)', side: 'esquerda', tier: 'solo', isGroundDrift: true, targetPosition: 'solo_entrelinha' },
  { code: 'D1D', index: 14, shortLabel: 'D1D · Solo Dir.', fullLabel: 'D1D: Deriva / Escorrimento no Solo (Direita)', side: 'direita', tier: 'solo', isGroundDrift: true, targetPosition: 'solo_entrelinha' }
];

export const VERTICAL_14_WITH_DRIFT_SLOTS: readonly TargetSchemeSlot[] = [...VERTICAL_12_SLOTS, ...VERTICAL_DRIFT_SLOTS];

const PLANT_POSITIONS: ReadonlyArray<{ short: string; full: string; target: CollectorTargetPosition }> = [
  { short: 'Topo Adaxial', full: 'Topo Adaxial (Pág. Superior)', target: 'pagina_superior' },
  { short: 'Topo Abaxial', full: 'Topo Abaxial (Pág. Inferior)', target: 'pagina_inferior' },
  { short: 'Meio / Copa', full: 'Meio / Interior da Copa', target: 'copa_media' },
  { short: 'Base / Solo', full: 'Base / Junto ao Solo', target: 'solo_entrelinha' }
];

export const HORIZONTAL_PLANTS_12_SLOTS: readonly TargetSchemeSlot[] = (['A', 'B', 'C'] as const).flatMap((plant, pIdx) =>
  PLANT_POSITIONS.map((pos, k) => {
    const num = pIdx * 4 + k + 1;
    const code = String(num).padStart(2, '0');
    return {
      code, index: num, plantGroup: plant,
      shortLabel: `#${num} · Pl. ${plant} ${pos.short}`,
      fullLabel: `#${num}: Planta ${plant} — ${pos.full}`,
      targetPosition: pos.target
    };
  })
);

export function buildHorizontalSlots(count = 6): TargetSchemeSlot[] {
  const safeCount = Math.max(3, Math.min(12, Math.floor(count)));
  return Array.from({ length: safeCount }, (_, i) => {
    const num = i + 1;
    const code = String(num).padStart(2, '0');
    return { code, index: num, shortLabel: `#${num} · Ponto ${num}`, fullLabel: `#${num}: Posição Transversal ${num} (Faixa / Solo)`, targetPosition: 'solo_entrelinha' };
  });
}

export function getSlotsForSchemeMode(mode: TargetSchemeMode, includeGroundDrift = true): readonly TargetSchemeSlot[] {
  if (mode === 'vertical_12') return includeGroundDrift ? VERTICAL_14_WITH_DRIFT_SLOTS : VERTICAL_12_SLOTS;
  if (mode === 'horizontal_plants') return HORIZONTAL_PLANTS_12_SLOTS;
  return buildHorizontalSlots(12);
}

export function classifyDropletSizePt(dmvUm?: number | null): DropletSizeClassPt | null {
  if (typeof dmvUm !== 'number' || !Number.isFinite(dmvUm) || dmvUm <= 0) return null;
  if (dmvUm < 145) return 'Muito Fina';
  if (dmvUm < 235) return 'Fina';
  if (dmvUm < 340) return 'Média';
  if (dmvUm < 440) return 'Grossa';
  return 'Muito Grossa';
}

export interface VerticalSymmetrySummary {
  leftAvgCovPct: number | null;
  rightAvgCovPct: number | null;
  leftRightDiffPct: number | null;
  exteriorAvgCovPct: number | null;
  interiorAvgCovPct: number | null;
  penetrationRatioPct: number | null;
  driftLeftCovPct: number | null;
  driftRightCovPct: number | null;
}

const avgOrNull = (vals: number[]): number | null =>
  vals.length > 0 ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) / 100 : null;

export function computeVerticalSymmetrySummary(collectors: readonly ApplicationEfficiencyCollector[]): VerticalSymmetrySummary {
  const byIndex = new Map(collectors.map((c) => [c.index, c]));
  const leftVals: number[] = [], rightVals: number[] = [], extVals: number[] = [], intVals: number[] = [];

  for (const slot of VERTICAL_12_SLOTS) {
    const col = byIndex.get(slot.index);
    if (!col || (!col.analyzed && col.coberturaPct <= 0 && col.densidadeGotasCm2 <= 0)) continue;
    if (slot.side === 'esquerda') leftVals.push(col.coberturaPct);
    if (slot.side === 'direita') rightVals.push(col.coberturaPct);
    if (slot.depth === 'exterior') extVals.push(col.coberturaPct);
    if (slot.depth === 'interior') intVals.push(col.coberturaPct);
  }

  const leftAvgCovPct = avgOrNull(leftVals);
  const rightAvgCovPct = avgOrNull(rightVals);
  const exteriorAvgCovPct = avgOrNull(extVals);
  const interiorAvgCovPct = avgOrNull(intVals);
  const leftRightDiffPct = leftAvgCovPct !== null && rightAvgCovPct !== null && Math.max(leftAvgCovPct, rightAvgCovPct) > 0
    ? Math.round((Math.abs(leftAvgCovPct - rightAvgCovPct) / Math.max(leftAvgCovPct, rightAvgCovPct)) * 1000) / 10 : null;
  const penetrationRatioPct = exteriorAvgCovPct !== null && interiorAvgCovPct !== null && exteriorAvgCovPct > 0
    ? Math.round((interiorAvgCovPct / exteriorAvgCovPct) * 1000) / 10 : null;

  const d1e = byIndex.get(13);
  const d1d = byIndex.get(14);
  const driftLeftCovPct = d1e && (d1e.analyzed || d1e.coberturaPct > 0) ? d1e.coberturaPct : null;
  const driftRightCovPct = d1d && (d1d.analyzed || d1d.coberturaPct > 0) ? d1d.coberturaPct : null;

  return { leftAvgCovPct, rightAvgCovPct, leftRightDiffPct, exteriorAvgCovPct, interiorAvgCovPct, penetrationRatioPct, driftLeftCovPct, driftRightCovPct };
}
