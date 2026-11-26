// src/lib/__tests__/etapa-6d-pdf-reports.test.ts
// Validação Etapa 6D: compareIds (query + sessionStorage), 3 Estilos PDF-lib (%PDF-, 1 e 3 ensaios), vírgula PT-PT, ISO 16122 (±10%) e governança (<= 180 LOC)

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { ApplicationEfficiencyCollector, ApplicationEfficiencyTestRecord } from '../../features/application-efficiency/application-efficiency.types.ts';
import { COMPARE_SESSION_STORAGE_KEY } from '../../features/application-efficiency/efficiency-comparison.helper.ts';
import {
  EFFICIENCY_PDF_STYLES,
  evaluateAssaysIso16122Verdict,
  formatPtDecimal,
  parseCompareIdsFromParams,
  resolveSelectedComparisonAssays
} from '../../features/compliance-reports/efficiency-pdf-selection.helper.ts';
import { generateEfficiencyComparisonPdfBytes } from '../../services/pdf/efficiency-report/efficiency-pdf-builder.generator.ts';

const ROOT = path.resolve(process.cwd());

function makeCollector(index: number, factor: number, isDrift = false): ApplicationEfficiencyCollector {
  return {
    index,
    positionCode: isDrift ? (index === 13 ? 'D1E' : 'D1D') : String(index).padStart(2, '0'),
    label: `#${index}`,
    analyzed: true,
    coberturaPct: Math.round((12 + index * 1.8) * factor * 10) / 10,
    densidadeGotasCm2: Math.round((95 + index * 12) * factor),
    dmvUm: Math.round((185 + index * 4) * factor),
    volumeDepositadoLHa: Math.round((45 + index * 3.5) * factor * 10) / 10,
    riscoDerivaPct: Math.round((7 + (index % 3)) * factor * 10) / 10,
    amplitudeRelativa: Math.round((0.85 + index * 0.015) * factor * 100) / 100
  };
}

function makeAssay(id: number, title: string, factor: number, leftTopFlow = 1.04): ApplicationEfficiencyTestRecord {
  const collectors = [
    ...Array.from({ length: 12 }, (_, i) => makeCollector(i + 1, factor)),
    makeCollector(13, factor * 0.2, true),
    makeCollector(14, factor * 0.15, true)
  ];
  return {
    id, uid: 'u-1', createdAt: `2026-06-12T0${7 + id}:15:00Z`,
    dataEnsaio: '2026-06-12', subBlockCode: `MOD ${id}`,
    assayTitle: title, cropName: 'Olival Intensivo', schemeMode: 'vertical_12',
    liquidoEnsaiado: 'agua_limpa',
    meteorologia: { temperaturaC: 21.4, humidadeRelativaPct: 62, ventoKmh: 7.2 },
    origemLeitura: 'analise_otica_daterra', marcaColetor: 'Coletor Hidrossensível (WSP)',
    loteDentroValidade: true, posicaoAlvo: 'copa_media',
    technicalConclusionsPt: `Modalidade ${id} validada com redução de deriva em D1E/D1D.`,
    collectors,
    airflowAndNozzleCheck: {
      ptoRpm: id === 1 ? 540 : 460,
      airVelocityOutletMs: id === 1 ? 27.5 : 21.5,
      airVelocityCanopyMs: 3.2,
      outletAreaM2: 0.42,
      levelFlows: [
        { levelLabel: 'Terço Superior', nominalFlowLMin: 1.0, leftMeasuredLMin: leftTopFlow, rightMeasuredLMin: 0.99 },
        { levelLabel: 'Terço Médio', nominalFlowLMin: 1.0, leftMeasuredLMin: 1.01, rightMeasuredLMin: 1.0 },
        { levelLabel: 'Terço Inferior', nominalFlowLMin: 1.0, leftMeasuredLMin: 0.97, rightMeasuredLMin: 0.98 }
      ]
    },
    summary: {
      collectorCount: 12, mediaCoberturaPct: Math.round(22.4 * factor * 10) / 10, desvioPadraoCoberturaPct: 3.4, cvCoberturaPct: 15.2,
      mediaDensidadeGotasCm2: Math.round(168 * factor), desvioPadraoDensidadeGotasCm2: 18, cvDensidadeGotasCm2: 11.4,
      coalescenceWarning: false, saturationAlert: false, sprayers101Flags: []
    }
  };
}

test('Etapa 6D: parseCompareIdsFromParams lê query, usa fallback sessionStorage e limita a 3 ensaios', () => {
  const mem = new Map<string, string>([[COMPARE_SESSION_STORAGE_KEY, JSON.stringify([9, 10, 11, 12])]]);
  const storage = { getItem: (k: string) => mem.get(k) ?? null };

  assert.deepEqual(parseCompareIdsFromParams('?tab=relatorios&compareIds=5,2,5,8,99', storage), [5, 2, 8]);
  assert.deepEqual(parseCompareIdsFromParams('?tab=relatorios', storage), [9, 10, 11]);
  assert.deepEqual(parseCompareIdsFromParams('?tab=relatorios&compareIds=abc,-1,0', null), []);

  const all = [makeAssay(2, 'E2', 1.1), makeAssay(5, 'E1', 1.0), makeAssay(8, 'E3', 0.95)];
  const resolved = resolveSelectedComparisonAssays(all, [5, 2, 8]);
  assert.deepEqual(resolved.map((a) => a.id), [5, 2, 8]);
});

