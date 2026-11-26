// src/services/pdf/compliance-cipp-pdf.sections.ts
// Secção PDF oficial Checklist ISO 16122 / Boletim Técnico DGAV 2021 (Anexos 1, 2 e 3) (<= 115 LOC)

import type { PdfLayoutEngine, TableColumn } from './spray-audit-pdf.layout.ts';
import {
  resolveCippAnnexForEquipmentType,
  type CippChecklistItem,
  type CippDefectStatus
} from '../../features/profiles/data/cipp-dgav-2021.ts';
import type { CompliancePdfInput } from './compliance-pdf.types.ts';

const CIPP_COLUMNS: TableColumn[] = [
  { label: 'Cod.', width: 32 },
  { label: 'Requisito / Tolerancia (ISO 16122 / DGAV 2021)', width: 287 },
  { label: 'Nenhum', width: 50 },
  { label: 'Pequeno', width: 50 },
  { label: 'Grave', width: 50 },
  { label: 'Reparado', width: 50 }
];

function formatCell(
  item: CippChecklistItem,
  columnState: CippDefectStatus,
  recorded?: CippDefectStatus
): string {
  if (!item.allowedStates.includes(columnState)) return '---';
  if (recorded === columnState) return '[X]';
  return '[ ]';
}

/**
 * Renderiza integralmente o Anexo oficial DGAV 2021 (Anexo 1: 12 rubricas, Anexo 2: 12 rubricas,
 * ou Anexo 3: 11 rubricas) respeitando rigorosamente as células bloqueadas por severidade.
 */
export function renderCippIso16122Section(
  layout: PdfLayoutEngine,
  input: CompliancePdfInput,
  sectionIndex: number
): void {
  const annex = resolveCippAnnexForEquipmentType(input.equipment?.type);
  layout.drawSectionTitle(`${sectionIndex}. Checklist ISO 16122 — ${annex.title}`);
  layout.drawFullRow('Referencial Legal', annex.legalReference);

  if (input.equipment) {
    layout.drawTwoColRow(
      'N.o Selo CIPP',
      input.equipment.cippSeloNumero || 'Por registar',
      'Entidade / Validade',
      [input.equipment.cippEntidade, input.equipment.cippValidade].filter(Boolean).join(' | ') || 'N/D'
    );
  }

  layout.drawBanner(
    'Legenda: [X] Estado verificado | [ ] Aplicavel | --- Severidade regulamentarmente nao aplicavel (Boletim DGAV 2021).',
    'ok'
  );

  for (const rubric of annex.rubrics) {
    layout.drawSubTitle(rubric.title);
    const rows = rubric.items.map((item) => {
      const recorded = input.cippItemStates?.[item.code];
      const desc = item.tolerance ? `${item.label} (${item.tolerance})` : item.label;
      return {
        cells: [
          item.code,
          desc,
          formatCell(item, 'nenhum', recorded),
          formatCell(item, 'pequeno', recorded),
          formatCell(item, 'grave', recorded),
          formatCell(item, 'reparado', recorded)
        ],
        highlight: recorded === 'grave'
      };
    });
    layout.drawZebraTable(CIPP_COLUMNS, rows);
  }
}
