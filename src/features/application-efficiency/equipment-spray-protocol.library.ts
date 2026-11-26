// src/features/application-efficiency/equipment-spray-protocol.library.ts
// Bibliotecas de Protocolo & Diagnóstico Agronómico por Tipo de Equipamento (Sprayers101 / ISO 16122) (<= 175 LOC)

import type { ApplicationEfficiencySummary, EquipmentSprayProtocolId, ProductActionMode } from './application-efficiency.types.ts';

export interface EquipmentSprayProtocolSpec {
  readonly id: EquipmentSprayProtocolId;
  readonly label: string;
  readonly shortLabel: string;
  readonly layoutGuidePt: string;
  readonly typicalVolumeRangeLHa: readonly [number, number];
  readonly targetCoveragePct: readonly [number, number];
  readonly runoffThresholdPct: number;
  readonly maxCvPct: number;
  readonly targetDensityByMode: Readonly<Record<ProductActionMode, number>>;
}

export const PRODUCT_ACTION_MODE_LABELS: Readonly<Record<ProductActionMode, string>> = {
  sistemico: 'Sistémico',
  contacto: 'Contacto',
  herbicida: 'Herbicida',
  bioprotecao_nutricao: 'Bioproteção / Nutrição'
};

export const EQUIPMENT_SPRAY_PROTOCOLS: Readonly<Record<EquipmentSprayProtocolId, EquipmentSprayProtocolSpec>> = {
  uav_drone: {
    id: 'uav_drone', label: 'Aeronaves Não Tripuladas (UAV)', shortLabel: 'UAV Drone',
    layoutGuidePt: 'Transecto perpendicular ao voo (faixa efetiva / downwash) + 2 níveis na copa (Superior vs. Inferior). Volume típico: 15–50 L/ha.',
    typicalVolumeRangeLHa: [15, 50], targetCoveragePct: [5, 15], runoffThresholdPct: 20, maxCvPct: 25,
    targetDensityByMode: { sistemico: 25, contacto: 50, herbicida: 25, bioprotecao_nutricao: 40 }
  },
  arboreal_airblast: {
    id: 'arboreal_airblast', label: 'Atomizadores / Turbinas (Vinha, Pomar, Olival)', shortLabel: 'Atomizador Arbóreo/Arbustivo',
    layoutGuidePt: 'Matriz 3D na copa (Baixa / Média / Alta x Exterior / Interior x Página Superior / Inferior) + coletor testemunha no solo.',
    typicalVolumeRangeLHa: [200, 1000], targetCoveragePct: [10, 18], runoffThresholdPct: 22, maxCvPct: 25,
    targetDensityByMode: { sistemico: 50, contacto: 85, herbicida: 30, bioprotecao_nutricao: 70 }
  },
  horizontal_boom: {
    id: 'horizontal_boom', label: 'Barras Horizontais (Culturas Baixas)', shortLabel: 'Barra Horizontal',
    layoutGuidePt: 'Transecto transversal sob a barra com orientação horizontal e vertical ao nível da copa/solo. Alvo: CV transversal <= 15%.',
    typicalVolumeRangeLHa: [100, 400], targetCoveragePct: [10, 20], runoffThresholdPct: 25, maxCvPct: 15,
    targetDensityByMode: { sistemico: 30, contacto: 60, herbicida: 25, bioprotecao_nutricao: 50 }
  },
  manual_lance: {
    id: 'manual_lance', label: 'Pulverização Manual (Pistolas e Lanças / Estufas)', shortLabel: 'Pulverização Manual',
    layoutGuidePt: 'Amostragem no início, meio e fim da linha de tratamento para consistência do operador e controlo de sobre-molhamento (> 25%).',
    typicalVolumeRangeLHa: [300, 1200], targetCoveragePct: [10, 22], runoffThresholdPct: 25, maxCvPct: 25,
    targetDensityByMode: { sistemico: 40, contacto: 70, herbicida: 30, bioprotecao_nutricao: 60 }
  }
};

export interface SprayDiagnosticFinding {
  code:
    | 'OPTIMAL_DEPOSITION' | 'UNDER_COVERAGE' | 'LOW_DENSITY' | 'RUNOFF_RISK'
    | 'COALESCENCE_ALERT' | 'POOR_UNIFORMITY' | 'DRIFT_RISK_FINE_DROPLETS' | 'HIGH_DISPERSION_COARSE';
  severity: 'ok' | 'warning' | 'critical';
  messagePt: string;
}

