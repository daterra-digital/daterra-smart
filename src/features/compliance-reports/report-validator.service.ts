// src/features/compliance-reports/report-validator.service.ts
// Validador Inteligente de Lacunas por Grupo Temático + Ligação Automática Equipamento -> Calibração (<= 175 LOC)

import type { Profile } from '../../types/profile.ts';
import type { ProfileCalibration, ProfileCulture } from '../../db/types.ts';
import type { EquipmentRecord } from '../../schemas/equipment.schema.ts';
import type { FieldInspectionRecord, FieldMapFeatureRecord } from '../field-inspections/field-inspection.types.ts';
import type { ApplicationEfficiencyTestRecord } from '../application-efficiency/application-efficiency.types.ts';
import type { CulturalOperationDraftRecord } from '../cultural-operations/production-inputs.types.ts';
import { resolveMomentFromFinality, type ComplianceReportFinality, type ComplianceReportMoment } from './compliance-reports.types.ts';

export type ComplianceGapGroup =
  | 'titular'
  | 'cultura'
  | 'equipamento'
  | 'calibracao_iso'
  | 'meteo_operacao';

export type ComplianceInlineInputKind = 'text' | 'number' | 'date' | 'checkbox' | 'navigate_only';

export const COMPLIANCE_GAP_GROUP_LABELS: Readonly<Record<ComplianceGapGroup, string>> = {
  titular: 'Titular / Entidade',
  cultura: 'Cultura / Parcela',
  equipamento: 'Equipamento / Bicos',
  calibracao_iso: 'Calibração / ISO 16122',
  meteo_operacao: 'Meteorologia & Operação'
};

export interface ComplianceValidationGap {
  fieldKey: string;
  label: string;
  reason: string;
  severity: 'required' | 'recommended';
  group: ComplianceGapGroup;
  inputKind: ComplianceInlineInputKind;
  placeholder?: string;
  unit?: string;
  targetRoute: string;
}

export interface ComplianceValidationContext {
  moment?: ComplianceReportMoment;
  finality: ComplianceReportFinality;
  profile: Partial<Profile> | null;
  culture: ProfileCulture | null;
  equipment: EquipmentRecord | null;
  calibration: ProfileCalibration | null;
  inspections: readonly FieldInspectionRecord[];
  mapFeatures: readonly FieldMapFeatureRecord[];
  efficiencyTests: readonly ApplicationEfficiencyTestRecord[];
  operationDrafts: readonly CulturalOperationDraftRecord[];
  hasMeteorologyStartMidEnd?: boolean;
}

export interface ComplianceValidationResult {
  isReadyForOfficialIssue: boolean;
  missingRequired: ComplianceValidationGap[];
  warnings: ComplianceValidationGap[];
  completenessPct: number;
}

/** Associa automaticamente as fichas de calibração existentes a um equipamento (mais recente primeiro). */
export function findCalibrationsForEquipment(
  calibrations: readonly ProfileCalibration[],
  equipment: EquipmentRecord | null
): ProfileCalibration[] {
  if (!equipment) return [];
  return calibrations
    .filter(
      (c) =>
        (c.equipmentId && c.equipmentId === equipment.id) ||
        (equipment.legacyProfileId !== undefined && c.equipment_id === equipment.legacyProfileId)
    )
    .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
}

