// src/lib/__tests__/uav-cda-and-hotfix.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EQUIPMENT_SPRAY_PROTOCOLS,
  PRODUCT_ACTION_MODE_LABELS,
  evaluateSprayEfficiencyDiagnostic,
  getSafeSprayProtocol
} from '../../features/application-efficiency/equipment-spray-protocol.library.ts';
import { summarizeApplicationEfficiency } from '../../features/application-efficiency/application-efficiency.service.ts';
import {
  NozzleProfileSchema,
  resolveNozzleAtomizationType,
  type NozzleProfile
} from '../../schemas/nozzle-profile.schema.ts';
import {
  compareMeasuredVsNozzlePrior,
  computeNozzleHydraulicPrior,
  resolveNozzleReferenceFromProfile
} from '../../features/application-efficiency/nozzle-hydraulic-priors.helper.ts';
import { buildCompliancePdfInput } from '../../features/compliance-reports/compliance-pdf-builder.helper.ts';
import { generateCompliancePdfBytes } from '../../services/pdf/compliance-pdf.generator.ts';
import type { EquipmentSprayProtocolId, ProductActionMode } from '../../features/application-efficiency/application-efficiency.types.ts';

const baseSlot = {
  slotIndex: 0, slotLabel: 'Pos. 1', isActive: true, nozzleId: 'atr-amarelo',
  brand: 'Albuz', model: 'ATR', color: 'Amarelo', nominalFlowLMin: 1.2, flowAtPressureLMin: 1.2
};

