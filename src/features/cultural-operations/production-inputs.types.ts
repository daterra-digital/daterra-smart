// src/features/cultural-operations/production-inputs.types.ts
// Contratos de Fatores de Produção (PPP DATERRA Smart Database: SIFITO DGAV vs. Bioproteção) (<= 120 LOC)

import type { PhytosanitaryDiagnosisData } from './phytosanitary-diagnosis.types.ts';

export const PRODUCTION_INPUTS_SECTION_TITLE = 'Fatores de Produção';

export type ProductionInputCatalogSource =
  | 'SIFITO_DGAV'
  | 'BIOPROTECAO_BASE_BIOESTIMULACAO';

export const PRODUCTION_INPUT_CATALOG_LABELS: Readonly<Record<ProductionInputCatalogSource, string>> = {
  SIFITO_DGAV: 'SIFITO DGAV (Produto Fitofarmacêutico)',
  BIOPROTECAO_BASE_BIOESTIMULACAO: 'Bioproteção, Substâncias de Base & Bioestimulação'
};

export interface ProductionInputEntry {
  id: string;
  catalogSource: ProductionInputCatalogSource;
  nomeComercial: string;
  /** Número de Autorização de Venda / Paralela (AV / APV) ou referência de catálogo. */
  numeroAutorizacao: string;
  substanciaAtiva: string;
  doseAplicada: number | null;
  unidadeDose: string;
  volumeCaldaLHa: number | null;
  intervaloSegurancaDias: number | null;
  restricaoZonaTampaoM: number | null;
}

export interface CulturalOperationDraftRecord {
  id?: number;
  uid: string;
  cropId?: number | null;
  cropName?: string;
  campanha?: string;
  diagnosis: PhytosanitaryDiagnosisData;
  inputs: ProductionInputEntry[];
  createdAt: string;
  updatedAt: string;
}

export function createEmptyProductionInputEntry(
  catalogSource: ProductionInputCatalogSource = 'SIFITO_DGAV'
): ProductionInputEntry {
  return {
    id: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `input-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    catalogSource,
    nomeComercial: '',
    numeroAutorizacao: '',
    substanciaAtiva: '',
    doseAplicada: null,
    unidadeDose: 'L/ha',
    volumeCaldaLHa: null,
    intervaloSegurancaDias: null,
    restricaoZonaTampaoM: null
  };
}
