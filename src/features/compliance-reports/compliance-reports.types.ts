// src/features/compliance-reports/compliance-reports.types.ts
// Contratos oficiais de Relatórios & Conformidade, Finalidades Únicas e Auto-Seleção (<= 155 LOC)

import type { SaasPlan } from '../../config/saas-gating.config.ts';

export type ComplianceReportMoment = 'pre_operacao' | 'pos_operacao' | 'inspecao_cipp';

export type ComplianceReportFinality =
  | 'dgav_paa_pre'
  | 'dgav_execucao_pos'
  | 'anac_uas'
  | 'cipp_iso16122'
  | 'globalgap'
  | 'producao_integrada'
  | 'mpb'
  | 'personalizado';

export type ComplianceReportStatus = 'draft' | 'issued' | 'revised';

export const COMPLIANCE_FINALITY_LABELS: Readonly<Record<ComplianceReportFinality, string>> = {
  dgav_paa_pre: 'DGAV — Pedido / Plano de Aplicação Aérea (PAA — Pré-Operação)',
  dgav_execucao_pos: 'DGAV — Registo de Execução Aérea (Pós-Operação)',
  anac_uas: 'ANAC — Autorização / Registo de Operação UAS',
  cipp_iso16122: 'CIPP — Inspeção Periódica de Pulverizadores (DL n.º 78/2020)',
  globalgap: 'GlobalG.A.P. (Auditoria / Caderno de Campo)',
  producao_integrada: 'Produção Integrada (PI)',
  mpb: 'Modo de Produção Biológico (MPB)',
  personalizado: 'Personalizado (Seleção Livre de Tópicos)'
};

export const COMPLIANCE_MOMENT_LABELS: Readonly<Record<ComplianceReportMoment, string>> = {
  pre_operacao: 'Pré-Operação',
  pos_operacao: 'Pós-Operação',
  inspecao_cipp: 'Inspeção CIPP (DL n.º 78/2020)'
};

export const COMPLIANCE_SECTION_KEYS = [
  'identificacao_entidade',
  'parcela_cultura',
  'equipamento_bicos',
  'calibracao_eppo',
  'meteorologia_ird',
  'monitorizacao_cultura',
  'diagnostico_fatores',
  'limites_operacionais',
  'eficiencia_aplicacao',
  'checklist_iso16122'
] as const;

export type ComplianceSectionKey = (typeof COMPLIANCE_SECTION_KEYS)[number];

export const COMPLIANCE_SECTION_LABELS: Readonly<Record<ComplianceSectionKey, string>> = {
  identificacao_entidade: 'Identificação Entidade / NIF',
  parcela_cultura: 'Cultura / Parcela & iSIP',
  equipamento_bicos: 'Equipamento & Bicos',
  calibracao_eppo: 'Calibração Agronómica (EPPO)',
  meteorologia_ird: 'Previsão Meteorológica & IRD (Pulverização & Deriva)',
  monitorizacao_cultura: 'Monitorização da Cultura',
  diagnostico_fatores: 'Diagnóstico & Fatores de Produção',
  limites_operacionais: 'Limites Operacionais (EPSG:3763)',
  eficiencia_aplicacao: 'Controlo de Eficiência da Aplicação',
  checklist_iso16122: 'Checklist ISO 16122'
};

export function resolveMomentFromFinality(finality: ComplianceReportFinality): ComplianceReportMoment {
  if (finality === 'cipp_iso16122') return 'inspecao_cipp';
  if (finality === 'dgav_execucao_pos' || finality === 'globalgap' || finality === 'producao_integrada' || finality === 'mpb') {
    return 'pos_operacao';
  }
  return 'pre_operacao';
}

const DEFAULT_SECTIONS_MAP: Readonly<Record<ComplianceReportFinality, readonly ComplianceSectionKey[]>> = {
  dgav_paa_pre: ['identificacao_entidade', 'parcela_cultura', 'equipamento_bicos', 'calibracao_eppo', 'meteorologia_ird', 'diagnostico_fatores', 'limites_operacionais'],
  dgav_execucao_pos: ['identificacao_entidade', 'parcela_cultura', 'equipamento_bicos', 'calibracao_eppo', 'meteorologia_ird', 'monitorizacao_cultura', 'diagnostico_fatores', 'limites_operacionais', 'eficiencia_aplicacao'],
  anac_uas: ['identificacao_entidade', 'parcela_cultura', 'equipamento_bicos', 'meteorologia_ird', 'limites_operacionais'],
  cipp_iso16122: ['identificacao_entidade', 'equipamento_bicos', 'calibracao_eppo', 'checklist_iso16122'],
  globalgap: ['identificacao_entidade', 'parcela_cultura', 'equipamento_bicos', 'calibracao_eppo', 'meteorologia_ird', 'monitorizacao_cultura', 'diagnostico_fatores', 'checklist_iso16122'],
  producao_integrada: ['identificacao_entidade', 'parcela_cultura', 'equipamento_bicos', 'calibracao_eppo', 'meteorologia_ird', 'monitorizacao_cultura', 'diagnostico_fatores'],
  mpb: ['identificacao_entidade', 'parcela_cultura', 'equipamento_bicos', 'calibracao_eppo', 'monitorizacao_cultura', 'diagnostico_fatores'],
  personalizado: [...COMPLIANCE_SECTION_KEYS]
};

export function getDefaultSectionsForFinality(finality: ComplianceReportFinality): ComplianceSectionKey[] {
  return [...DEFAULT_SECTIONS_MAP[finality]];
}

export interface ComplianceIdentityLock {
  nif: string;
  entityName: string;
  cropId: string;
  parcelarioIsip: string;
  equipmentId: string;
  serialOrPlate: string;
  finality: ComplianceReportFinality;
}

export interface ComplianceReportRecord {
  id?: number;
  uid: string;
  reportRef: string;
  planTier: SaasPlan;
  finality: ComplianceReportFinality;
  moment: ComplianceReportMoment;
  nif: string;
  cropId: string;
  equipmentId: string;
  identityLock: ComplianceIdentityLock;
  includeAccessoryTechReport: boolean;
  selectedSections: ComplianceSectionKey[];
  payloadSnapshotJson: string;
  issuedAt: string;
  revisedAt?: string | null;
  revisionCount: number;
  status: ComplianceReportStatus;
  hashSha256: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
