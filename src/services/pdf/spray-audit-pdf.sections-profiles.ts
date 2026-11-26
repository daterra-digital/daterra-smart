// src/services/pdf/spray-audit-pdf.sections-profiles.ts
// Renderizador hierárquico das Secções 1 (Titular), 2 (Cultura/BBCH/LWA/TRV) e 3 (Equipamento/IPP)

import type { PdfLayoutEngine } from './spray-audit-pdf.layout.ts';
import type { SprayAuditPdfPayload } from './spray-audit-pdf.types.ts';

export function renderProfileSections(layout: PdfLayoutEngine, payload: SprayAuditPdfPayload): void {
  const { identification: id, holder, parcel, equipment } = payload;

  // Secção 1 — Titular & Exploração (1.1 - 1.11)
  layout.drawSectionTitle('1. TITULAR DA EXPLORAÇÃO & IDENTIFICAÇÃO');
  layout.drawTwoColRow('1.1 Titular / Aplicador', holder.name, '1.2 Exploração / Entidade', holder.companyName);
  layout.drawTwoColRow('1.3 NIF / Entidade', holder.nif, '1.4 Cartão de Aplicador', holder.applicatorCard);
  layout.drawTwoColRow('1.5 E-mail', holder.email, '1.6 Telefone', holder.phone);
  layout.drawFullRow('1.7 Morada', holder.address);
  layout.drawTwoColRow('1.8 Localização', id.locationName, '1.9 Coordenadas GPS', id.coordinatesText);
  layout.drawTwoColRow('1.10 Data / Hora Emissão', id.issuedAtPt, '1.11 Versão Aplicação', `DATERRA Smart v${id.appVersion}`);
  layout.y -= 4;

  // Secção 2 — Cultura, Parcela & Fenologia (2.1 - 2.16)
  layout.drawSectionTitle('2. CULTURA, PARCELA & FENOLOGIA (BBCH / LWA / TRV)');
  layout.drawTwoColRow('2.1 Parcela', parcel.name, '2.2 Cultura / Espécie', parcel.crop);
  layout.drawTwoColRow('2.3 Casta / Variedade', parcel.variety, '2.4 Campanha', parcel.seasonLabel);
  layout.drawTwoColRow('2.5 Área da Parcela', parcel.areaText, '2.6 Concelho / Freguesia', parcel.municipalityParish);
  layout.drawTwoColRow('2.7 Sistema Condução', parcel.trainingSystem, '2.8 Estado Fenológico', parcel.phenologicalStage);
  layout.drawTwoColRow('2.9 Geometria / Declive', `${parcel.geometry} (${parcel.slopeText})`, '2.10 Entrelinha', parcel.rowDistanceText);
  layout.drawTwoColRow('2.11 Dimensões Copa', parcel.canopyDimsText, '2.12 Parede Foliar (LWA)', parcel.lwaText);
  layout.drawTwoColRow('2.13 Volume Copa (TRV)', parcel.trvText, '2.14 Volume Alvo EPPO', parcel.eppoVolumeText);
  layout.drawTwoColRow('2.15 Dist. Zona Sensível', parcel.sensitiveZoneDistanceText, '2.16 Barreira / Coberto', parcel.barrierOrCoverText);
  layout.y -= 4;

  // Secção 3 — Equipamento, Aerodinâmica 3D & Inspeção IPP (3.1 - 3.12)
  const ippValidadeText = equipment.ippExpiryText === 'Não registada'
    ? equipment.ippStatusLabel
    : `${equipment.ippExpiryText} — ${equipment.ippStatusLabel}`;

  layout.drawSectionTitle('3. EQUIPAMENTO, AERODINÂMICA 3D & INSPEÇÃO IPP');
  layout.drawTwoColRow('3.1 Equipamento', equipment.equipmentName, '3.2 Tipologia', `${equipment.modeLabel} (${equipment.typeLabel})`);
  layout.drawTwoColRow('3.3 Fabricante / Modelo', equipment.manufacturerModel, '3.4 N.º Série / Ano', equipment.serialAndYear);
  layout.drawTwoColRow('3.5 Capacidade Depósito', equipment.tankCapacityText, '3.6 Depósitos Auxiliares', equipment.auxTanksText);
  layout.drawTwoColRow('3.7 Bomba / Filtros', equipment.pumpSummary, '3.8 Comandos / Regulação', equipment.controlsSummary);
  layout.drawTwoColRow('3.9 Manómetro', equipment.manometerSummary, '3.10 Caudal Ar (Cfg/Ótimo)', `${equipment.airflowConfiguredText} / ${equipment.airflowOptimalText}`);
  layout.drawTwoColRow('3.11 Última Inspeção IPP', equipment.ippLastDateText, '3.12 Validade IPP', ippValidadeText);

  if (equipment.isIppExpired) {
    layout.drawBanner(
      `ALERTA LEGAL IPP CADUCADA: A validade da Inspeção Periódica de Pulverizadores expirou em ${equipment.ippExpiryText} (DL n.º 86/2010).`,
      'critical'
    );
  }
  layout.y -= 4;
}
