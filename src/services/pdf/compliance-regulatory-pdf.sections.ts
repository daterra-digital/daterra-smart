// src/services/pdf/compliance-regulatory-pdf.sections.ts
// Renderização PDF por Autoridade (DGAV Operação Cultural, ANAC UAS, Auditorias) + Anexo Analítico Complementar (<= 170 LOC)

import type { PdfLayoutEngine } from './spray-audit-pdf.layout.ts';
import {
  COMPLIANCE_FINALITY_LABELS,
  COMPLIANCE_MOMENT_LABELS
} from '../../features/compliance-reports/compliance-reports.types.ts';
import { renderCippIso16122Section } from './compliance-cipp-pdf.sections.ts';
import type { CompliancePdfInput } from './compliance-pdf.types.ts';

const fmt = (n: number | null | undefined, unit = '', dec = 1): string =>
  typeof n === 'number' && Number.isFinite(n) ? `${n.toFixed(dec).replace('.', ',')}${unit ? ` ${unit}` : ''}` : 'N/D';

export function renderComplianceRegulatorySections(
  layout: PdfLayoutEngine,
  input: CompliancePdfInput
): void {
  const has = (k: (typeof input.selectedSections)[number]) => input.selectedSections.includes(k);
  let idx = 1;

  // Enquadramento institucional
  const isDgav = input.finality === 'dgav_paa_pre' || input.finality === 'dgav_execucao_pos';
  layout.drawBanner(
    isDgav
      ? `Enquadramento DGAV (Operação Cultural · ${COMPLIANCE_MOMENT_LABELS[input.moment]}): ${COMPLIANCE_FINALITY_LABELS[input.finality]}`
      : `Finalidade Regulamentar: ${COMPLIANCE_FINALITY_LABELS[input.finality]} (${input.versionLabel})`,
    input.isDraft ? 'warning' : 'ok'
  );

  if (has('identificacao_entidade')) {
    layout.drawSectionTitle(`${idx++}. Identificação Entidade / NIF & Credenciais`);
    layout.drawTwoColRow('Entidade / Titular', input.holder.entityName, 'NIF', input.holder.nif || 'N/D');
    layout.drawTwoColRow('Cartão Aplicador DGAV', input.holder.cartaoAplicadorNumero || 'N/D', 'Cédula Técnico', input.holder.cedulaTecnicoResponsavel || 'N/D');
    if (input.finality === 'anac_uas' || isDgav) {
      layout.drawTwoColRow('Operador UAS (ANAC)', input.holder.registoOperadorUasAnac || 'N/D', 'Piloto Remoto (ANAC)', input.holder.certificadoPilotoRemotoAnac || 'N/D');
      layout.drawFullRow('Autorização Operador Aéreo (DGAV)', input.holder.autorizacaoOperadorAereoDgav || 'N/D');
    }
  }

  if (has('parcela_cultura') && input.parcel) {
    layout.drawSectionTitle(`${idx++}. Cultura / Parcela & Parcelário iSIP`);
    layout.drawTwoColRow('Parcela', input.parcel.name, 'Cultura / Variedade', [input.parcel.cropType, input.parcel.variety].filter(Boolean).join(' · '));
    layout.drawTwoColRow('N.º Parcelário iSIP', input.parcel.numeroParcelarioIsip || 'N/D', 'Área (ha)', fmt(input.parcel.areaHa, 'ha', 2));
    layout.drawTwoColRow('Localização', input.parcel.locationLabel || 'N/D', 'Rede Natura 2000', input.parcel.redeNatura2000 ? 'Sim (ZPE/ZEC)' : 'Não indicado');
  }

  if (has('equipamento_bicos') && input.equipment) {
    layout.drawSectionTitle(`${idx++}. Equipamento & Bicos`);
    layout.drawTwoColRow('Equipamento', input.equipment.name, 'Tipologia', input.equipment.type);
    layout.drawTwoColRow('Matrícula / N.º Série', input.equipment.serialOrPlate || 'N/D', 'Depósito / MTOM', `${fmt(input.equipment.tankCapacityL, 'L', 0)} · MTOM ${fmt(input.equipment.mtomKg, 'kg', 1)}`);
  }

  if (has('calibracao_eppo')) {
    layout.drawSectionTitle(`${idx++}. Calibração Agronómica (Norma EPPO PP 1/239)`);
    layout.drawTwoColRow('Volume Calibrado', fmt(input.calibration?.volumeCalibradoLHa, 'L/ha', 1), 'Referência EPPO', fmt(input.calibration?.volumeEppoLHa, 'L/ha', 1));
    layout.drawTwoColRow('Pressão / Velocidade', `${fmt(input.calibration?.pressaoBar, 'bar', 1)} · ${fmt(input.calibration?.velocidadeKmh, 'km/h', 1)}`, 'Débito / Bicos', `${fmt(input.calibration?.debitoTotalLMin, 'L/min', 2)} (${input.calibration?.numBicosAtivos ?? 'N/D'} un.)`);
  }

  if (has('meteorologia_ird')) {
    layout.drawSectionTitle(`${idx++}. Previsão Meteorológica & IRD (Pulverização & Deriva)`);
    layout.drawTwoColRow('Localidade', input.meteorology?.locationLabel || input.parcel?.locationLabel || 'N/D', 'Índice IRD', input.meteorology?.irdSummary || 'Validado localmente');
    layout.drawTwoColRow('Vento / Temp.', `${fmt(input.meteorology?.windKmh, 'km/h', 1)} · ${fmt(input.meteorology?.temperatureC, 'C', 1)}`, 'Humidade / Delta T', `${fmt(input.meteorology?.humidityPct, '%', 0)} · ${fmt(input.meteorology?.deltaT, 'C', 1)}`);
  }

  if (has('monitorizacao_cultura')) {
    layout.drawSectionTitle(`${idx++}. Monitorização da Cultura`);
    layout.drawTwoColRow('Registos GNSS / Fotos', String(input.inspectionsCount ?? 0), 'Áreas / Pins Mapa', String(input.mapAreasCount ?? 0));
  }

  if (has('diagnostico_fatores')) {
    layout.drawSectionTitle(`${idx++}. Diagnóstico Fitossanitário & Fatores de Produção`);
    layout.drawFullRow('Diagnóstico', input.diagnosisSummaryText || 'Sem rascunho de diagnóstico associado.');
    layout.drawFullRow('Fatores de Produção', input.productionInputsSummary?.length ? input.productionInputsSummary.join(' | ') : 'Nenhum fator de produção registado.');
  }

  if (has('limites_operacionais')) {
    layout.drawSectionTitle(`${idx++}. Limites Operacionais (ETRS89 / PT-TM06 · EPSG:3763)`);
    layout.drawFullRow('Delimitação Geoespacial', `${input.mapAreasCount ?? 0} polígono(s) operacional(ais) em sistema métrico EPSG:3763.`);
  }

  if (has('eficiencia_aplicacao')) {
    layout.drawSectionTitle(`${idx++}. Controlo de Eficiência da Aplicação`);
    layout.drawFullRow('Síntese de Deposição', input.efficiencySummaryText || 'Sem ensaio de coletores associado.');
    if (input.efficiencyDiagnosticText) layout.drawFullRow('Diagnóstico por Protocolo', input.efficiencyDiagnosticText);
  }

  if (has('checklist_iso16122')) {
    renderCippIso16122Section(layout, input, idx++);
  }

  if (input.includeAnalyticalAnnex) {
    layout.addPage(false);
    layout.drawSectionTitle(`ANEXO ANALÍTICO COMPLEMENTAR — ${input.reportRef}`);
    layout.drawBanner('Anexo técnico complementar: índices EPPO (LWA/TRV), condições IRD, evidências de Monitorização da Cultura, Limites Operacionais EPSG:3763 e indicadores estatísticos de Eficiência.', 'ok');
    layout.drawTwoColRow('LWA (Parede Foliar)', fmt(input.parcel?.lwaM2Ha, 'm2/ha', 0), 'TRV (Volume Copa)', fmt(input.parcel?.trvM3Ha, 'm3/ha', 0));
    layout.drawTwoColRow('Evidências Fotográficas', `${input.inspectionsCount ?? 0} registo(s)`, 'Polígonos EPSG:3763', `${input.mapAreasCount ?? 0} área(s)`);
    layout.drawFullRow('Análise de Eficiência', input.efficiencySummaryText || 'Sem ensaio de deposição registado.');
    if (input.efficiencyDiagnosticText) layout.drawFullRow('Diagnóstico Protocolo', input.efficiencyDiagnosticText);
    if (input.efficiencyDetail?.granulometryLinePt) layout.drawFullRow('Granulometria (Dv10/Dv50/Dv90)', input.efficiencyDetail.granulometryLinePt);
    if (input.efficiencyDetail?.symmetryLinePt) layout.drawFullRow('Simetria Esq./Dir. & Copa', input.efficiencyDetail.symmetryLinePt);
    if (input.efficiencyDetail?.nozzlePriorLinePt) layout.drawFullRow('Referência de Bicos', input.efficiencyDetail.nozzlePriorLinePt);
    if (input.efficiencyDetail?.uavFlightLinePt) layout.drawFullRow('Telemetria & Voo UAV', input.efficiencyDetail.uavFlightLinePt);
    if (input.efficiencyDetail?.positionRowsPt?.length) {
      layout.drawSubTitle('Síntese por Posição do Esquema 2D (01..12)');
      for (const row of input.efficiencyDetail.positionRowsPt) {
        layout.drawFullRow('Posição', row);
      }
    }
  }

  if (input.revisionNotes) {
    layout.drawSubTitle(`Notas de Retificação (${input.versionLabel})`);
    layout.drawFullRow('Observações', input.revisionNotes);
  }

  layout.drawSubTitle('Integridade & Rastreabilidade (Identity Lock)');
  layout.drawTwoColRow('Referência / Versão', `${input.reportRef} (${input.versionLabel})`, 'NIF Bloqueado', input.identityLock.nif || 'Rascunho');
  layout.drawFullRow('Selo SHA-256', input.isDraft ? 'RASCUNHO — SEM SELO OFICIAL' : (input.hashSha256 || 'N/D'));
}
