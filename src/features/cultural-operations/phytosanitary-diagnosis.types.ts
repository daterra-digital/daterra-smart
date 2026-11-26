// src/features/cultural-operations/phytosanitary-diagnosis.types.ts
// Contrato estruturado de Diagnóstico Fitossanitário (sem "Fenologia" no título da secção) (<= 120 LOC)

export const PHYTOSANITARY_DIAGNOSIS_SECTION_TITLE = 'Diagnóstico Fitossanitário';

export const IDENTIFICATION_METHODS = [
  'observacao_visual',
  'armadilha',
  'modelo_bioclimatico',
  'modelo_previsao_doenca_praga',
  'diagnostico_imagem_api'
] as const;

export type IdentificationMethod = (typeof IDENTIFICATION_METHODS)[number];

export const IDENTIFICATION_METHOD_LABELS: Readonly<Record<IdentificationMethod, string>> = {
  observacao_visual: 'Observação visual no campo',
  armadilha: 'Monitorização com armadilha',
  modelo_bioclimatico: 'Modelo bioclimático',
  modelo_previsao_doenca_praga: 'Modelo de previsão de doença / praga',
  diagnostico_imagem_api: 'Diagnóstico assistido por imagem (API)'
};

export interface PhytosanitaryDiagnosisData {
  cultura: string;
  estadoFenologicoBbch: string;
  inimigoCultural: string;
  alvoBiologico: string;
  metodoIdentificacao: IdentificationMethod;
  modeloPrevisaoUtilizado?: string;
  /** Nível Económico de Ataque (NEA) verificado ou estimado. */
  nivelEconomicoAtaque: string;
  justificacaoIntervencao: string;
  /** Ligação opcional a um registo de Monitorização & Vistorias de Campo. */
  inspectionId?: number | null;
}

export function createEmptyPhytosanitaryDiagnosis(defaultCultura = ''): PhytosanitaryDiagnosisData {
  return {
    cultura: defaultCultura,
    estadoFenologicoBbch: '',
    inimigoCultural: '',
    alvoBiologico: '',
    metodoIdentificacao: 'observacao_visual',
    modeloPrevisaoUtilizado: '',
    nivelEconomicoAtaque: '',
    justificacaoIntervencao: '',
    inspectionId: null
  };
}
