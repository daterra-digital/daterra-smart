// src/lib/__tests__/spray-audit-pdf.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  formatPtDateTime,
  formatPtDecimal,
  mapSprayAuditPdfPayload,
  type SprayAuditRawInput
} from '../../services/pdf/spray-audit-pdf.mapper.ts';
import {
  generateSprayAuditPdfBytes,
  sanitizeWinAnsi
} from '../../services/pdf/spray-audit-pdf.generator.ts';

const FORBIDDEN_TERMS = [
  'TOPPS', 'PROWADIS', 'Drift Evaluation Tool', 'Drift Risk Diagnosis',
  'Zona de Perceção', 'oficial', 'oficiais', 'GlobalG.A.P'
];

const FULL_SLOTS = Array.from({ length: 16 }, (_, i) => ({
  position: `B${i + 1}`,
  side: i < 8 ? 'Esquerda' : 'Direita',
  modelAngleColor: 'Albuz TVI 8002 Amarelo',
  isActive: i !== 0 && i !== 15,
  tabulatedFlowLMin: 1.05,
  measuredFlowLMin: i === 4 ? 1.22 : 1.07
}));

const HOURLY_SERIES = Array.from({ length: 24 }, (_, h) => ({
  hourLabel: `${String(h).padStart(2, '0')}:00`,
  irdPct: Math.min(180, 25 + (h % 12) * 10),
  isSelected: h === 9
}));

const FULL_INPUT: SprayAuditRawInput = {
  issuedAt: new Date(2026, 10, 25, 9, 30, 0), appVersion: '1.001-rc',
  locationName: 'Beja — Quinta da Oliveira', latitude: 38.01506, longitude: -7.86323,
  holderName: 'Pedro Silva', companyName: 'Quinta da Oliveira Lda.', nif: '509123456',
  holderEmail: 'pedro@quintaoliveira.pt', holderPhone: '+351 912 345 678',
  address: 'EN 121 km 4, 7800-001 Beja', applicatorCard: 'AP-2024-8891',
  parcelName: 'Parcela Norte (ΔT / 150 µm)', cropName: 'Olival Superintensivo', variety: 'Arbequina',
  seasonLabel: '2026/2027', areaHa: 12.5, trainingSystem: 'Sebe contínua', municipalityParish: 'Beja / Salvada',
  phenologicalStage: 'BBCH 75 — Fruto 50%', geometry: '3D', rowDistanceM: 3.75, canopyHeightM: 2.6, canopyWidthM: 1.4,
  lwaM2Ha: 13867, trvM3Ha: 3716, eppoVolumeLHa: 420.0, sensitiveZoneDistanceM: 25.5,
  barrierOrCover: 'Sebe vegetal + enrelvamento', slopePct: 16.5, isUav: false,
  equipmentName: 'Atomizador 2000 L', equipmentTypeLabel: 'Copa 3D', manufacturerModel: 'Tomix 2000 Axial',
  serialAndYear: 'TX-2019-441 / 2019', tankCapacityL: 2000, auxTanksText: 'Lava-mãos, Lava-circuito, Incorporador',
  pumpSummary: 'Annovi Reverberi AR 160', controlsSummary: 'Braglia 2 secções · ISOBUS', manometerSummary: 'Máx. 25 bar (Cl. 1,6%)',
  ippLastInspectionDate: '2022-05-10', ippExpiryDate: '10-05-2025', airflowConfiguredM3h: 28000, airflowOptimalM3h: 18500,
  nozzleProfileName: 'Olival Outono 14 Bicos', nozzleOrSdrt: 'Albuz TVI 8002 (SDRT 75%)', nozzleBasePressureBar: 8.0,
  activeNozzlesCount: 14, totalNozzlesCount: 16, totalFlowLMin: 14.95, leftFlowLMin: 7.62, rightFlowLMin: 7.33,
  symmetryDeviationPct: 3.8, nozzleSlots: FULL_SLOTS, calibrationName: 'Olival Outono 400 L/ha',
  pressureBar: 8.0, speedKmh: 6.0, sprayVolumeLHa: 398.7, transmissionGear: '2ª Lenta', engineRpm: 1650, ptoRpm: 540,
  sha256Seal: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2',
  whatIfMitigations: ['Borda unilateral 3D ativa', 'Adjuvante anti-deriva'],
  irdScorePct: 48, irdBandLabel: 'Risco Baixo', acceptableIrdLimitPct: 30, irdHourlySeries: HOURLY_SERIES,
  windSpeedKmh: 12.5, windGustsKmh: 22.0, windDirectionText: '315° NO', temperatureC: 18.4, humidityPct: 62.5, deltaTC: 2.4, precipitationMmH: 0.0
};

