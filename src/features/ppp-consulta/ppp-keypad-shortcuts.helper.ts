import type { KeypadValidationRules } from '../../components/keypadValidation.ts';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed.ts';

export type CalcFieldKey =
  | 'doseHa' | 'areaHa' | 'alturaM' | 'entrelinhaM' | 'larguraM'
  | 'volCalda' | 'depositoL' | 'concHl' | 'volRecHl' | 'volAplHl' | 'phAgua';

export interface PppKeypadFieldConfig {
  readonly label: string;
  readonly unit: string;
  readonly decimals: number;
  readonly commonValues: number[];
  readonly rules: KeypadValidationRules;
}

const dedupAsc = (nums: readonly number[]) =>
  Array.from(new Set(nums.filter((n) => Number.isFinite(n) && n > 0))).sort((a, b) => a - b);

export function derivarAtalhosIntervalo(
  minVal: number | null | undefined,
  maxVal: number | null | undefined,
  fallback: readonly number[],
  stepHint = 0,
): number[] {
  const lo = minVal !== null && minVal !== undefined && minVal > 0 ? minVal : null;
  const hi = maxVal !== null && maxVal !== undefined && maxVal > 0 ? maxVal : null;
  const min = lo ?? hi;
  const max = hi ?? lo;
  if (min === null || max === null) return [...fallback];
  if (Math.abs(max - min) < 1e-6) {
    const round2 = (x: number) => Math.round(x * 100) / 100;
    return dedupAsc([round2(min * 0.5), round2(min * 0.75), round2(min), round2(min * 1.25)]);
  }
  const span = max - min;
  const step = stepHint > 0 ? stepHint : span >= 200 ? 100 : span >= 40 ? 10 : span >= 10 ? 5 : 0;
  if (step > 0 && Number.isInteger(min) && Number.isInteger(max)) {
    const pts: number[] = [min];
    const start = Math.ceil((min + 0.001) / step) * step;
    for (let v = start; v < max && pts.length < 7; v += step) pts.push(v);
    pts.push(max);
    if (pts.length >= 3) return dedupAsc(pts);
  }
  const roundClean = (v: number) => (span >= 100 ? Math.round(v / 10) * 10 : span >= 10 ? Math.round(v) : Math.round(v * 100) / 100);
  return dedupAsc([min, roundClean(min + span * 0.25), roundClean(min + span * 0.5), roundClean(min + span * 0.75), max]);
}

export function buildPppKeypadConfig(
  field: CalcFieldKey,
  prescricao: PrescricaoFitofarmaceuticaSeed | null,
  unitGa: string,
  concUnit: string,
): PppKeypadFieldConfig {
  const doseShortcuts = derivarAtalhosIntervalo(prescricao?.dose_solo_ga_min, prescricao?.dose_solo_ga_max, [0.5, 1, 1.5, 2, 2.5, 3, 4, 5]);
  const mult = /^(L|kg)\/hL$/i.test(prescricao?.unidade_concentracao ?? '') ? 1000 : 1;
  const cMin = prescricao?.concentracao_min !== null && prescricao?.concentracao_min !== undefined ? prescricao.concentracao_min * mult : null;
  const cMax = prescricao?.concentracao_max !== null && prescricao?.concentracao_max !== undefined ? prescricao.concentracao_max * mult : null;
  const concShortcuts = derivarAtalhosIntervalo(cMin, cMax, [50, 100, 150, 200, 250, 300, 500, 1000]);
  const volShortcuts = derivarAtalhosIntervalo(prescricao?.volume_calda_min_l_ha, prescricao?.volume_calda_max_l_ha, [200, 300, 400, 500, 600, 800, 1000]);

  const map: Record<CalcFieldKey, PppKeypadFieldConfig> = {
    doseHa: { label: 'Dose de Rótulo / Referência', unit: unitGa, decimals: 2, commonValues: doseShortcuts, rules: { min: 0.01 } },
    areaHa: { label: 'Área da Parcela', unit: 'ha', decimals: 2, commonValues: [0.5, 1, 2, 5, 10, 15, 20, 50], rules: { min: 0.01 } },
    alturaM: { label: 'Altura da Copa (h)', unit: 'm', decimals: 2, commonValues: [1.0, 1.4, 1.5, 1.8, 2.0, 2.5, 3.0, 3.5], rules: { min: 0.2, max: 12 } },
    entrelinhaM: { label: 'Espaçamento Entrelinhas (r)', unit: 'm', decimals: 2, commonValues: [1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0], rules: { min: 0.5, max: 15 } },
    larguraM: { label: 'Largura da Copa (w)', unit: 'm', decimals: 2, commonValues: [0.5, 0.6, 0.8, 1.0, 1.5, 2.0, 2.5, 3.0], rules: { min: 0.2, max: 10 } },
    volCalda: { label: 'Volume de Calda Aplicado', unit: 'L/ha', decimals: 0, commonValues: volShortcuts, rules: { min: 1 } },
    depositoL: { label: 'Capacidade do Depósito', unit: 'L', decimals: 0, commonValues: [200, 300, 400, 600, 1000, 1500, 2000, 3000], rules: { min: 1 } },
    concHl: { label: 'Concentração de Calda', unit: concUnit, decimals: 0, commonValues: concShortcuts, rules: { min: 0.1 } },
    volRecHl: { label: 'Volume Recomendado (Rótulo)', unit: 'L/ha', decimals: 0, commonValues: volShortcuts, rules: { min: 1 } },
    volAplHl: { label: 'Volume Aplicado no Terreno', unit: 'L/ha', decimals: 0, commonValues: volShortcuts, rules: { min: 1 } },
    phAgua: { label: 'pH Medido da Água', unit: 'pH', decimals: 1, commonValues: [5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5], rules: { min: 0, max: 14 } },
  };
  return map[field];
}
