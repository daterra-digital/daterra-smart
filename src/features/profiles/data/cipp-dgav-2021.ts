// src/features/profiles/data/cipp-dgav-2021.ts
// Barrel das 3 Matrizes Oficiais CIPP DGAV 2021 + seletor automático de Anexo por tipologia de equipamento

import type { EquipmentType } from '../../../schemas/equipment.schema.ts';
import { CIPP_DGAV_2021_ANEXO_1 } from './cipp-dgav-2021-anexo1.ts';
import { CIPP_DGAV_2021_ANEXO_2 } from './cipp-dgav-2021-anexo2.ts';
import { CIPP_DGAV_2021_ANEXO_3 } from './cipp-dgav-2021-anexo3.ts';
import type { CippAnnexId, CippAnnexMatrix } from './cipp-dgav-2021-types.ts';

export * from './cipp-dgav-2021-types.ts';
export { CIPP_DGAV_2021_ANEXO_1 } from './cipp-dgav-2021-anexo1.ts';
export { CIPP_DGAV_2021_ANEXO_2 } from './cipp-dgav-2021-anexo2.ts';
export { CIPP_DGAV_2021_ANEXO_3 } from './cipp-dgav-2021-anexo3.ts';

export const ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT = 10;

export function isNozzleFlowDeviationWithinIso16122(deviationPct: number): boolean {
  return Number.isFinite(deviationPct) && Math.abs(deviationPct) <= ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT;
}

export const CIPP_DGAV_2021_ANNEXES: Readonly<Record<CippAnnexId, CippAnnexMatrix>> = {
  ANEXO_1: CIPP_DGAV_2021_ANEXO_1,
  ANEXO_2: CIPP_DGAV_2021_ANEXO_2,
  ANEXO_3: CIPP_DGAV_2021_ANEXO_3
};

/**
 * Seleciona automaticamente o Anexo oficial DGAV 2021 (1, 2 ou 3) conforme a tipologia do equipamento.
 */
export function resolveCippAnnexForEquipmentType(type?: EquipmentType | string | null): CippAnnexMatrix {
  if (type === 'MANUAL_LANCE') return CIPP_DGAV_2021_ANEXO_3;
  if (type === '2D_HORIZONTAL') return CIPP_DGAV_2021_ANEXO_1;
  return CIPP_DGAV_2021_ANEXO_2;
}
