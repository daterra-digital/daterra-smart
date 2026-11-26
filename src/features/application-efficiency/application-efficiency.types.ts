// src/features/application-efficiency/application-efficiency.types.ts
// Contratos de dados offline-first para Controlo de Eficiência da Aplicação (Sprayers101) (<= 140 LOC)

import type { AirflowAndNozzleCheckData } from './airflow-and-nozzle-check.helper.ts';
import type { TargetSchemeMode, VegetativePhaseId } from './target-scheme.positions.ts';

export type TestedLiquidType =
  | 'agua_limpa'
  | 'calda_fitofarmaceutica'
  | 'bioprotecao_nutricao';

export type CollectorReadingSource =
  | 'registo_manual_laboratorio'
  | 'leitor_otico_externo'
  | 'analise_otica_daterra';

export type CollectorBrand =
  | 'Coletor Hidrossensível (WSP)'
  | 'Coletor de Deposição'
  | 'Outro';

export type CollectorTargetPosition =
  | 'solo_entrelinha'
  | 'copa_superior'
  | 'copa_media'
  | 'copa_inferior'
  | 'pagina_superior'
  | 'pagina_inferior';

export type EquipmentSprayProtocolId =
  | 'uav_drone'
  | 'arboreal_airblast'
  | 'horizontal_boom'
  | 'manual_lance';

export type ProductActionMode =
  | 'sistemico'
  | 'contacto'
  | 'herbicida'
  | 'bioprotecao_nutricao';

export interface ApplicationEfficiencyMeteorology {
  temperaturaC?: number | null;
  humidadeRelativaPct?: number | null;
  pressaoAtmosfericaHpa?: number | null;
  ventoKmh?: number | null;
  direcaoVento?: string;
  deltaT?: number | null;
}

export interface ApplicationEfficiencyCollector {
  index: number;
  positionCode?: string;
  label: string;
  posicaoAlvo?: CollectorTargetPosition;
  photoBlob?: Blob | null;
  overlayDataUrl?: string | null;
  analyzed?: boolean;
  /** Nível 1 & 2 (obrigatórios por coletor). */
  coberturaPct: number;
  densidadeGotasCm2: number;
  /** Nível 3 (métricas avançadas de análise ótica de gotas). */
  dmvUm?: number | null;
  dmnUm?: number | null;
  dv01Um?: number | null;
  dv09Um?: number | null;
  menorGotaUm?: number | null;
  maiorGotaUm?: number | null;
  amplitudeRelativa?: number | null;
  coeficienteDispersao?: number | null;
  volumeDepositadoLHa?: number | null;
  riscoDerivaPct?: number | null;
  dropletClassPt?: string | null;
  filteredArtifactsCount?: number;
  lowResolutionWarning?: boolean;
}

export interface Sprayers101AlertFlag {
  code: 'COALESCENCE_GT_20' | 'SATURATION_GT_50' | 'HIGH_CV_COVERAGE' | 'EXPIRED_COLLECTOR_LOT';
  severity: 'warning' | 'critical';
  messagePt: string;
  affectedCollectors: number[];
}

export interface ApplicationEfficiencySummary {
  collectorCount: number;
  mediaCoberturaPct: number;
  desvioPadraoCoberturaPct: number;
  cvCoberturaPct: number;
  mediaDensidadeGotasCm2: number;
  desvioPadraoDensidadeGotasCm2: number;
  cvDensidadeGotasCm2: number;
  coalescenceWarning: boolean;
  saturationAlert: boolean;
  sprayers101Flags: Sprayers101AlertFlag[];
}

export interface ApplicationEfficiencyUavTelemetry {
  atomizationType: 'hydraulic' | 'centrifugal_cda';
  targetVmdUm?: number | null;
  rotorRpm?: number | null;
  pressureBar?: number | null;
  targetRateLHa?: number | null;
  pumpFlowLMin?: number | null;
  flightHeightM?: number | null;
  flightSpeedMs?: number | null;
  flightSpeedKmh?: number | null;
  swathWidthM?: number | null;
  sprayedAreaHa?: number | null;
  actualConsumptionLHa?: number | null;
  rtkActive?: boolean;
}

export interface ApplicationEfficiencyTestRecord {
  id?: number;
  uid: string;
  createdAt: string;
  updatedAt?: string;
  /** Contexto & Rastreabilidade Metrológica. */
  cropId?: number | null;
  cropName?: string;
  assayTitle?: string;
  subBlockCode?: string;
  linkedInspectionId?: number | null;
  linkedInspectionTitle?: string;
  campanha?: string;
  bbch?: string;
  equipmentId?: string | null;
  equipmentName?: string;
  protocolType?: EquipmentSprayProtocolId;
  productActionMode?: ProductActionMode;
  schemeMode?: TargetSchemeMode;
  vegetativePhase?: VegetativePhaseId;
  dataEnsaio?: string | null;
  nozzlePriorSummaryPt?: string | null;
  symmetrySummaryPt?: string | null;
  uavTelemetry?: ApplicationEfficiencyUavTelemetry | null;
  airflowAndNozzleCheck?: AirflowAndNozzleCheckData | null;
  technicalConclusionsPt?: string;
  diagnosticHeadlinePt?: string;
  nozzleLabel?: string;
  pressaoBar?: number | null;
  velocidadeKmh?: number | null;
  volumeCaldaLHa?: number | null;
  liquidoEnsaiado: TestedLiquidType;
  meteorologia: ApplicationEfficiencyMeteorology;
  /** Metadados do Coletor & Origem (preparado para Análise Ótica DATERRA Smart). */
  origemLeitura: CollectorReadingSource;
  marcaColetor: CollectorBrand;
  loteDentroValidade: boolean;
  areaAnalisadaCm2?: number | null;
  distanciaEntreColetoresM?: number | null;
  alturaColetorCm?: number | null;
  profundidadeCopaCm?: number | null;
  posicaoAlvo: CollectorTargetPosition;
  /** Coletores 1..N + resumo consolidado. */
  collectors: ApplicationEfficiencyCollector[];
  summary: ApplicationEfficiencySummary;
  notes?: string;
}

export const APPLICATION_EFFICIENCY_TITLE = 'Controlo de Eficiência da Aplicação';
