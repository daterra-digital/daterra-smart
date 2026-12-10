// src/lib/__tests__/batch-and-nozzle-priors.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  mapBatchFilesToPositions,
  parseBatchCollectorFilename
} from '../../features/application-efficiency/batch-filename-parser.helper.ts';
import {
  VERTICAL_12_SLOTS,
  buildHorizontalSlots,
  classifyDropletSizePt,
  computeVerticalSymmetrySummary
} from '../../features/application-efficiency/target-scheme.positions.ts';
import {
  compareMeasuredVsNozzlePrior,
  computeNozzleHydraulicPrior,
  resolveNozzleReferenceFromProfile
} from '../../features/application-efficiency/nozzle-hydraulic-priors.helper.ts';
import { segmentDropletsFromRgba } from '../../features/application-efficiency/optical/optical-droplet-segmentation.engine.ts';
import { buildCompliancePdfInput } from '../../features/compliance-reports/compliance-pdf-builder.helper.ts';
import { generateCompliancePdfBytes } from '../../services/pdf/compliance-pdf.generator.ts';
import type { NozzleProfile } from '../../schemas/nozzle-profile.schema.ts';

function buildWspWithScratchRgba(width: number, height: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  const spots = [
    { cx: 90, cy: 60, r: 6 },
    { cx: 160, cy: 65, r: 6 },
    { cx: 230, cy: 70, r: 6 },
    { cx: 300, cy: 65, r: 6 }
  ];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const inSpot = spots.some((s) => Math.hypot(x - s.cx, y - s.cy) <= s.r);
      // Risco linear comprido e fino (artefacto de arame / folha) no fundo do cartão
      const inScratch = y >= 132 && y <= 134 && x >= 40 && x <= 320;
      if (inSpot || inScratch) {
        rgba[i] = 15; rgba[i + 1] = 40; rgba[i + 2] = 170; rgba[i + 3] = 255;
      } else {
        rgba[i] = 248; rgba[i + 1] = 230; rgba[i + 2] = 60; rgba[i + 3] = 255;
      }
    }
  }
  return rgba;
}