export function validateComplianceGaps(ctx: ComplianceValidationContext): ComplianceValidationResult {
  const missingRequired: ComplianceValidationGap[] = [];
  const warnings: ComplianceValidationGap[] = [];
  const moment = ctx.moment ?? resolveMomentFromFinality(ctx.finality);
  let totalChecks = 0;

  const check = (
    ok: boolean,
    severity: 'required' | 'recommended',
    gap: Omit<ComplianceValidationGap, 'severity'>
  ) => {
    totalChecks += 1;
    if (ok) return;
    if (severity === 'required') missingRequired.push({ ...gap, severity });
    else warnings.push({ ...gap, severity });
  };

  check(Boolean(ctx.profile?.nif?.trim()), 'required', {
    fieldKey: 'nif', label: 'NIF da Entidade / Titular', reason: 'Obrigatório para emissão oficial e Identity Lock.',
    group: 'titular', inputKind: 'text', placeholder: 'Ex: 501234567', targetRoute: '/definicoes'
  });
  check(Boolean(ctx.culture), 'required', {
    fieldKey: 'culture', label: 'Cultura / Parcela não criada', reason: 'Crie uma parcela em Exploração Agrícola > Cultura.',
    group: 'cultura', inputKind: 'navigate_only', targetRoute: '/definicoes?tab=cultura'
  });
  check(Boolean(ctx.equipment), 'required', {
    fieldKey: 'equipment', label: 'Equipamento não registado', reason: 'Registe o pulverizador ou aeronave UAV em Equipamentos.',
    group: 'equipamento', inputKind: 'navigate_only', targetRoute: '/definicoes?tab=equipamento'
  });

  if (ctx.finality === 'dgav_paa_pre' || ctx.finality === 'dgav_execucao_pos') {
    check(Boolean(ctx.profile?.autorizacaoOperadorAereoDgav?.trim()), 'required', {
      fieldKey: 'autorizacaoOperadorAereoDgav', label: 'Autorização Operador Aéreo (DGAV)', reason: 'Obrigatória em pedidos/registos PAA DGAV.',
      group: 'titular', inputKind: 'text', placeholder: 'Ex: DGAV-AER-2026/014', targetRoute: '/definicoes'
    });
    check(Boolean(ctx.profile?.cartaoAplicadorNumero?.trim()), 'required', {
      fieldKey: 'cartaoAplicadorNumero', label: 'N.º Cartão de Aplicador (DGAV)', reason: 'Identificação legal do aplicador.',
      group: 'titular', inputKind: 'text', placeholder: 'Ex: AP-2026-000123', targetRoute: '/definicoes'
    });
    if (ctx.culture) {
      check(Boolean(ctx.culture.numeroParcelarioIsip?.trim()), 'required', {
        fieldKey: 'numeroParcelarioIsip', label: 'N.º Parcelário iSIP / IFAP', reason: 'Identificação oficial da parcela.',
        group: 'cultura', inputKind: 'text', placeholder: 'Ex: 123456789-01', targetRoute: '/definicoes?tab=cultura'
      });
    }
    if (ctx.equipment) {
      check(Boolean(ctx.equipment.uavDetails?.numeroSerieOuMatricula?.trim()), 'required', {
        fieldKey: 'uavNumeroSerieOuMatricula', label: 'Matrícula / N.º Série UAV', reason: 'Identificação única da aeronave.',
        group: 'equipamento', inputKind: 'text', placeholder: 'Ex: PT-UAV-001', targetRoute: '/definicoes?tab=equipamento'
      });
      check(Boolean(ctx.equipment.uavDetails?.mtomKg), 'required', {
        fieldKey: 'uavMtomKg', label: 'MTOM — Massa Máx. Descolagem (kg)', reason: 'Obrigatória para enquadramento DGAV/ANAC.',
        group: 'equipamento', inputKind: 'number', placeholder: 'Ex: 92,0', unit: 'kg', targetRoute: '/definicoes?tab=equipamento'
      });
    }
  }

  if (ctx.finality === 'anac_uas') {
    check(Boolean(ctx.profile?.registoOperadorUasAnac?.trim()), 'required', {
      fieldKey: 'registoOperadorUasAnac', label: 'Registo Operador UAS (ANAC)', reason: 'Obrigatório em operações UAS categoria específica.',
      group: 'titular', inputKind: 'text', placeholder: 'Ex: PRT-OP-123456', targetRoute: '/definicoes'
    });
    check(Boolean(ctx.profile?.certificadoPilotoRemotoAnac?.trim()), 'required', {
      fieldKey: 'certificadoPilotoRemotoAnac', label: 'Certificado Piloto Remoto (ANAC)', reason: 'Obrigatório para piloto remoto.',
      group: 'titular', inputKind: 'text', placeholder: 'Ex: PRT-RP-SPEC-001', targetRoute: '/definicoes'
    });
    if (ctx.equipment) {
      check(Boolean(ctx.equipment.uavDetails?.mtomKg), 'required', {
        fieldKey: 'uavMtomKg', label: 'MTOM — Massa Máx. Descolagem (kg)', reason: 'Obrigatória para enquadramento operacional ANAC.',
        group: 'equipamento', inputKind: 'number', placeholder: 'Ex: 92,0', unit: 'kg', targetRoute: '/definicoes?tab=equipamento'
      });
      check(Boolean(ctx.equipment.uavDetails?.numeroSerieOuMatricula?.trim()), 'required', {
        fieldKey: 'uavNumeroSerieOuMatricula', label: 'Matrícula / N.º Série UAV', reason: 'Identificação única da aeronave.',
        group: 'equipamento', inputKind: 'text', placeholder: 'Ex: PT-UAV-001', targetRoute: '/definicoes?tab=equipamento'
      });
    }
  }

  if (ctx.finality === 'cipp_iso16122' || moment === 'inspecao_cipp') {
    const iso = ctx.equipment?.iso16122Inspection;
    if (ctx.equipment) {
      check(Boolean(iso?.cippSeloNumero?.trim() || iso?.lastInspectionDate), 'required', {
        fieldKey: 'cippSeloNumero', label: 'N.º Selo CIPP (DL n.º 78/2020)', reason: 'Registe o n.º de selo CIPP ou data da última inspeção.',
        group: 'calibracao_iso', inputKind: 'text', placeholder: 'Ex: CIPP-PT-2026-0451', targetRoute: '/definicoes?tab=equipamento'
      });
      check(Boolean(iso?.pressureGaugeOk && iso?.antiDripValveOk && iso?.nozzleWearWithin10Pct), 'required', {
        fieldKey: 'cippChecklistOk', label: 'Checklist ISO 16122 (Manómetro, Antigota e Bicos)', reason: 'Confirme os 3 requisitos base de pré-inspeção ISO 16122.',
        group: 'calibracao_iso', inputKind: 'checkbox', targetRoute: '/definicoes?tab=equipamento'
      });
    }
  }

  if (ctx.finality === 'globalgap' || ctx.finality === 'producao_integrada' || ctx.finality === 'mpb') {
    if (ctx.culture) {
      check(Boolean(ctx.culture.numeroParcelarioIsip?.trim()), 'required', {
        fieldKey: 'numeroParcelarioIsip', label: 'N.º Parcelário iSIP / IFAP', reason: 'Necessário para rastreabilidade da parcela.',
        group: 'cultura', inputKind: 'text', placeholder: 'Ex: 123456789-01', targetRoute: '/definicoes?tab=cultura'
      });
    }
    check(Boolean(ctx.calibration), 'required', {
      fieldKey: 'calibration', label: 'Ficha de Calibração não encontrada', reason: 'Crie uma calibração para este equipamento no separador Calibração.',
      group: 'calibracao_iso', inputKind: 'navigate_only', targetRoute: '/definicoes?tab=calibracao'
    });
    check(ctx.operationDrafts.length > 0, 'required', {
      fieldKey: 'operationDraft', label: 'Diagnóstico & Fatores de Produção em falta', reason: 'Registe em Monitorização da Cultura > Diagnóstico & Fatores.',
      group: 'meteo_operacao', inputKind: 'navigate_only', targetRoute: '/ferramentas/vistorias-campo'
    });
  }

  if (moment === 'pos_operacao' && ctx.finality === 'dgav_execucao_pos') {
    check(Boolean(ctx.hasMeteorologyStartMidEnd || ctx.efficiencyTests.length > 0), 'required', {
      fieldKey: 'meteoExecucao', label: 'Meteorologia de Execução / Controlo de Eficiência', reason: 'Registe um ensaio em Monitorização da Cultura > Eficiência Aplicação.',
      group: 'meteo_operacao', inputKind: 'navigate_only', targetRoute: '/ferramentas/vistorias-campo'
    });
  }

  const passed = Math.max(0, totalChecks - missingRequired.length - warnings.length);
  const completenessPct = totalChecks > 0 ? Math.round((passed / totalChecks) * 100) : 100;
  return { isReadyForOfficialIssue: missingRequired.length === 0, missingRequired, warnings, completenessPct };
}
