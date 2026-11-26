// src/features/compliance-reports/efficiency-pdf-selection.helper.ts
// Receção compareIds (query + sessionStorage), 3 estilos oficiais PT-PT, vírgula decimal e veredito ISO 16122 (±10%) (<= 145 LOC)

import { ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT } from '../profiles/data/cipp-dgav-2021.ts';
import type { ApplicationEfficiencyTestRecord } from '../application-efficiency/application-efficiency.types.ts';
import { evaluateAirflowAndNozzleCheck } from '../application-efficiency/airflow-and-nozzle-check.helper.ts';
import {
  COMPARE_SESSION_STORAGE_KEY,
  MAX_COMPARED_ASSAYS,
  getAssayDisplayLabel
} from '../application-efficiency/efficiency-comparison.helper.ts';

export type EfficiencyPdfStyleId =
  | 'tecnico_demonstrativo'
  | 'ensaio_avaliacao'
  | 'dossier_conformidade';

export interface EfficiencyPdfStyleDef {
  readonly id: EfficiencyPdfStyleId;
  readonly indexLabel: string;
  readonly title: string;
  readonly audienceTag: string;
  readonly descriptionPt: string;
  readonly fileSlug: string;
}

export const EFFICIENCY_PDF_STYLES: readonly EfficiencyPdfStyleDef[] = [
  {
    id: 'tecnico_demonstrativo',
    indexLabel: 'Estilo 1',
    title: 'Relatório Técnico & Demonstrativo',
    audienceTag: 'Operacional / Regulação de Campo',
    descriptionPt: 'Síntese executiva (1–2 págs.), Antes vs. Depois, quartis e Δ %, desvio ISO 16122 (±10%) e recomendações práticas.',
    fileSlug: 'TECNICO_DEMONSTRATIVO'
  },
  {
    id: 'ensaio_avaliacao',
    indexLabel: 'Estilo 2',
    title: 'Relatório de Ensaio & Avaliação Aprofundada',
    audienceTag: 'Estudo Comparativo / Consultoria Avançada',
    descriptionPt: 'Inclui os 4 gráficos vetoriais (Copa #1–#12, Boxplots, ISO 16122 ±10% e Vento), 6 variáveis granulométricas e análise por modalidade.',
    fileSlug: 'ENSAIO_AVALIACAO'
  },
  {
    id: 'dossier_conformidade',
    indexLabel: 'Estilo 3',
    title: 'Dossier de Conformidade & Referenciais de Qualidade',
    audienceTag: 'GlobalG.A.P., PI, MPB, DGAV, ANAC, CIPP',
    descriptionPt: 'Registo formal auditável 100% offline com parcela, calibração, meteorologia, desvios ±10%, deriva D1E/D1D, assinaturas e selo.',
    fileSlug: 'DOSSIER_CONFORMIDADE'
  }
];

export const getEfficiencyPdfStyleDef = (id: EfficiencyPdfStyleId): EfficiencyPdfStyleDef =>
  EFFICIENCY_PDF_STYLES.find((s) => s.id === id) ?? EFFICIENCY_PDF_STYLES[0];

function sanitizePositiveIds(raw: readonly unknown[], max = MAX_COMPARED_ASSAYS): number[] {
  const out: number[] = [];
  for (const item of raw) {
    const n = typeof item === 'number' ? item : Number(String(item).trim());
    if (Number.isInteger(n) && n > 0 && !out.includes(n)) {
      out.push(n);
      if (out.length >= max) break;
    }
  }
  return out;
}

export interface StorageLike {
  getItem(key: string): string | null;
}

/**
 * Lê `compareIds` da query string (`?compareIds=1,2,3`) com fallback em `sessionStorage`,
 * limitando estritamente a 3 ensaios válidos e sem duplicados.
 */
export function parseCompareIdsFromParams(
  searchParams: URLSearchParams | string | null | undefined,
  storage?: StorageLike | null
): number[] {
  const params = typeof searchParams === 'string'
    ? new URLSearchParams(searchParams)
    : (searchParams ?? new URLSearchParams());
  const fromQuery = params.get('compareIds');
  if (fromQuery) {
    const parsed = sanitizePositiveIds(fromQuery.split(','));
    if (parsed.length > 0) return parsed;
  }

  const rawStorage = storage?.getItem(COMPARE_SESSION_STORAGE_KEY);
  if (!rawStorage) return [];
  try {
    const json = JSON.parse(rawStorage);
    if (Array.isArray(json)) return sanitizePositiveIds(json);
  } catch {
    return sanitizePositiveIds(rawStorage.split(','));
  }
  return [];
}