test('Etapa 6D: formatação PT-PT com vírgula decimal, nomes exatos dos 3 estilos e veredito ISO 16122 (±10%)', () => {
  assert.equal(formatPtDecimal(2.0, 1, 'm/s'), '2,0 m/s');
  assert.equal(formatPtDecimal(15.4, 1, '%'), '15,4%');
  assert.equal(formatPtDecimal(null, 1, '%'), 'N/D');

  assert.deepEqual(EFFICIENCY_PDF_STYLES.map((s) => s.title), [
    'Relatório Técnico & Demonstrativo',
    'Relatório de Ensaio & Avaliação Aprofundada',
    'Dossier de Conformidade & Referenciais de Qualidade'
  ]);

  const okVerdict = evaluateAssaysIso16122Verdict([makeAssay(1, 'E1', 1.0, 1.05)]);
  assert.equal(okVerdict.compliant, true);
  assert.equal(okVerdict.limitPct, 10);
  assert.ok(okVerdict.headlinePt.includes('±10%'));

  const failVerdict = evaluateAssaysIso16122Verdict([makeAssay(1, 'E1', 1.0, 1.14)]);
  assert.equal(failVerdict.compliant, false);
  assert.ok(failVerdict.nonCompliantCount >= 1);
  assert.ok(failVerdict.headlinePt.includes('±10%'));
});

test('Etapa 6D: geração PDF binária (%PDF-) 100% offline nos 3 estilos (1 ensaio e 3 ensaios)', async () => {
  const assays3 = [
    makeAssay(1, 'Ensaio 1 — TDF 540 RPM', 1.0, 1.13),
    makeAssay(2, 'Ensaio 2 — TDF 460 RPM', 1.18, 1.03),
    makeAssay(3, 'MOD 3 — Redução 25% Calda', 0.94, 0.98)
  ];

  for (const styleDef of EFFICIENCY_PDF_STYLES) {
    for (const subset of [[assays3[0]], assays3]) {
      const out = await generateEfficiencyComparisonPdfBytes({
        style: styleDef.id,
        metricId: 'coberturaPct',
        issuedAt: new Date('2026-06-12T10:30:00Z'),
        entityName: 'Quinta da Encosta, Lda.',
        nif: '501234567',
        parcelName: 'Olival Intensivo (14,5 ha)',
        equipmentName: 'Atomizador 2000L',
        calibrationSummary: '620 L/ha · 10,0 bar · 6,0 km/h',
        assays: subset
      });
      const header = Buffer.from(out.bytes.slice(0, 5)).toString('ascii');
      assert.equal(header, '%PDF-', `Cabeçalho %PDF- inválido em ${styleDef.id} (${subset.length} ensaios)`);
      assert.ok(out.bytes.byteLength > 2000, `PDF demasiado pequeno em ${styleDef.id}`);
      assert.equal(out.assayCount, subset.length);
      assert.ok(out.traceCode.startsWith('DT-EFF-20260612-'));
      if (styleDef.id === 'ensaio_avaliacao') {
        assert.ok(out.pageCount >= 2, 'Estilo 2 deve incluir página vetorial comparativa');
      }
    }
  }
});

test('Etapa 6D: governança <= 200 LOC, UTF-8 sem BOM, Solar Light Mode, PT-PT e zero select/date nativos', () => {
  const files = [
    'src/features/compliance-reports/efficiency-pdf-selection.helper.ts',
    'src/features/compliance-reports/EfficiencyComparisonPdfCard.tsx',
    'src/features/compliance-reports/ComplianceReportsSection.tsx',
    'src/services/pdf/efficiency-report/efficiency-pdf-charts.vector.ts',
    'src/services/pdf/efficiency-report/efficiency-pdf-styles.templates.ts',
    'src/services/pdf/efficiency-report/efficiency-pdf-builder.generator.ts',
    'src/lib/__tests__/etapa-6d-pdf-reports.test.ts'
  ];
  const forbidden = ['dark:', 'científico', 'dossel', 'Dossiê', 'Relative Span', 'YOLO', 'Ultralytics', 'Roboflow', 'DropScan', 'DropScope', 'SnapCard', 'Insumos', '<select', 'type="date"'];
  for (const rel of files) {
    const buf = fs.readFileSync(path.join(ROOT, rel));
    assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `BOM detetado em ${rel}`);
    const content = buf.toString('utf8');
    const lines = content.split(/\r?\n/).length;
    assert.ok(lines <= 200, `${rel} excede 200 LOC (${lines})`);
    if (!rel.endsWith('.test.ts')) {
      for (const word of forbidden) {
        assert.ok(!content.toLowerCase().includes(word.toLowerCase()), `Termo/padrão proibido "${word}" em ${rel}`);
      }
    }
  }
});
