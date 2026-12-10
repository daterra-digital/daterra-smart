// src/lib/__tests__/etapa-6a-architecture.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT,
  isNozzleFlowDeviationWithinIso16122
} from '../../features/profiles/data/cipp-dgav-2021.ts';
import {
  boundaryGeoJsonToKmlOverlay,
  computeParcelAreaHaEpsg3763,
  parseKmlOrGeoJsonBoundary,
  parseParcelBoundaryRing,
  serializeLonLatRingToGeoJson
} from '../../features/perfis/services/parcel-boundary.helper.ts';
import { computeDroneBuffers } from '../../features/drone-buffers/drone-buffer-geometry.service.ts';
import { aggregateMultiYearCropEvolution } from '../../features/field-inspections/multi-year-evolution.helper.ts';
import { FieldInspectionMetaSchema } from '../../features/field-inspections/field-inspection.types.ts';
import { computeSecondaryCardMetrics } from '../../features/application-efficiency/application-efficiency.service.ts';
import type { ApplicationEfficiencyTestRecord } from '../../features/application-efficiency/application-efficiency.types.ts';

describe('Etapa 6A — Geometria Parcela EPSG:3763, Evolução Plurianual, 4 Tabs Página Inteira & Blindagem PT-PT', () => {
  it('1. Calcula área automática (ha) em EPSG:3763 no Perfil Cultura e propaga para Monitorização e Limites Operacionais', () => {
    // Polígono ~1 ha (aprox. 100 m x 100 m em Portugal Continental)
    const ring: Array<[number, number]> = [
      [-9.1350, 39.4000],
      [-9.13384, 39.4000],
      [-9.13384, 39.40090],
      [-9.1350, 39.40090]
    ];
    const areaHa = computeParcelAreaHaEpsg3763(ring);
    assert.ok(areaHa > 0.8 && areaHa < 1.2, `Área EPSG:3763 esperada ~1 ha, obtida ${areaHa}`);

    const geoJson = serializeLonLatRingToGeoJson(ring, 'Vinha da Encosta');
    const restored = parseParcelBoundaryRing(geoJson);
    assert.equal(restored.length, 4);

    // Propagação para Monitorização da Cultura (overlay mapa)
    const overlay = boundaryGeoJsonToKmlOverlay(geoJson, 'Vinha da Encosta');
    assert.ok(overlay && overlay.kind === 'polygon' && overlay.latLngs.length === 4);

    // Propagação para Limites Operacionais (EPSG:3763 buffers)
    const buf = computeDroneBuffers(restored, 10, 'Vinha da Encosta');
    assert.ok(buf !== null && buf.parcelAreaHa > 0.8 && buf.outerBufferAreaHa > buf.parcelAreaHa);

    // Modo Rápido (Sem Perfil): importação direta de GeoJSON
    const quick = parseKmlOrGeoJsonBoundary(geoJson, 'parcela_rapida.geojson');
    assert.ok(quick && quick.areaHa === areaHa);
  });

  it('2. Associa eventos fitossanitários (criação e retroativamente) e agrega Evolução Plurianual por campanha', () => {
    const parsed = FieldInspectionMetaSchema.safeParse({
      uid: 'u1', cropId: 12, cropProfileId: 12, cropName: 'Pomar Oeste',
      campaignYear: 2025, bbchStage: 'BBCH 65', targetEnemyName: 'Pedrado', severityLevel: 'alta',
      title: 'Foco de Pedrado', category: 'doenca', notes: 'Bordadura norte',
      latitude: 39.401, longitude: -9.134, accuracyMeters: 4,
      capturedAt: '2025-04-15T09:00:00Z', createdAt: '2025-04-15T09:00:00Z', syncStatus: 'local'
    });
    assert.equal(parsed.success, true);

    const effTest: ApplicationEfficiencyTestRecord = {
      uid: 'u1', cropId: 12, cropName: 'Pomar Oeste', campanha: '2025',
      createdAt: '2025-05-01T10:00:00Z', liquidoEnsaiado: 'agua_limpa', meteorologia: {},
      origemLeitura: 'analise_otica_daterra', marcaColetor: 'Coletor Hidrossensível (WSP)',
      loteDentroValidade: true, posicaoAlvo: 'copa_media',
      collectors: [{ index: 1, label: '01', coberturaPct: 14, densidadeGotasCm2: 72, volumeDepositadoLHa: 310, riscoDerivaPct: 6.5 }],
      summary: { collectorCount: 1, mediaCoberturaPct: 14, desvioPadraoCoberturaPct: 0, cvCoberturaPct: 11.5, mediaDensidadeGotasCm2: 72, desvioPadraoDensidadeGotasCm2: 0, cvDensidadeGotasCm2: 0, coalescenceWarning: false, saturationAlert: false, sprayers101Flags: [] }
    };

    const evo = aggregateMultiYearCropEvolution({
      cropProfileId: 12,
      inspections: [
        parsed.data!,
        { ...parsed.data!, campaignYear: 2026, category: 'praga', targetEnemyName: 'Bichado', severityLevel: 'media', capturedAt: '2026-05-10T09:00:00Z', createdAt: '2026-05-10T09:00:00Z' },
        { ...parsed.data!, cropId: 99, cropProfileId: 99, campaignYear: 2026 }
      ],
      features: [],
      efficiencyTests: [effTest]
    });
    assert.equal(evo.length, 2);
    assert.equal(evo[0].campaignYear, 2026);
    assert.equal(evo[0].pragasCount, 1);
    assert.equal(evo[1].campaignYear, 2025);
    assert.equal(evo[1].doencasCount, 1);
    assert.equal(evo[1].highSeverityCount, 1);
    assert.equal(evo[1].efficiencyTestsCount, 1);
    assert.equal(evo[1].avgCoveragePct, 14);

    const sec = computeSecondaryCardMetrics(effTest);
    assert.equal(sec.avgVolumeLHa, 310);
    assert.equal(sec.avgDriftPct, 6.5);
  });

  it('3. ISO 16122 (±10%), 3 KPIs de 1.º plano, zero Dossiê/dossel visível e Exportação PDF centralizada', () => {
    assert.equal(ISO_16122_MAX_NOZZLE_FLOW_DEVIATION_PCT, 10);
    assert.equal(isNozzleFlowDeviationWithinIso16122(10), true);
    assert.equal(isNozzleFlowDeviationWithinIso16122(-9.8), true);
    assert.equal(isNozzleFlowDeviationWithinIso16122(10.1), false);
    assert.equal(isNozzleFlowDeviationWithinIso16122(15), false);

    const effTab = fs.readFileSync(path.resolve('src/features/application-efficiency/ApplicationEfficiencyTab.tsx'), 'utf8');
    assert.ok(effTab.includes('1. Cobertura Média (%)'));
    assert.ok(effTab.includes('2. Densidade Média (gotas/cm²)'));
    assert.ok(effTab.includes('3. Uniformidade / CV (%)'));
    assert.ok(effTab.includes('Volume Depositado (L/ha)'));
    assert.ok(effTab.includes('Fração Suscetível a Deriva (%)'));

    for (const viewRel of [
      'src/features/field-inspections/FieldInspectionsView.tsx',
      'src/features/perfis/components/calibration/CalibrationParamsCard.tsx',
      'src/features/drone-buffers/DroneBuffersView.tsx'
    ]) {
      const txt = fs.readFileSync(path.resolve(viewRel), 'utf8');
      assert.ok(!txt.includes('Exportar PDF'), `${viewRel} não deve conter botão local Exportar PDF`);
      assert.ok(txt.includes('Relatórios &amp; Conformidade') || txt.includes('Relatórios & Conformidade'), `${viewRel} deve encaminhar para Relatórios & Conformidade`);
    }

    const compSec = fs.readFileSync(path.resolve('src/features/compliance-reports/ComplianceReportsSection.tsx'), 'utf8');
    assert.ok(compSec.includes('Secções do Dossier'));
    assert.ok(!/dossiê/i.test(compSec));
  });

  it('4. Governança Etapa 6A: <= 200 LOC, UTF-8 sem BOM, zero dark:, zero marcas proibidas e zero select/date nativos', () => {
    const forbidden = /\b(dossiê|dossel|yolo|ultralytics|roboflow|dropscan|dropscope|snapcard|insumos|relative span)\b/i;
    const files = [
      'src/features/profiles/data/cipp-dgav-2021.ts',
      'src/features/compliance-reports/ComplianceReportsSection.tsx',
      'src/features/perfis/services/parcel-boundary.helper.ts',
      'src/features/perfis/components/CultureParcelBoundaryCard.tsx',
      'src/features/perfis/services/cultureFormState.ts',
      'src/features/perfis/services/cultureSaveBuilder.ts',
      'src/features/perfis/components/CultureSection.tsx',
      'src/features/drone-buffers/DroneBuffersView.tsx',
      'src/features/field-inspections/field-inspection.types.ts',
      'src/features/field-inspections/multi-year-evolution.helper.ts',
      'src/features/field-inspections/MultiYearCropEvolutionTab.tsx',
      'src/features/field-inspections/FieldMapFeaturesList.tsx',
      'src/features/field-inspections/FieldInspectionFormModal.tsx',
      'src/features/field-inspections/FieldInspectionsView.tsx',
      'src/features/cultural-operations/CulturalOperationTab.tsx',
      'src/features/application-efficiency/ApplicationEfficiencyInlineEditor.tsx',
      'src/features/application-efficiency/ApplicationEfficiencyTab.tsx',
      'src/features/perfis/components/calibration/CalibrationParamsCard.tsx',
      'src/features/perfis/components/calibration/CalibrationSection.tsx'
    ];
    for (const rel of files) {
      const buf = fs.readFileSync(path.resolve(rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${rel} tem BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= 200, `${rel} excede 200 LOC (${loc})`);
      assert.ok(!text.includes('dark:'), `${rel} tem dark:`);
      assert.ok(!forbidden.test(text), `${rel} contém termo proibido (dossiê/dossel/marca externa/insumos)`);
      assert.ok(!/<select[\s>]/i.test(text), `${rel} usa <select> nativo`);
      assert.ok(!/type=["']date["']/i.test(text), `${rel} usa <input type="date"> nativo`);
    }
  });
});
