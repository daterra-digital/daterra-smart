// src/services/pdf/field-inspection-pdf.sections.ts
// Renderizador hierárquico das Secções 1 a 6 do Relatório PDF de Vistorias de Campo

import { CONTENT_W, MARGIN_X, sanitizeWinAnsi, type PdfLayoutEngine, type TableColumn } from './spray-audit-pdf.layout.ts';
import type { FieldInspectionPdfPayload } from './field-inspection-pdf.types.ts';
import { formatKmlDateTimePt, formatPtDecimalKml } from '../../features/field-inspections/field-inspection-kml.service.ts';
import { formatAreaPt } from '../../features/field-inspections/field-inspection-geo.helper.ts';

const FEATURE_COLUMNS: TableColumn[] = [
  { label: 'Ref.', width: 42 },
  { label: 'Tipo', width: 58 },
  { label: 'Designação', width: 156 },
  { label: 'Parcela', width: 96 },
  { label: 'Coordenadas / Área', width: 167 }
];

const CATEGORIES_LEGEND: ReadonlyArray<readonly [string, string]> = [
  ['Praga / Doença', 'Ocorrências bióticas detetadas na cultura que requerem monitorização ou decisão técnica.'],
  ['Infestante', 'Presença de flora adventícia na linha ou entrelinha com impacto na competição ou operação.'],
  ['WSP', 'Registo fotográfico de Papel Hidrossensível para avaliação visual de cobertura e deposição.'],
  ['Inspeção Geral', 'Verificação rotineira de estado vegetativo, infraestruturas, rega ou bordaduras.']
];

const GEO_LEGEND: ReadonlyArray<readonly [string, string]> = [
  ['Precisão GNSS (± m)', 'Raio estimado de incerteza da posição captada pelo recetor GPS/GNSS do dispositivo.'],
  ['Área Delimitada (ha)', 'Área geodésica calculada por excesso esférico a partir dos vértices marcados no mapa.'],
  ['Exportação KML 2.2', 'Formato geoespacial aberto compatível com QGIS, Google Earth e cadernos de campo digitais.']
];