describe('Relatório PDF de Pulverização & Deriva (Gráficos Vetoriais, Numeração 1.1+, Branding & Legenda)', () => {
  it('1. Calcula Retenção na Copa via TRV, valida PT-PT, IPP caducada e proíbe GlobalG.A.P. e termos vedados', () => {
    assert.equal(formatPtDecimal(12.5), '12,5');
    assert.equal(formatPtDateTime(new Date(2026, 10, 25, 9, 5)).ptDateTime, '25/11/2026 09:05');

    const payload = mapSprayAuditPdfPayload(FULL_INPUT);
    assert.equal(payload.calibration.canopyRetentionText, '107,3 L / 1000 m³ TRV');
    assert.equal(payload.equipment.isIppExpired, true);
    assert.equal(payload.nozzles.slots[4].isOutOfTolerance, true);
    assert.equal(payload.meteoAndIrd.hourlySeries.length, 24);
    assert.equal(payload.branding.enabled, false);

    const serialized = JSON.stringify(payload).toLowerCase();
    for (const term of FORBIDDEN_TERMS) {
      assert.ok(!serialized.includes(term.toLowerCase()), `Termo proibido detetado: ${term}`);
    }
  });

  it('2. Valida gating de customBranding (enabled true vs false) e gera PDF multi-página com gráficos e legenda', async () => {
    assert.equal(sanitizeWinAnsi('Parcela ΔT 150 µm — Norte × 2'), 'Parcela Delta T 150 um - Norte x 2');

    const brandedPayload = mapSprayAuditPdfPayload({
      ...FULL_INPUT,
      customBranding: { enabled: true, entityName: 'Cooperativa Agrícola Alentejo', subtitle: 'NIF 509123456' }
    });
    assert.equal(brandedPayload.branding.enabled, true);
    assert.equal(brandedPayload.branding.entityName, 'Cooperativa Agrícola Alentejo');

    const bytesBranded = await generateSprayAuditPdfBytes(brandedPayload);
    assert.equal(Buffer.from(bytesBranded.slice(0, 5)).toString('ascii'), '%PDF-');
    const docBranded = await PDFDocument.load(bytesBranded);
    assert.ok(docBranded.getPageCount() >= 2, `Esperado PDF multi-página (>= 2), obtido ${docBranded.getPageCount()}`);

    const freeBrandPayload = mapSprayAuditPdfPayload({ ...FULL_INPUT, customBranding: { enabled: false } });
    const bytesDefault = await generateSprayAuditPdfBytes(freeBrandPayload);
    const docDefault = await PDFDocument.load(bytesDefault);
    assert.ok(docDefault.getPageCount() >= 2);
  });

  it('3. Verifica acentuação PT-PT, numeração 1.1+ (5.11/5.12), coerência IRD em 6.12, vírgula no manómetro e rodapé', () => {
    assert.equal(sanitizeWinAnsi('Relatório de Pulverização — Índice 1,6% ºª°'), 'Relatório de Pulverização - Índice 1,6% ºª°');

    const irdCoherent = mapSprayAuditPdfPayload({
      ...FULL_INPUT, irdScorePct: 120, acceptableIrdLimitPct: 75, manometerSummary: 'Máx. 25 bar (Cl. 1.6%)'
    });
    assert.equal(irdCoherent.equipment.manometerSummary, 'Máx. 25 bar (Cl. 1,6%)');
    assert.equal(irdCoherent.equipment.ippStatusLabel, 'CADUCADA');
    assert.ok(irdCoherent.meteoAndIrd.operationalAlerts.some((a) => a.includes('IRD (120%) acima do limiar')));

    const profilesSrc = fs.readFileSync(path.resolve('src/services/pdf/spray-audit-pdf.sections-profiles.ts'), 'utf8');
    const nozzlesSrc = fs.readFileSync(path.resolve('src/services/pdf/spray-audit-pdf.sections-nozzles.ts'), 'utf8');
    const irdSrc = fs.readFileSync(path.resolve('src/services/pdf/spray-audit-pdf.sections-ird.ts'), 'utf8');
    const legendSrc = fs.readFileSync(path.resolve('src/services/pdf/spray-audit-pdf.sections-legend.ts'), 'utf8');
    const layoutSrc = fs.readFileSync(path.resolve('src/services/pdf/spray-audit-pdf.layout.ts'), 'utf8');

    assert.ok(profilesSrc.includes('1.1 Titular') && profilesSrc.includes('2.5 Área da Parcela') && profilesSrc.includes('3.12 Validade IPP'));
    assert.ok(nozzlesSrc.includes("drawFullRow('5.1 Ficha Calibração'") && nozzlesSrc.includes('5.11 Bico / SDRT') && nozzlesSrc.includes('5.12 Selo SHA-256'));
    assert.ok(irdSrc.includes('6.1 Índice IRD') && irdSrc.includes('6.12 Alertas') && irdSrc.includes('7.1 Declaração Técnica'));
    assert.ok(legendSrc.includes('8. LEGENDA') && legendSrc.includes('8.1 Legenda de Indicadores Técnicos') && legendSrc.includes('8.2 Enquadramento'));
    assert.ok(layoutSrc.includes('Relatório de Pulverização & Deriva') && layoutSrc.includes('Página ${idx + 1} de ${total}'));
    assert.ok(layoutSrc.includes('https://smart.daterra.com.pt') && layoutSrc.includes('https://daterra.com.pt'));
    assert.ok(!layoutSrc.includes('ISO 16122'), 'Cabeçalho/layout não deve conter ISO 16122');
  });

  it('4. Governança: todos os módulos <= 200 LOC, UTF-8 sem BOM, zero dark:, zero GlobalG.A.P., lazy-load pdf-lib', () => {
    const targets = [
      { rel: 'src/services/pdf/spray-audit-pdf.types.ts', maxLoc: 200, forbidDark: true },
      { rel: 'src/services/pdf/spray-audit-pdf.mapper.ts', maxLoc: 200, forbidDark: true },
      { rel: 'src/services/pdf/spray-audit-pdf.layout.ts', maxLoc: 200, forbidDark: true },
      { rel: 'src/services/pdf/spray-audit-pdf.charts.ts', maxLoc: 200, forbidDark: true },
      { rel: 'src/services/pdf/spray-audit-pdf.sections-profiles.ts', maxLoc: 200, forbidDark: true },
      { rel: 'src/services/pdf/spray-audit-pdf.sections-nozzles.ts', maxLoc: 200, forbidDark: true },
      { rel: 'src/services/pdf/spray-audit-pdf.sections-ird.ts', maxLoc: 200, forbidDark: true },
      { rel: 'src/services/pdf/spray-audit-pdf.sections-legend.ts', maxLoc: 200, forbidDark: true },
      { rel: 'src/services/pdf/spray-audit-pdf.generator.ts', maxLoc: 200, forbidDark: true },
      { rel: 'src/services/pdf/spray-audit-pdf.resolver.ts', maxLoc: 200, forbidDark: true },
      { rel: 'src/features/weather/components/SprayAuditPdfButton.tsx', maxLoc: 120, forbidDark: true },
      { rel: 'src/lib/__tests__/spray-audit-pdf.test.ts', maxLoc: 200, forbidDark: false }
    ];

    for (const t of targets) {
      const buf = fs.readFileSync(path.resolve(t.rel));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${t.rel} não pode ter BOM`);
      const text = buf.toString('utf8');
      const loc = text.split('\n').length;
      assert.ok(loc <= t.maxLoc, `${t.rel} excede ${t.maxLoc} LOC (${loc})`);
      if (t.forbidDark) assert.ok(!text.includes('dark:'), `${t.rel} contém dark:`);
      if (!t.rel.includes('__tests__')) {
        const lower = text.toLowerCase();
        for (const term of FORBIDDEN_TERMS) {
          assert.ok(!lower.includes(term.toLowerCase()), `${t.rel} contém termo proibido: ${term}`);
        }
      }
    }

    const genSrc = fs.readFileSync(path.resolve('src/services/pdf/spray-audit-pdf.generator.ts'), 'utf8');
    assert.ok(genSrc.includes("await import('pdf-lib')"));
    assert.ok(genSrc.includes('setTimeout(() => URL.revokeObjectURL(url)'));
  });
});