describe('Hotfix + Etapa 5C — Crash TypeError, Perfis CDA vs. Hidráulicos & Telemetria UAV', () => {
  it('1. Hotfix: resolve todos os pares (protocolType, productActionMode) e valores legados/indefinidos sem TypeError', () => {
    const protos = Object.keys(EQUIPMENT_SPRAY_PROTOCOLS) as EquipmentSprayProtocolId[];
    const modes = Object.keys(PRODUCT_ACTION_MODE_LABELS) as ProductActionMode[];
    const sum = summarizeApplicationEfficiency([{ index: 1, label: '01', coberturaPct: 12, densidadeGotasCm2: 65 }]);

    for (const p of protos) {
      for (const m of modes) {
        const safe = getSafeSprayProtocol(p, m);
        assert.ok(safe.minCoveragePct > 0 && safe.maxCoveragePct > safe.minCoveragePct);
        assert.ok(safe.targetDensityMin > 0);
        const diag = evaluateSprayEfficiencyDiagnostic(sum, p, m);
        assert.equal(diag.protocolId, p);
        assert.equal(diag.actionMode, m);
      }
    }

    const legacy = getSafeSprayProtocol(undefined, 'contacto');
    assert.equal(legacy.protocolId, 'arboreal_airblast');
    assert.equal(legacy.actionMode, 'contacto');
    const unknown = getSafeSprayProtocol('protocolo_antigo_invalido', 'modo_invalido');
    assert.equal(unknown.protocolId, 'arboreal_airblast');
    assert.equal(unknown.actionMode, 'contacto');
    const diagLegacy = evaluateSprayEfficiencyDiagnostic(sum, null, null);
    assert.ok(diagLegacy.headlinePt.length > 0);
  });

  it('2. Valida Perfil de Bico Hidráulico (10 bar Albuz ATR) e Centrífugo CDA (9500 RPM, VMD 180 µm, 22 L/min sem bar)', () => {
    const hydraulicProfile: NozzleProfile = {
      id: '11111111-1111-4111-8111-111111111111', name: 'Albuz ATR Amarelo', equipmentType: '3D_AXIAL',
      referencePressureBar: 10, slots: [baseSlot], totalActiveFlowLMin: 14.4, activeSlotsCount: 12,
      totalSlotsCount: 12, updatedAt: '2026-11-26T00:00:00Z'
    };
    assert.equal(NozzleProfileSchema.safeParse(hydraulicProfile).success, true);
    assert.equal(resolveNozzleAtomizationType(hydraulicProfile), 'hydraulic');

    const cdaProfile: NozzleProfile = {
      id: '22222222-2222-4222-8222-222222222222', name: 'Drone T50 CDA 4 Discos', equipmentType: 'UAV_DRONE',
      atomizationType: 'centrifugal_cda', uavMode: 'ROTARY_CDA', referencePressureBar: 0,
      rotorRpm: 9500, uavRotaryRpm: 9500, targetVmdUm: 180, uavTargetDv50Um: 180,
      pumpFlowRateLMin: 22, activeAtomizersCount: 4, recommendedFlightSpeedMs: 6.0, recommendedSwathWidthM: 7.0,
      slots: [{ ...baseSlot, sectionSide: 'ROTOR', brand: 'CDA', model: 'Disco Rotativo' }],
      totalActiveFlowLMin: 22, activeSlotsCount: 4, totalSlotsCount: 4, updatedAt: '2026-11-26T00:00:00Z'
    };
    assert.equal(NozzleProfileSchema.safeParse(cdaProfile).success, true);
    assert.equal(resolveNozzleAtomizationType(cdaProfile), 'centrifugal_cda');
  });

  it('3. Calcula prior centrífugo CDA (alt 3,0 m, 6,0 m/s = 21,6 km/h, faixa 7,0 m) e propaga para Anexo Analítico PDF', async () => {
    const cdaProfile: NozzleProfile = {
      id: '33333333-3333-4333-8333-333333333333', name: 'UAV CDA 4 Discos', equipmentType: 'UAV_DRONE',
      atomizationType: 'centrifugal_cda', referencePressureBar: 0, rotorRpm: 9500, targetVmdUm: 180,
      pumpFlowRateLMin: 22, activeAtomizersCount: 4, recommendedFlightSpeedMs: 6.0, recommendedSwathWidthM: 7.0,
      slots: [baseSlot], totalActiveFlowLMin: 22, activeSlotsCount: 4, totalSlotsCount: 4, updatedAt: '2026-11-26T00:00:00Z'
    };
    const ref = resolveNozzleReferenceFromProfile(cdaProfile);
    assert.equal(ref.atomizationType, 'centrifugal_cda');
    assert.equal(ref.dv50Um, 180);

    const prior = computeNozzleHydraulicPrior(ref, 0, false, {
      actualRotorRpm: 9500, flightHeightM: 3.0, flightSpeedMs: 6.0, humidadeRelativaPct: 50
    });
    assert.equal(prior.atomizationType, 'centrifugal_cda');
    assert.equal(prior.workingPressureBar, 0);
    assert.ok((prior.evaporationLossPct ?? 0) > 0);
    assert.ok(prior.expectedDv50Um > 140 && prior.expectedDv50Um <= 180);
    const cmp = compareMeasuredVsNozzlePrior(175, prior);
    assert.ok(cmp?.labelPt.includes('VMD Config. 180 µm vs. Medido 175 µm'));

    const pdfInput = buildCompliancePdfInput({
      reportRef: 'DT-2026-5C01', issuedAt: new Date('2026-11-26T12:00:00Z'), isDraft: false,
      versionLabel: 'Original', hashSha256: 'hash5c', finality: 'anac_uas',
      identityLock: { nif: '501234567', entityName: 'AeroAgro Lda', parcelId: '1', parcelName: 'Olival Sul', equipmentId: 'uav1', equipmentName: 'Drone T50', serialOrPlate: 'PT-UAS-01' },
      selectedSections: ['identificacao_entidade', 'eficiencia_aplicacao'], includeAnalyticalAnnex: true,
      customBrandingEnabled: false, profile: { company_name: 'AeroAgro Lda', nif: '501234567' },
      culture: null, equipment: null, calibration: null, inspections: [], mapFeatures: [], operationDrafts: [],
      efficiencyTests: [{
        uid: 'u1', createdAt: '2026-11-26T11:00:00Z', protocolType: 'uav_drone', schemeMode: 'horizontal_strip',
        liquidoEnsaiado: 'agua_limpa', meteorologia: { humidadeRelativaPct: 50 },
        origemLeitura: 'analise_otica_daterra', marcaColetor: 'Coletor Hidrossensível (WSP)',
        loteDentroValidade: true, posicaoAlvo: 'solo_entrelinha',
        uavTelemetry: {
          atomizationType: 'centrifugal_cda', targetVmdUm: 180, rotorRpm: 9500, pressureBar: null,
          targetRateLHa: 25, pumpFlowLMin: 22, flightHeightM: 3.0, flightSpeedMs: 6.0, flightSpeedKmh: 21.6,
          swathWidthM: 7.0, sprayedAreaHa: 4.5, actualConsumptionLHa: 24.8, rtkActive: true
        },
        collectors: [{ index: 1, positionCode: '01', label: '01: Faixa', coberturaPct: 9.5, densidadeGotasCm2: 52, dv01Um: 102, dmvUm: 175, dv09Um: 255, dmnUm: 135, amplitudeRelativa: 0.87, riscoDerivaPct: 8.4, analyzed: true }],
        summary: { collectorCount: 1, mediaCoberturaPct: 9.5, desvioPadraoCoberturaPct: 0, cvCoberturaPct: 0, mediaDensidadeGotasCm2: 52, desvioPadraoDensidadeGotasCm2: 0, cvDensidadeGotasCm2: 0, coalescenceWarning: false, saturationAlert: false, sprayers101Flags: [] }
      }]
    });
    assert.ok(pdfInput.efficiencyDetail?.uavFlightLinePt?.includes('9500 RPM'));
    assert.ok(pdfInput.efficiencyDetail?.uavFlightLinePt?.includes('21.6 km/h'));
    assert.ok(pdfInput.efficiencyDetail?.uavFlightLinePt?.includes('Faixa 7 m'));
    assert.ok(pdfInput.efficiencyDetail?.uavFlightLinePt?.includes('RTK Ativo'));
    const pdf = await generateCompliancePdfBytes(pdfInput);
    assert.equal(Buffer.from(pdf.bytes.subarray(0, 5)).toString('ascii'), '%PDF-');
  });

  it('4. Governança Etapa 5C: <= 200 LOC, UTF-8 sem BOM, zero dark:, zero marcas proibidas e badge CDA presente', () => {
    const forbidden = /\b(yolo|ultralytics|roboflow|dropscan|dropscope|snapcard|insumos|relative span)\b/i;
    const targets = [
      'src/features/application-efficiency/equipment-spray-protocol.library.ts',
      'src/features/application-efficiency/ApplicationEfficiencyModal.tsx',
      'src/features/application-efficiency/useApplicationEfficiencyModal.ts',
      'src/features/application-efficiency/nozzle-hydraulic-priors.helper.ts',
      'src/features/application-efficiency/UavSprayFlightParamsCard.tsx',
      'src/features/application-efficiency/CollectorBatchImportCard.tsx',
      'src/features/application-efficiency/application-efficiency.types.ts',
      'src/schemas/nozzle-profile.schema.ts',
      'src/features/settings/nozzles/services/nozzleProfileActions.ts',
      'src/features/settings/nozzles/hooks/useNozzleBentoController.ts',
      'src/features/settings/nozzles/components/NozzleAtomizationFields.tsx',
      'src/features/settings/nozzles/components/NozzleMetadataModal.tsx',
      'src/features/settings/nozzles/components/NozzleMetadataGeometryFields.tsx',
      'src/features/settings/nozzles/components/BentoSchemeHeaderStrip.tsx',
      'src/features/settings/nozzles/components/BentoHydraulicControlsBar.tsx',
      'src/features/compliance-reports/compliance-pdf-builder.helper.ts',
      'src/services/pdf/compliance-regulatory-pdf.sections.ts',
      'src/services/pdf/compliance-pdf.types.ts'
    ];
    for (const rel of targets) {
      const buf = fs.readFileSync(path.resolve(rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${rel} tem BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= 200, `${rel} excede 200 LOC (${loc})`);
      assert.ok(!text.includes('dark:'), `${rel} tem dark:`);
      assert.ok(!forbidden.test(text), `${rel} contém termo proibido`);
      assert.ok(!/<select[\s>]/i.test(text), `${rel} usa <select> nativo`);
      assert.ok(!/type=["']date["']/i.test(text), `${rel} usa <input type="date"> nativo`);
    }
    const hdr = fs.readFileSync(path.resolve('src/features/settings/nozzles/components/BentoSchemeHeaderStrip.tsx'), 'utf8');
    const bar = fs.readFileSync(path.resolve('src/features/settings/nozzles/components/BentoHydraulicControlsBar.tsx'), 'utf8');
    assert.ok(hdr.includes('Atomização Centrífuga (Sem Pressão Hidráulica)'));
    assert.ok(bar.includes('Atomização Centrífuga (Sem Pressão Hidráulica)'));
  });
});