export interface SprayEfficiencyDiagnostic {
  protocolId: EquipmentSprayProtocolId;
  actionMode: ProductActionMode;
  status: 'otimo' | 'atencao' | 'critico';
  headlinePt: string;
  targetCoverageRange: readonly [number, number];
  targetDensityMin: number;
  findings: SprayDiagnosticFinding[];
  recommendations: string[];
}

export interface DiagnosticExtraMetrics {
  dmvUm?: number | null;
  coeficienteDispersao?: number | null;
  riscoDerivaPct?: number | null;
}

const ptNum = (v: number, dec = 1) => v.toFixed(dec).replace('.', ',');

export interface SafeSprayProtocolResolved {
  readonly protocolId: EquipmentSprayProtocolId;
  readonly actionMode: ProductActionMode;
  readonly spec: EquipmentSprayProtocolSpec;
  readonly minCoveragePct: number;
  readonly maxCoveragePct: number;
  readonly targetDensityMin: number;
}

/**
 * Helper puro e defensivo: devolve sempre um protocolo e faixa de cobertura/densidade válidos,
 * protegendo contra valores indefinidos, legados ou estados iniciais parciais.
 */
export function getSafeSprayProtocol(
  protocolType?: EquipmentSprayProtocolId | string | null,
  actionMode?: ProductActionMode | string | null
): SafeSprayProtocolResolved {
  const safeProtocolId: EquipmentSprayProtocolId =
    protocolType && Object.prototype.hasOwnProperty.call(EQUIPMENT_SPRAY_PROTOCOLS, protocolType)
      ? (protocolType as EquipmentSprayProtocolId)
      : 'arboreal_airblast';
  const safeActionMode: ProductActionMode =
    actionMode && Object.prototype.hasOwnProperty.call(PRODUCT_ACTION_MODE_LABELS, actionMode)
      ? (actionMode as ProductActionMode)
      : 'contacto';
  const spec = EQUIPMENT_SPRAY_PROTOCOLS[safeProtocolId];
  const [minCoveragePct, maxCoveragePct] = spec.targetCoveragePct;
  const targetDensityMin = spec.targetDensityByMode[safeActionMode] ?? spec.targetDensityByMode.contacto;
  return { protocolId: safeProtocolId, actionMode: safeActionMode, spec, minCoveragePct, maxCoveragePct, targetDensityMin };
}

