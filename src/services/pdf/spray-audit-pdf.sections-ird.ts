// src/services/pdf/spray-audit-pdf.sections-ird.ts
// Renderizador hierárquico das Secções 6 (Meteorologia, IRD 0-200%, Gráfico 6.11 & Alertas 6.12) e 7 (Assinaturas)

import type { PdfLayoutEngine } from './spray-audit-pdf.layout.ts';
import type { SprayAuditPdfPayload } from './spray-audit-pdf.types.ts';
import { drawIrdHourlyChart } from './spray-audit-pdf.charts.ts';

export function renderIrdAndSignatureSections(layout: PdfLayoutEngine, payload: SprayAuditPdfPayload): void {
  const { meteoAndIrd: m, ppp, identification: id } = payload;

  // Secção 6 — Meteorologia, IRD (0-200%), Gráfico 6.11 & Alertas 6.12
  layout.drawSectionTitle('6. METEOROLOGIA, IRD (0-200%) & ALERTAS OPERACIONAIS');
  layout.drawTwoColRow('6.1 Índice IRD', m.irdValueText, '6.2 Estado Operacional', m.operationalState);
  layout.drawTwoColRow('6.3 Limiar IRD Parcela', m.acceptableLimitText, '6.4 Direção do Vento', m.windDirectionText);
  layout.drawTwoColRow('6.5 Vento', `${m.windKmhText} (${m.windMsText})`, '6.6 Rajada', m.gustsText);
  layout.drawTwoColRow('6.7 Temperatura', m.temperatureText, '6.8 Humidade Relativa', m.humidityText);
  layout.drawTwoColRow('6.9 Delta T', m.deltaTText, '6.10 Precipitação', m.precipitationText);

  if (m.whatIfMitigations.length > 0) {
    layout.drawFullRow('Mitigações What-If', m.whatIfMitigations.join(' | '));
  }

  // 6.11 Gráfico vetorial de evolução horária IRD (0-200%)
  drawIrdHourlyChart(layout, m.hourlySeries, m.acceptableLimitPct);

  // 6.12 Alertas Operacionais & Legais
  layout.drawSubTitle('6.12 Alertas Operacionais & Legais');
  const hasAnyAlert = Boolean(m.uavLegalBlockText || m.washOffBlockText || m.deltaTAlertText || m.operationalAlerts.length > 0);
  if (!hasAnyAlert) {
    layout.drawBanner('Sem alertas operacionais ou legais ativos para o momento selecionado.', 'ok');
  } else {
    if (m.uavLegalBlockText) layout.drawBanner(m.uavLegalBlockText, 'critical');
    if (m.washOffBlockText) layout.drawBanner(m.washOffBlockText, 'critical');
    if (m.deltaTAlertText) layout.drawBanner(m.deltaTAlertText, 'warning');
    for (const alert of m.operationalAlerts) {
      layout.drawBanner(`ALERTA OPERACIONAL: ${alert}`, 'warning');
    }
  }

  // Bloco opcional de Produto / PPP (quando fornecido)
  if (ppp) {
    layout.y -= 2;
    layout.drawSubTitle('6.13 Produto Fitofarmacêutico / Bioproteção (Opcional)');
    layout.drawTwoColRow('Categoria', ppp.categoryLabel, 'Nome Comercial', ppp.commercialName);
    layout.drawTwoColRow('Empresa Distribuidora', ppp.distributorCompany, 'AV / APV', ppp.avApv);
    layout.drawTwoColRow('Detentora Autoriz.', ppp.authorizationHolder, 'FRAC / IRAC / HRAC', ppp.resistanceGroup);
    layout.drawTwoColRow('Inimigo Cultural', ppp.targetPest, 'Dose Autorizada', ppp.authorizedDose);
    layout.drawTwoColRow('Volume de Calda', ppp.sprayVolume, 'Intervalo Segurança', ppp.safetyInterval);
  }
  layout.y -= 4;

  // Secção 7 — Assinaturas & Validação (7.1 - 7.5)
  layout.ensureSpace(104);
  layout.drawSectionTitle('7. ASSINATURAS & VALIDAÇÃO');
  layout.drawFullRow(
    '7.1 Declaração Técnica',
    'Documento gerado localmente (offline-first) na plataforma DATERRA Smart como registo técnico de apoio à decisão de pré-aplicação, calibração e gestão de risco de deriva.'
  );
  layout.y -= 16;
  layout.drawTwoColRow(
    '7.2 Aplicador',
    '___________________________________',
    '7.3 Técnico Responsável',
    '___________________________________'
  );
  layout.y -= 4;
  layout.drawTwoColRow('7.4 Data Validação', id.issuedAtPt, '7.5 Referência Relatório', id.reportId);
  layout.y -= 4;
}