describe('Etapa 5B — Esquema 2D, Importação em Lote, Priors de Bicos & Granulometria PT-PT', () => {
  it('1. Parser de lote extrai data AAAA-MM-DD e posição 01..12 e calcula simetria Esq./Dir.', () => {
    const p1 = parseBatchCollectorFilename('2026-11-26_01.png');
    assert.equal(p1.dateIso, '2026-11-26');
    assert.equal(p1.positionCode, '01');
    assert.equal(p1.positionIndex, 1);

    const p12 = parseBatchCollectorFilename('2026-11-26_12.webp');
    assert.equal(p12.positionIndex, 12);
    assert.equal(parseBatchCollectorFilename('ensaio_07.jpg').positionCode, '07');

    const mapped = mapBatchFilesToPositions([
      { name: '2026-11-26_07.png' },
      { name: '2026-11-26_01.png' },
      { name: 'sem_numero.jpg' }
    ]);
    assert.equal(mapped[0].assignedIndex, 7);
    assert.equal(mapped[1].assignedIndex, 1);
    assert.equal(mapped[2].assignedIndex, 2);

    assert.equal(VERTICAL_12_SLOTS.length, 12);
    assert.equal(buildHorizontalSlots(6).length, 6);
    assert.equal(classifyDropletSizePt(120), 'Muito Fina');
    assert.equal(classifyDropletSizePt(280), 'Média');
    assert.equal(classifyDropletSizePt(480), 'Muito Grossa');

    const sym = computeVerticalSymmetrySummary([
      { index: 1, label: '#1', coberturaPct: 16, densidadeGotasCm2: 60, analyzed: true },
      { index: 4, label: '#4', coberturaPct: 8, densidadeGotasCm2: 35, analyzed: true },
      { index: 7, label: '#7', coberturaPct: 14, densidadeGotasCm2: 55, analyzed: true },
      { index: 10, label: '#10', coberturaPct: 10, densidadeGotasCm2: 40, analyzed: true }
    ]);
    assert.equal(sym.leftAvgCovPct, 12);
    assert.equal(sym.rightAvgCovPct, 12);
    assert.equal(sym.exteriorAvgCovPct, 15);
    assert.equal(sym.interiorAvgCovPct, 9);
    assert.equal(sym.penetrationRatioPct, 60);
  });

  it('2. Priors hidráulicos Albuz ATR ajustam Dv50 por pressão/ventilador e filtro rejeita riscos lineares', () => {
    const profile: NozzleProfile = {
      id: '11111111-1111-4111-8111-111111111111', name: 'Albuz ATR Amarelo', equipmentType: '3D_AXIAL',
      referencePressureBar: 10, totalActiveFlowLMin: 14.5, activeSlotsCount: 12, totalSlotsCount: 12,
      slots: [{
        slotIndex: 0, slotLabel: 'Pos. 1', isActive: true, nozzleId: 'atr-amarelo',
        brand: 'Albuz', model: 'ATR', color: 'Amarelo', referencePressureBar: 10,
        nominalFlowLMin: 1.2, flowAtPressureLMin: 1.2
      }],
      updatedAt: '2026-11-26T00:00:00Z'
    };
    const ref = resolveNozzleReferenceFromProfile(profile);
    assert.equal(ref.dv50Um, 155);

    const prior = computeNozzleHydraulicPrior(ref, 12, true);
    assert.ok(prior.expectedDv50Um < ref.dv50Um, 'Pressão superior + ventilador deve reduzir Dv50 esperado');
    assert.equal(prior.watershedRadiusScale, 0.78);
    const cmp = compareMeasuredVsNozzlePrior(prior.expectedDv50Um, prior);
    assert.ok(cmp?.labelPt.includes('Alinhado com o bico'));
    assert.ok(cmp?.labelPt.includes('%'));

    const rgba = buildWspWithScratchRgba(380, 180);
    const res = segmentDropletsFromRgba({
      rgba, widthPx: 380, heightPx: 180, cardPreset: '76x26',
      testedLiquid: 'agua_limpa', nozzlePrior: prior, humidadeRelativaPct: 65
    });
    assert.ok(res.filteredArtifactsCount >= 1, `Risco linear devia ser filtrado (obtido ${res.filteredArtifactsCount})`);
    assert.equal(res.lowResolutionWarning, true, '380px / 76mm = 5 px/mm < 14 px/mm deve emitir aviso');
    assert.ok(res.dropletCount >= 4 && res.dropletCount <= 6);
    assert.ok(res.dmvUm !== null && res.dmvUm < 1200, 'Risco linear não pode contaminar Dv50');
  });

  it('3. Anexo Analítico PDF inclui síntese 01..12, Dv10/Dv50/Dv90, Amplitude Relativa e Simetria', async () => {
    const input = buildCompliancePdfInput({
      reportRef: 'DT-2026-5B01', issuedAt: new Date('2026-11-26T10:00:00Z'), isDraft: false,
      versionLabel: 'Original', hashSha256: 'abc123', finality: 'globalgap',
      identityLock: { nif: '501234567', entityName: 'Quinta Teste', cropId: '1', parcelarioIsip: '', equipmentId: 'eq1', serialOrPlate: 'AT-01', finality: 'globalgap' },
      selectedSections: ['identificacao_entidade', 'eficiencia_aplicacao'], includeAnalyticalAnnex: true,
      customBrandingEnabled: false, profile: { company_name: 'Quinta Teste', nif: '501234567' },
      culture: null, equipment: null, calibration: null, inspections: [], mapFeatures: [], operationDrafts: [],
      efficiencyTests: [{
        uid: 'u1', createdAt: '2026-11-26T09:00:00Z', schemeMode: 'vertical_12', liquidoEnsaiado: 'agua_limpa',
        meteorologia: { humidadeRelativaPct: 58 }, origemLeitura: 'analise_otica_daterra',
        marcaColetor: 'Coletor Hidrossensível (WSP)', loteDentroValidade: true, posicaoAlvo: 'copa_media',
        collectors: [
          { index: 1, positionCode: '01', label: '01: Esq. Sup. Ext.', coberturaPct: 14, densidadeGotasCm2: 68, dv01Um: 95, dmvUm: 185, dv09Um: 295, dmnUm: 132, amplitudeRelativa: 1.08, riscoDerivaPct: 11.2, analyzed: true },
          { index: 7, positionCode: '07', label: '07: Dir. Sup. Ext.', coberturaPct: 13, densidadeGotasCm2: 64, dv01Um: 98, dmvUm: 190, dv09Um: 302, dmnUm: 136, amplitudeRelativa: 1.07, riscoDerivaPct: 10.5, analyzed: true }
        ],
        summary: { collectorCount: 2, mediaCoberturaPct: 13.5, desvioPadraoCoberturaPct: 0.5, cvCoberturaPct: 3.7, mediaDensidadeGotasCm2: 66, desvioPadraoDensidadeGotasCm2: 2, cvDensidadeGotasCm2: 3, coalescenceWarning: false, saturationAlert: false, sprayers101Flags: [] }
      }]
    });
    assert.ok(input.efficiencyDetail?.granulometryLinePt?.includes('Amplitude Relativa'));
    assert.ok(input.efficiencyDetail?.granulometryLinePt?.includes('Fração Suscetível a Deriva'));
    assert.ok(input.efficiencyDetail?.symmetryLinePt?.includes('Esquerda 14% vs. Direita 13%'));
    assert.equal(input.efficiencyDetail?.positionRowsPt?.length, 2);

    const pdf = await generateCompliancePdfBytes(input);
    assert.ok(pdf.bytes.length > 2000);
    assert.equal(Buffer.from(pdf.bytes.subarray(0, 5)).toString('ascii'), '%PDF-');
  });

  it('4. Governança Etapa 5B: <= 200 LOC, sem BOM, zero g/cm², zero Relative Span, zero dark:, zero marcas proibidas', () => {
    const forbidden = /\b(yolo|ultralytics|roboflow|dropscan|dropscope|snapcard|insumos|relative span)\b/i;
    const files = [
      'src/features/application-efficiency/target-scheme.positions.ts',
      'src/features/application-efficiency/batch-filename-parser.helper.ts',
      'src/features/application-efficiency/nozzle-hydraulic-priors.helper.ts',
      'src/features/application-efficiency/SprayTargetSchemeSvg.tsx',
      'src/features/application-efficiency/CollectorBatchImportCard.tsx',
      'src/features/application-efficiency/CollectorMetricsDetailGrid.tsx',
      'src/features/application-efficiency/useApplicationEfficiencyModal.ts',
      'src/features/application-efficiency/ApplicationEfficiencyModal.tsx',
      'src/features/application-efficiency/optical/optical-image-decode.helper.ts',
      'src/features/application-efficiency/optical/optical-droplet-segmentation.engine.ts',
      'src/features/application-efficiency/optical/OpticalCollectorAnalyzerModal.tsx',
      'src/features/compliance-reports/compliance-pdf-builder.helper.ts',
      'src/services/pdf/compliance-regulatory-pdf.sections.ts',
      'src/services/pdf/compliance-pdf.types.ts'
    ];
    for (const rel of files) {
      const buf = fs.readFileSync(path.resolve(rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${rel} tem BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= 200, `${rel} excede 200 LOC (${loc})`);
      assert.ok(!text.includes('dark:'), `${rel} tem dark:`);
      assert.ok(!text.includes('g/cm²'), `${rel} ainda contém g/cm² (usar imp/cm²)`);
      assert.ok(!forbidden.test(text), `${rel} contém termo proibido`);
      assert.ok(!/<select[\s>]/i.test(text), `${rel} usa <select> nativo`);
      assert.ok(!/type=["']date["']/i.test(text), `${rel} usa <input type="date"> nativo`);
    }
    const grid = fs.readFileSync(path.resolve('src/features/application-efficiency/CollectorMetricsDetailGrid.tsx'), 'utf8');
    for (const lbl of ['Cobertura (%)', 'Densidade (imp/cm²)', 'Dv10 / Dv0,1 (µm)', 'Dv50 / DMV (µm)', 'Dv90 / Dv0,9 (µm)', 'DMN (µm)', 'Amplitude Relativa', 'Coeficiente de Dispersão', 'Menor Gota (µm)', 'Maior Gota (µm)', 'Classe de Gotas', 'Volume Depositado (L/ha)', 'Fração Suscetível a Deriva (V<100µm %)']) {
      assert.ok(grid.includes(lbl), `Falta o parâmetro PT-PT obrigatório: ${lbl}`);
    }
  });
});