export function evaluateSprayEfficiencyDiagnostic(
  summary: ApplicationEfficiencySummary,
  protocolId?: EquipmentSprayProtocolId | null,
  actionMode?: ProductActionMode | null,
  extra: DiagnosticExtraMetrics = {}
): SprayEfficiencyDiagnostic {
  const resolved = getSafeSprayProtocol(protocolId, actionMode);
  const proto = resolved.spec;
  const targetDensityMin = resolved.targetDensityMin;
  const [minCov, maxCov] = [resolved.minCoveragePct, resolved.maxCoveragePct];
  const safeProtocolId = resolved.protocolId;
  const safeActionMode = resolved.actionMode;
  const findings: SprayDiagnosticFinding[] = [];
  const recommendations: string[] = [];

  if (summary.saturationAlert || summary.mediaCoberturaPct > 50) {
    findings.push({ code: 'RUNOFF_RISK', severity: 'critical', messagePt: `Saturação severa (${ptNum(summary.mediaCoberturaPct)}%): escorrimento iminente e perda de resolução de gotas.` });
    recommendations.push('Reduza o volume de calda (L/ha) ou aumente a velocidade de avanço.');
  } else if (summary.mediaCoberturaPct > proto.runoffThresholdPct) {
    findings.push({ code: 'RUNOFF_RISK', severity: 'warning', messagePt: `Sobre-molhamento / risco de escorrimento (${ptNum(summary.mediaCoberturaPct)}% > ${proto.runoffThresholdPct}%) para ${proto.shortLabel}.` });
    recommendations.push(safeProtocolId === 'arboreal_airblast' ? 'Reveja o caudal de ar da turbina e ajuste a pressão/calibre dos bicos.' : 'Ajuste o débito ou velocidade de avanço para evitar excesso de deposição.');
  }

  if (summary.coalescenceWarning || summary.mediaCoberturaPct > 20) {
    findings.push({ code: 'COALESCENCE_ALERT', severity: 'warning', messagePt: 'Sobreposição / coalescência (> 20%): densidade de impactos e Dv0,5 podem estar subestimados.' });
  }
  if (summary.mediaCoberturaPct < minCov) {
    findings.push({ code: 'UNDER_COVERAGE', severity: 'warning', messagePt: `Sub-cobertura (${ptNum(summary.mediaCoberturaPct)}% < ${minCov}% alvo para ${proto.shortLabel}): risco de eficácia reduzida no interior da copa.` });
    recommendations.push('Aumente o volume de calda ou verifique a orientação dos bicos e penetração na vegetação.');
  }
  if (summary.mediaDensidadeGotasCm2 < targetDensityMin) {
    findings.push({ code: 'LOW_DENSITY', severity: 'warning', messagePt: `Densidade insuficiente (${summary.mediaDensidadeGotasCm2.toFixed(0)} < ${targetDensityMin} imp/cm² para ação ${PRODUCT_ACTION_MODE_LABELS[safeActionMode]}).` });
    recommendations.push('Selecione bico de espetro ligeiramente mais fino (com controlo de deriva) ou aumente o volume de calda.');
  }
  if (summary.collectorCount >= 2 && summary.cvCoberturaPct > proto.maxCvPct) {
    findings.push({ code: 'POOR_UNIFORMITY', severity: 'warning', messagePt: `Uniformidade fora do alvo (CV ${ptNum(summary.cvCoberturaPct)}% > ${proto.maxCvPct}%): faixa de deposição irregular.` });
    recommendations.push(safeProtocolId === 'uav_drone' ? 'Ajuste a largura de faixa efetiva (swath) e altura de voo para uniformizar o downwash.' : 'Inspecione bicos entupidos/desgastados, altura de barra ou simetria da distribuição.');
  }
  if ((extra.dmvUm != null && extra.dmvUm < 220) || (extra.riscoDerivaPct != null && extra.riscoDerivaPct >= 15)) {
    findings.push({ code: 'DRIFT_RISK_FINE_DROPLETS', severity: 'warning', messagePt: `Espetro fino com risco elevado de deriva (Dv0,5 ${extra.dmvUm ? `${Math.round(extra.dmvUm)} µm` : 'N/D'}${extra.riscoDerivaPct != null ? ` · ${ptNum(extra.riscoDerivaPct)}% < 100 µm` : ''}).` });
    recommendations.push('Reduza a rotação (RPM) / pressão de trabalho ou utilize bicos anti-deriva.');
  }
  if ((extra.dmvUm != null && extra.dmvUm >= 380) || (extra.coeficienteDispersao != null && extra.coeficienteDispersao >= 2.2)) {
    findings.push({ code: 'HIGH_DISPERSION_COARSE', severity: 'warning', messagePt: `Gotas grossas / elevada dispersão do espetro (Dv0,5 ${extra.dmvUm ? `${Math.round(extra.dmvUm)} µm` : 'N/D'}${extra.coeficienteDispersao != null ? ` · r=${ptNum(extra.coeficienteDispersao, 2)}` : ''}).` });
    recommendations.push('Verifique se o calibre do bico é compatível com a cobertura exigida pelo modo de ação.');
  }

  if (findings.length === 0) {
    findings.push({ code: 'OPTIMAL_DEPOSITION', severity: 'ok', messagePt: `Deposição equilibrada para ${proto.shortLabel} (${minCov}–${maxCov}% cobertura e >= ${targetDensityMin} imp/cm²).` });
    recommendations.push('Manter calibração atual e registar o ensaio no relatório de conformidade.');
  }

  const status = findings.some((f) => f.severity === 'critical') ? 'critico' : findings.some((f) => f.severity === 'warning') ? 'atencao' : 'otimo';
  const headlinePt =
    status === 'otimo'
      ? `Aplicação equilibrada (${proto.shortLabel} · ${PRODUCT_ACTION_MODE_LABELS[safeActionMode]})`
      : status === 'critico'
        ? `Atenção crítica: saturação/escorrimento detetado (${proto.shortLabel})`
        : `${findings.filter((f) => f.severity !== 'ok').length} ponto(s) de ajuste identificados (${proto.shortLabel})`;

  return { protocolId: safeProtocolId, actionMode: safeActionMode, status, headlinePt, targetCoverageRange: proto.targetCoveragePct, targetDensityMin, findings, recommendations };
}