export function resolveSelectedComparisonAssays(
  allTests: readonly ApplicationEfficiencyTestRecord[],
  selectedIds: readonly number[]
): ApplicationEfficiencyTestRecord[] {
  const byId = new Map<number, ApplicationEfficiencyTestRecord>();
  for (const t of allTests) {
    if (typeof t.id === 'number') byId.set(t.id, t);
  }
  const picked: ApplicationEfficiencyTestRecord[] = [];
  for (const id of selectedIds.slice(0, MAX_COMPARED_ASSAYS)) {
    const found = byId.get(id);
    if (found) picked.push(found);
  }
  return picked;
}

/** Formatação estrita PT-PT com vírgula decimal (ex.: 2,0 m/s, 15,4%, ±10%). */
export function formatPtDecimal(value: number | null | undefined, decimals = 1, unit = ''): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'N/D';
  const num = value.toFixed(decimals).replace('.', ',');
  if (!unit) return num;
  return unit === '%' ? `${num}%` : `${num} ${unit}`;
}

export interface Iso16122Verdict {
  compliant: boolean;
  limitPct: number;
  nonCompliantCount: number;
  headlinePt: string;
  detailsPt: string[];
}

export function evaluateAssaysIso16122Verdict(assays: readonly ApplicationEfficiencyTestRecord[]): Iso16122Verdict {
  const limitPct = ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT;
  let nonCompliantCount = 0;
  let evaluatedCount = 0;
  const detailsPt: string[] = [];

  assays.slice(0, MAX_COMPARED_ASSAYS).forEach((assay, idx) => {
    const label = getAssayDisplayLabel(assay, idx);
    if (!assay.airflowAndNozzleCheck) {
      detailsPt.push(`${label}: sem registo individual de débitos por nível (tolerância normativa ISO 16122: ±${limitPct}%).`);
      return;
    }
    evaluatedCount += 1;
    const ev = evaluateAirflowAndNozzleCheck(assay.airflowAndNozzleCheck);
    nonCompliantCount += ev.nonCompliantCount;
    const airTxt = ev.airVolumeM3H ? ` · Ar ${ev.airVolumeM3H.toLocaleString('pt-PT')} m3/h` : '';
    detailsPt.push(
      ev.allLevelsIso16122Compliant
        ? `${label}: CONFORME ISO 16122 (±${limitPct}%)${airTxt}.`
        : `${label}: NÃO CONFORME ISO 16122 (±${limitPct}%) — ${ev.nonCompliantCount} desvio(s) acima do limite${airTxt}.`
    );
  });

  const compliant = nonCompliantCount === 0;
  const headlinePt = evaluatedCount === 0
    ? `Referência normativa ISO 16122 (±${limitPct}%) — sem medições individuais de débito anexadas.`
    : compliant
      ? `CONFORME ISO 16122 (±${limitPct}%) em todos os níveis de débito verificados.`
      : `ALERTA ISO 16122 (±${limitPct}%): detetados ${nonCompliantCount} desvio(s) de débito/simetria acima da tolerância.`;

  return { compliant, limitPct, nonCompliantCount, headlinePt, detailsPt };
}

export function buildAuditTraceCode(assays: readonly ApplicationEfficiencyTestRecord[], issuedAt: Date): string {
  const yyyy = issuedAt.getFullYear();
  const mm = String(issuedAt.getMonth() + 1).padStart(2, '0');
  const dd = String(issuedAt.getDate()).padStart(2, '0');
  const idTag = assays.slice(0, MAX_COMPARED_ASSAYS).map((a, i) => `E${a.id ?? i + 1}`).join('');
  const checksum = assays.reduce((acc, a, i) => acc + Math.round((a.summary.mediaCoberturaPct || 0) * 10) * (i + 3), 17) % 9973;
  return `DT-EFF-${yyyy}${mm}${dd}-${idTag || 'E0'}-${String(checksum).padStart(4, '0')}`;
}
