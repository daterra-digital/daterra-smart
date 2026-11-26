// src/features/profiles/data/cipp-dgav-2021-types.ts
// Contratos tipados das 3 Matrizes Oficiais CIPP — Boletim Técnico DGAV (abril 2021, DL n.º 78/2020 + ISO 16122:2015)

export const CIPP_DEFECT_STATUSES = [
  'nenhum',
  'pequeno',
  'grave',
  'reparado',
  'nao_adaptavel'
] as const;

export type CippDefectStatus = (typeof CIPP_DEFECT_STATUSES)[number];

export const CIPP_STATUS_LABELS: Readonly<Record<CippDefectStatus, string>> = {
  nenhum: 'Nenhum defeito',
  pequeno: 'Defeito pequeno',
  grave: 'Defeito grave',
  reparado: 'Reparado',
  nao_adaptavel: 'Não adaptável'
};

export type CippAnnexId = 'ANEXO_1' | 'ANEXO_2' | 'ANEXO_3';

export interface CippChecklistItem {
  readonly code: string;
  readonly label: string;
  readonly tolerance?: string;
  /** Estados regulamentarmente permitidos para este requisito no Boletim DGAV 2021. */
  readonly allowedStates: readonly CippDefectStatus[];
  /** Severidade máxima de não conformidade aplicável ao requisito. */
  readonly maxDefectSeverity: 'pequeno' | 'grave';
}

export interface CippRubric {
  readonly number: number;
  readonly id: string;
  readonly title: string;
  readonly items: readonly CippChecklistItem[];
}

export interface CippAnnexMatrix {
  readonly annexId: CippAnnexId;
  readonly annexNumber: 1 | 2 | 3;
  readonly title: string;
  readonly legalReference: string;
  readonly rubrics: readonly CippRubric[];
}

/** Atalhos de estados permitidos por severidade regulamentar. */
export const STATES_GRAVE_ONLY: readonly CippDefectStatus[] = [
  'nenhum', 'grave', 'reparado', 'nao_adaptavel'
];
export const STATES_PEQUENO_OR_GRAVE: readonly CippDefectStatus[] = [
  'nenhum', 'pequeno', 'grave', 'reparado', 'nao_adaptavel'
];
export const STATES_PEQUENO_ONLY: readonly CippDefectStatus[] = [
  'nenhum', 'pequeno', 'reparado', 'nao_adaptavel'
];