export async function renderFieldInspectionSections(
  layout: PdfLayoutEngine,
  payload: FieldInspectionPdfPayload
): Promise<void> {
  const { holder, parcel, items, features } = payload;

  // Secção 1 — Titular / Técnico & Identificação (1.1 - 1.8)
  layout.drawSectionTitle('1. TITULAR / TÉCNICO & IDENTIFICAÇÃO');
  layout.drawTwoColRow('1.1 Titular / Técnico', holder.name, '1.2 Exploração / Entidade', holder.companyName);
  layout.drawTwoColRow('1.3 NIF / Entidade', holder.nif, '1.4 E-mail', holder.email);
  layout.drawTwoColRow('1.5 Telefone', holder.phone, '1.6 Localização', holder.locationName);
  layout.drawTwoColRow('1.7 Data / Hora Emissão', payload.issuedAtPt, '1.8 Versão Aplicação', `DATERRA Smart v${payload.appVersion}`);
  layout.y -= 4;

  // Secção 2 — Cultura / Parcela & Resumo da Vistoria (2.1 - 2.8)
  layout.drawSectionTitle('2. CULTURA / PARCELA & RESUMO DA VISTORIA');
  layout.drawTwoColRow('2.1 Parcela', parcel.name, '2.2 Cultura / Espécie', parcel.crop);
  layout.drawTwoColRow('2.3 Casta / Variedade', parcel.variety, '2.4 Área da Parcela', parcel.areaText);
  layout.drawTwoColRow('2.5 Total Vistorias', String(parcel.totalInspections), '2.6 Pins Georreferenciados', String(parcel.totalPins));
  layout.drawTwoColRow('2.7 Áreas Delimitadas', String(parcel.totalAreas), '2.8 Área Delimitada Total', parcel.totalDelimitedAreaText);
  layout.y -= 4;

  // Secção 3 — Registo Detalhado de Ocorrências & Evidências Fotográficas (3.1+)
  layout.drawSectionTitle('3. REGISTO DE OCORRÊNCIAS & EVIDÊNCIAS FOTOGRÁFICAS');
  if (items.length === 0) {
    layout.drawFullRow('3.1 Ocorrências', 'Sem vistorias de campo registadas para o filtro selecionado.');
  } else {
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      layout.ensureSpace(it.photoBytes ? 195 : 68);
      layout.drawSubTitle(`3.${i + 1} ${it.title} (${it.categoryLabel})`);
      layout.drawTwoColRow('Data / Hora', it.capturedAtPt, 'Parcela', it.cropName);
      layout.drawTwoColRow('Coordenadas', it.coordinatesText, 'Precisão GNSS', it.accuracyText);
      if (it.notes) layout.drawFullRow('Observações', it.notes);

      if (it.photoBytes && it.photoBytes.byteLength > 0) {
        try {
          const jpg = await layout.doc.embedJpg(it.photoBytes);
          const maxW = 240, maxH = 145;
          const scale = Math.min(maxW / Math.max(1, jpg.width), maxH / Math.max(1, jpg.height), 1);
          const drawW = jpg.width * scale;
          const drawH = jpg.height * scale;
          layout.ensureSpace(drawH + 14);
          layout.page.drawRectangle({
            x: MARGIN_X, y: layout.y - drawH - 2, width: drawW + 4, height: drawH + 4,
            borderColor: layout.palette.border, borderWidth: 0.6
          });
          layout.page.drawImage(jpg, { x: MARGIN_X + 2, y: layout.y - drawH, width: drawW, height: drawH });
          layout.y -= drawH + 10;
        } catch {
          layout.drawFullRow('Evidência Fotográfica', 'Fotografia não disponível para incorporação direta em formato JPEG.');
        }
      }
      layout.y -= 4;
    }
  }

  // Secção 4 — Pins & Áreas Georreferenciadas (4.1+)
  layout.drawSectionTitle('4. PINS & ÁREAS GEORREFERENCIADAS');
  if (features.length === 0) {
    layout.drawFullRow('4.1 Marcações', 'Sem pins ou áreas delimitadas guardadas para o filtro selecionado.');
  } else {
    const rows = features.map((f, idx) => {
      const detail = f.type === 'area'
        ? `${formatAreaPt(f.areaHectares ?? 0)} (${f.coordinates?.length ?? 0} vért.)`
        : `${formatPtDecimalKml(f.latitude, 5)} N, ${formatPtDecimalKml(f.longitude, 5)} E (${formatKmlDateTimePt(f.createdAt)})`;
      return {
        cells: [`4.${idx + 1}`, f.type === 'area' ? 'Área' : 'Pin', f.name, f.cropName, detail]
      };
    });
    layout.drawZebraTable(FEATURE_COLUMNS, rows);
  }
  layout.y -= 4;

  // Secção 5 — Declaração Técnica & Assinaturas (5.1 - 5.5)
  layout.ensureSpace(108);
  layout.drawSectionTitle('5. DECLARAÇÃO TÉCNICA & ASSINATURAS');
  layout.drawFullRow(
    '5.1 Declaração Técnica',
    'Relatório gerado localmente (offline-first) na plataforma DATERRA Smart como registo técnico georreferenciado de vistorias de campo e evidências fotográficas.'
  );
  layout.y -= 16;
  layout.drawTwoColRow(
    '5.2 Técnico / Aplicador',
    '___________________________________',
    '5.3 Responsável Exploração',
    '___________________________________'
  );
  layout.y -= 4;
  layout.drawTwoColRow('5.4 Data Validação', payload.issuedAtPt, '5.5 Referência Relatório', payload.reportId);
  layout.y -= 4;

  // Secção 6 — Legenda & Enquadramento Técnico (6.1 - 6.2)
  layout.drawSectionTitle('6. LEGENDA & ENQUADRAMENTO TÉCNICO');
  layout.drawSubTitle('6.1 Categorias de Ocorrência');
  for (const [term, desc] of CATEGORIES_LEGEND) layout.drawFullRow(term, desc);
  layout.y -= 4;
  layout.drawSubTitle('6.2 Indicadores Geodésicos & GNSS');
  for (const [term, desc] of GEO_LEGEND) layout.drawFullRow(term, desc);

  // Referência limpa para linting de margem
  void CONTENT_W;
  void sanitizeWinAnsi;
}
