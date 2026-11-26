// src/services/pdf/spray-audit-pdf.sections-nozzles.ts
// Renderizador hierárquico das Secções 4 (Bicos + Gráfico 4.7 + Tabela 4.8) e 5 (Calibração 5.1-5.12)

import type { PdfLayoutEngine, TableColumn } from './spray-audit-pdf.layout.ts';
import type { SprayAuditPdfPayload } from './spray-audit-pdf.types.ts';
import { drawNozzleDistributionChart } from './spray-audit-pdf.charts.ts';

const NOZZLE_TABLE_COLUMNS: TableColumn[] = [
  { label: 'Pos.', width: 52 },
  { label: 'Lado', width: 64 },
  { label: 'Modelo / Ângulo / Cor', width: 174 },
  { label: 'Estado', width: 52 },
  { label: 'Tab. (L/m)', width: 58 },
  { label: 'Real (L/m)', width: 58 },
  { label: 'Desvio %', width: 61 }
];

export function renderNozzleAndCalibrationSections(layout: PdfLayoutEngine, payload: SprayAuditPdfPayload): void {
  const { nozzles, calibration } = payload;

  // Secção 4 — Configuração de Bicos (4.1 - 4.8)
  layout.drawSectionTitle('4. CONFIGURAÇÃO DE BICOS & VERIFICAÇÃO DE DÉBITOS');
  layout.drawTwoColRow('4.1 Perfil de Bicos', nozzles.profileName, '4.2 Pressão Base', nozzles.basePressureText);
  layout.drawTwoColRow('4.3 Bicos Ativos / Total', nozzles.activeTotalText, '4.4 Débito Total', nozzles.totalFlowText);
  layout.drawTwoColRow('4.5 Débito Esq. vs. Dir.', nozzles.leftRightFlowText, '4.6 Desvio Simetria', nozzles.symmetryText);

  if (nozzles.isSymmetryOutOfTolerance) {
    layout.drawBanner(
      `DESVIO DE SIMETRIA (${nozzles.symmetryText}): Excede tolerância máxima recomendada de 10% entre lado esquerdo e direito.`,
      'critical'
    );
  }

  // 4.7 Gráfico vetorial de distribuição de débitos
  drawNozzleDistributionChart(layout, nozzles.slots);

  // 4.8 Tabela detalhada bico a bico
  layout.drawSubTitle('4.8 Tabela Detalhada Bico a Bico');
  if (nozzles.slots.length > 0) {
    const rows = nozzles.slots.map((s) => ({
      highlight: s.isOutOfTolerance,
      cells: [s.position, s.side, s.modelAngleColor, s.statusLabel, s.tabulatedText, s.measuredText, s.deviationText]
    }));
    layout.drawZebraTable(NOZZLE_TABLE_COLUMNS, rows);
  } else {
    layout.drawFullRow('4.8 Detalhe', 'Sem perfil detalhado bico a bico associado (modo referência).');
  }
  layout.y -= 4;

  // Secção 5 — Calibração Agronómica (5.1 - 5.12)
  layout.drawSectionTitle('5. CALIBRAÇÃO AGRONÓMICA, TRANSMISSÃO & SELO SHA-256');
  layout.drawFullRow('5.1 Ficha Calibração', calibration.name);
  layout.drawTwoColRow('5.2 Velocidade Avanço', calibration.speedText, '5.3 Pressão Trabalho', calibration.pressureText);
  layout.drawTwoColRow('5.4 Caudal de Ar', calibration.airflowText, '5.5 Entrelinha / Faixa', calibration.rowDistanceText);
  layout.drawTwoColRow('5.6 Transmissão / TDF', calibration.transmissionText, '5.8 Depósitos / Parcela', calibration.tanksPerParcelText);
  layout.drawFullRow('5.7 Volume Aplicado', calibration.volumeVsEppoText);
  layout.drawTwoColRow('5.9 Autonomia / Depósito', calibration.autonomyHaPerTankText, '5.10 Retenção na Copa', calibration.canopyRetentionText);
  layout.drawFullRow('5.11 Bico / SDRT', nozzles.nozzleOrSdrt);
  layout.drawFullRow('5.12 Selo SHA-256', calibration.sha256Seal);
  layout.y -= 4;
}
