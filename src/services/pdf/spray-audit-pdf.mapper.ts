// src/services/pdf/spray-audit-pdf.mapper.ts
// Formatador e mapper puro PT-PT para Relatório PDF de Pulverização & Deriva

import { SprayAuditRawInputSchema, type NozzleSlotRow, type SprayAuditPdfPayload, type SprayAuditPppSection, type SprayAuditRawInput } from './spray-audit-pdf.types.ts';
export * from './spray-audit-pdf.types.ts';

export const WASH_OFF_THRESHOLD_MM_H = 0.2;
export const DELTA_T_LOW_THRESHOLD_C = 2.0;
export const UAV_LEGAL_WIND_LIMIT_MS = 4.17;
export const NOZZLE_DEV_TOLERANCE_PCT = 10;

export function formatPtDecimal(value: number | null | undefined, decimals = 1, fallback = 'N/D'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return fallback;
  return value.toFixed(decimals).replace('.', ',');
}

const pad2 = (n: number): string => String(n).padStart(2, '0');
const textOr = (val: string | null | undefined, fallback = 'N/D'): string => (val && val.trim().length > 0 ? val.trim() : fallback);

export function formatPtDateTime(input: Date | string | number): { ptDateTime: string; isoDate: string; compactStamp: string } {
  const date = input instanceof Date ? input : new Date(input);
  const safe = Number.isFinite(date.getTime()) ? date : new Date(0);
  const y = safe.getFullYear(), m = pad2(safe.getMonth() + 1), d = pad2(safe.getDate());
  const hh = pad2(safe.getHours()), mm = pad2(safe.getMinutes());
  return { ptDateTime: `${d}/${m}/${y} ${hh}:${mm}`, isoDate: `${y}-${m}-${d}`, compactStamp: `${y}${m}${d}-${hh}${mm}` };
}

function parseFlexibleDate(raw: string | null | undefined): Date | null {
  if (!raw || !raw.trim()) return null;
  const s = raw.trim();
  const dmy = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(s);
  if (dmy) return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
  const parsed = new Date(s);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

const formatPtDateOnly = (d: Date | null): string =>
  d ? `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}` : 'Não registada';

function resolveIppStatus(lastRaw: string | null | undefined, expRaw: string | null | undefined, refDate: Date) {
  const lastDate = parseFlexibleDate(lastRaw);
  const explicitExp = parseFlexibleDate(expRaw);
  const expiryDate = explicitExp ?? (lastDate ? new Date(lastDate.getFullYear() + 3, lastDate.getMonth(), lastDate.getDate()) : null);
  const isExpired = Boolean(expiryDate && expiryDate.getTime() < refDate.getTime());
  const statusLabel = !expiryDate ? 'Sem registo IPP' : isExpired ? 'CADUCADA' : 'Válida';
  return { lastText: formatPtDateOnly(lastDate), expiryText: formatPtDateOnly(expiryDate), statusLabel, isExpired };
}

function buildReportId(compactStamp: string, locationName: string, ird: number | null): string {
  const seed = `${compactStamp}|${locationName}|${ird ?? 'ND'}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `DT-AUD-${compactStamp}-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6)}`;
}

export function mapSprayAuditPdfPayload(raw: SprayAuditRawInput): SprayAuditPdfPayload {
  const p = SprayAuditRawInputSchema.parse(raw);
  const issuedDate = p.issuedAt instanceof Date ? p.issuedAt : new Date(p.issuedAt);
  const { ptDateTime, isoDate, compactStamp } = formatPtDateTime(issuedDate);
  const irdScore = p.irdScorePct != null ? Math.round(p.irdScorePct) : null;
  const reportId = p.reportId ?? buildReportId(compactStamp, p.locationName, irdScore);

  const windKmh = p.windSpeedKmh ?? null;
  const windMs = windKmh !== null ? windKmh / 3.6 : null;
  const precipMmH = p.precipitationMmH ?? null;
  const deltaTC = p.deltaTC ?? null;
  const hasWashOffBlock = precipMmH !== null && precipMmH > WASH_OFF_THRESHOLD_MM_H;
  const deltaTAlert = deltaTC !== null && deltaTC < DELTA_T_LOW_THRESHOLD_C;
  const hasUavLegalBlock = Boolean(p.isUav && windMs !== null && windMs > UAV_LEGAL_WIND_LIMIT_MS);

  const operationalState = hasUavLegalBlock ? 'Bloqueado (Limite Legal UAV)' : hasWashOffBlock ? 'Bloqueado (Lavagem / Wash-off)'
    : textOr(p.irdBandLabel, irdScore === null ? 'Sem avaliação IRD' : irdScore <= 50 ? 'Risco Baixo' : irdScore <= 100 ? 'Risco Moderado' : 'Risco Elevado');

  const ipp = resolveIppStatus(p.ippLastInspectionDate, p.ippExpiryDate, Number.isFinite(issuedDate.getTime()) ? issuedDate : new Date());
  const slots: NozzleSlotRow[] = (p.nozzleSlots ?? []).map((s) => {
    const dev = s.measuredFlowLMin != null && s.tabulatedFlowLMin > 0
      ? ((s.measuredFlowLMin - s.tabulatedFlowLMin) / s.tabulatedFlowLMin) * 100 : null;
    return {
      position: s.position, side: textOr(s.side, '-'), modelAngleColor: s.modelAngleColor,
      isActive: s.isActive, statusLabel: s.isActive ? 'Ativo' : 'Fechado',
      tabulatedFlowLMin: s.tabulatedFlowLMin, measuredFlowLMin: s.measuredFlowLMin ?? null,
      tabulatedText: formatPtDecimal(s.tabulatedFlowLMin, 2),
      measuredText: s.measuredFlowLMin != null ? formatPtDecimal(s.measuredFlowLMin, 2) : '-',
      deviationText: dev !== null ? `${dev > 0 ? '+' : ''}${formatPtDecimal(dev, 1)}%` : '-',
      isOutOfTolerance: dev !== null && Math.abs(dev) > NOZZLE_DEV_TOLERANCE_PCT
    };
  });

  const autonomyHa = p.tankCapacityL && p.sprayVolumeLHa && p.sprayVolumeLHa > 0 ? p.tankCapacityL / p.sprayVolumeLHa : null;
  const tanksPerParcel = p.areaHa && autonomyHa && autonomyHa > 0 ? p.areaHa / autonomyHa : null;
  const canopyRetentionText = p.canopyRetentionPct != null
    ? `${formatPtDecimal(p.canopyRetentionPct, 1)}%`
    : p.sprayVolumeLHa != null && p.trvM3Ha != null && p.trvM3Ha > 0
      ? `${formatPtDecimal((p.sprayVolumeLHa / p.trvM3Ha) * 1000, 1)} L / 1000 m³ TRV`
      : 'N/D';

  const transmissionParts = [
    p.transmissionGear?.trim(), p.engineRpm ? `Motor ${Math.round(p.engineRpm)} rpm` : null, p.ptoRpm ? `TDF ${Math.round(p.ptoRpm)} rpm` : null
  ].filter(Boolean);

  const alerts = new Set<string>(p.operationalAlerts ?? []);
  if (p.airflowConfiguredM3h && p.airflowOptimalM3h && p.airflowConfiguredM3h > p.airflowOptimalM3h * 1.2) alerts.add(`Sobre-ventilação: caudal de ar (${Math.round(p.airflowConfiguredM3h)} m³/h) > 120% do ótimo (${Math.round(p.airflowOptimalM3h)} m³/h).`);
  if (p.windGustsKmh != null && windKmh != null && p.windGustsKmh >= windKmh + 8) alerts.add(`Rajada elevada (${formatPtDecimal(p.windGustsKmh)} km/h): turbulência compromete deposição.`);
  if (p.slopePct != null && p.slopePct >= 15) alerts.add(`Declive acentuado (${formatPtDecimal(p.slopePct)}%): ajustar velocidade e pressão para uniformidade.`);
  if (deltaTAlert && windKmh !== null && windKmh < 3.6) alerts.add('Inversão térmica provável (vento fraco + Delta T < 2,0 °C): deriva suspensa elevada.');

  const ppp: SprayAuditPppSection | null = p.ppp ? {
    categoryLabel: p.ppp.category === 'fitofarmaceutico_dgav' ? 'Fitofarmacêutico (DGAV)' : 'Bioproteção, Substâncias de Base & Bioestimulação',
    commercialName: p.ppp.commercialName.trim(), avApv: textOr(p.ppp.avApv), distributorCompany: p.ppp.distributorCompany.trim(),
    authorizationHolder: textOr(p.ppp.authorizationHolder), resistanceGroup: textOr(p.ppp.resistanceGroup), targetPest: textOr(p.ppp.targetPest),
    authorizedDose: textOr(p.ppp.authorizedDose), sprayVolume: textOr(p.ppp.sprayVolume), safetyInterval: textOr(p.ppp.safetyInterval)
  } : null;

  const fmtUnit = (v: number | null | undefined, dec: number, unit: string) => (v != null ? `${formatPtDecimal(v, dec)} ${unit}` : 'N/D');
  const acceptableLimitPct = p.acceptableIrdLimitPct != null ? Math.round(p.acceptableIrdLimitPct) : 75;
  const normalizedManometer = textOr(p.manometerSummary).replace(/(\d)\.(\d)/g, '$1,$2');
  if (irdScore !== null) {
    const over = acceptableLimitPct === 30 ? irdScore > 50 : irdScore > acceptableLimitPct;
    if (over) alerts.add(`IRD (${irdScore}%) acima do limiar máximo aceitável (${acceptableLimitPct === 30 ? '<= 50% c/ SDRT' : `${acceptableLimitPct}%`}).`);
    else if (acceptableLimitPct === 30 && irdScore > 30) alerts.add(`IRD (${irdScore}% em zona <= 15 m): exige bicos SDRT 75-90%.`);
    else if (irdScore >= 60 && irdScore <= 75) alerts.add(`IRD ${irdScore}% (60-75%): aplique medidas corretivas imediatas.`);
  }

  return {
    branding: {
      enabled: Boolean(p.customBranding?.enabled),
      entityName: textOr(p.customBranding?.entityName, textOr(p.companyName, 'DATERRA Smart')),
      subtitle: textOr(p.customBranding?.subtitle, '')
    },
    identification: {
      reportId, issuedAtPt: ptDateTime, issuedDateIso: isoDate, locationName: p.locationName.trim(),
      coordinatesText: p.latitude != null && p.longitude != null ? `${formatPtDecimal(p.latitude, 5)} N, ${formatPtDecimal(p.longitude, 5)} E` : 'N/D',
      appVersion: p.appVersion
    },
    holder: {
      name: textOr(p.holderName, 'Aplicador / Utilizador'), companyName: textOr(p.companyName, 'Exploração Agrícola'),
      nif: textOr(p.nif), email: textOr(p.holderEmail), phone: textOr(p.holderPhone),
      address: textOr(p.address), applicatorCard: textOr(p.applicatorCard, 'Não registado')
    },
    parcel: {
      name: textOr(p.parcelName, 'Parcela de referência'), crop: textOr(p.cropName, 'Cultura de referência'),
      variety: textOr(p.variety), seasonLabel: textOr(p.seasonLabel), areaText: fmtUnit(p.areaHa, 2, 'ha'),
      trainingSystem: textOr(p.trainingSystem), municipalityParish: textOr(p.municipalityParish, p.locationName.trim()),
      phenologicalStage: textOr(p.phenologicalStage), geometry: p.geometry || 'N/D', rowDistanceText: fmtUnit(p.rowDistanceM, 2, 'm'),
      canopyDimsText: p.canopyHeightM != null || p.canopyWidthM != null ? `Alt. ${formatPtDecimal(p.canopyHeightM, 2)} m × Larg. ${formatPtDecimal(p.canopyWidthM, 2)} m` : 'N/D',
      lwaText: fmtUnit(p.lwaM2Ha, 0, 'm²/ha'), trvText: fmtUnit(p.trvM3Ha, 0, 'm³/ha'), eppoVolumeText: fmtUnit(p.eppoVolumeLHa, 1, 'L/ha'),
      sensitiveZoneDistanceText: fmtUnit(p.sensitiveZoneDistanceM, 1, 'm'), barrierOrCoverText: textOr(p.barrierOrCover, 'Não definido'),
      slopeText: p.slopePct != null ? `${formatPtDecimal(p.slopePct, 1)}%` : 'N/D'
    },
    equipment: {
      modeLabel: p.isUav ? 'Drone UAV' : 'Terrestre', equipmentName: textOr(p.equipmentName, 'Equipamento de referência'),
      typeLabel: textOr(p.equipmentTypeLabel, p.isUav ? 'Drone UAV' : 'Terrestre'), manufacturerModel: textOr(p.manufacturerModel),
      serialAndYear: textOr(p.serialAndYear), tankCapacityText: fmtUnit(p.tankCapacityL, 0, 'L'), auxTanksText: textOr(p.auxTanksText, 'Não registado'),
      pumpSummary: textOr(p.pumpSummary), controlsSummary: textOr(p.controlsSummary), manometerSummary: normalizedManometer,
      airflowConfiguredText: fmtUnit(p.airflowConfiguredM3h, 0, 'm³/h'), airflowOptimalText: fmtUnit(p.airflowOptimalM3h, 0, 'm³/h'),
      ippLastDateText: ipp.lastText, ippExpiryText: ipp.expiryText, ippStatusLabel: ipp.statusLabel, isIppExpired: ipp.isExpired
    },
    nozzles: {
      profileName: textOr(p.nozzleProfileName, textOr(p.nozzleOrSdrt)), nozzleOrSdrt: textOr(p.nozzleOrSdrt),
      basePressureText: fmtUnit(p.nozzleBasePressureBar, 1, 'bar'),
      activeTotalText: p.activeNozzlesCount != null ? `${p.activeNozzlesCount} / ${p.totalNozzlesCount ?? p.activeNozzlesCount}` : 'N/D',
      totalFlowText: fmtUnit(p.totalFlowLMin, 2, 'L/min'),
      leftRightFlowText: p.leftFlowLMin != null && p.rightFlowLMin != null ? `Esq. ${formatPtDecimal(p.leftFlowLMin, 2)} / Dir. ${formatPtDecimal(p.rightFlowLMin, 2)} L/min` : 'N/D',
      symmetryText: p.symmetryDeviationPct != null ? `${formatPtDecimal(p.symmetryDeviationPct, 1)}%` : 'N/D',
      isSymmetryOutOfTolerance: Boolean(p.symmetryDeviationPct != null && p.symmetryDeviationPct > NOZZLE_DEV_TOLERANCE_PCT), slots
    },
    calibration: {
      name: textOr(p.calibrationName, 'Calibração de referência'), speedText: fmtUnit(p.speedKmh, 1, 'km/h'),
      pressureText: fmtUnit(p.pressureBar, 1, 'bar'), airflowText: fmtUnit(p.airflowConfiguredM3h, 0, 'm³/h'),
      rowDistanceText: fmtUnit(p.rowDistanceM, 2, 'm'), transmissionText: transmissionParts.length > 0 ? transmissionParts.join(' · ') : 'N/D',
      volumeVsEppoText: p.sprayVolumeLHa != null ? `${formatPtDecimal(p.sprayVolumeLHa, 1)} L/ha${p.eppoVolumeLHa ? ` (Alvo EPPO: ${formatPtDecimal(p.eppoVolumeLHa, 1)} L/ha)` : ''}` : 'N/D',
      autonomyHaPerTankText: fmtUnit(autonomyHa, 2, 'ha/depósito'), canopyRetentionText,
      tanksPerParcelText: fmtUnit(tanksPerParcel, 2, 'depósitos'), sha256Seal: textOr(p.sha256Seal, 'Não selado')
    },
    meteoAndIrd: {
      irdScore, irdValueText: irdScore !== null ? `${irdScore}% (Ref. 100%)` : 'N/D', operationalState,
      acceptableLimitPct, acceptableLimitText: `${acceptableLimitPct}%`,
      hourlySeries: (p.irdHourlySeries ?? []).slice(0, 24).map((pt) => ({ hourLabel: pt.hourLabel, irdPct: pt.irdPct, isSelected: Boolean(pt.isSelected) })),
      windKmhText: fmtUnit(windKmh, 1, 'km/h'), windMsText: fmtUnit(windMs, 2, 'm/s'), gustsText: fmtUnit(p.windGustsKmh, 1, 'km/h'),
      windDirectionText: textOr(p.windDirectionText), temperatureText: fmtUnit(p.temperatureC, 1, '°C'),
      humidityText: fmtUnit(p.humidityPct, 1, '%'), deltaTText: fmtUnit(deltaTC, 1, '°C'), deltaTAlert,
      deltaTAlertText: deltaTAlert ? 'ATENÇÃO: Delta T inferior a 2,0 °C (risco de inversão térmica / deriva suspensa).' : null,
      precipitationText: fmtUnit(precipMmH, 1, 'mm/h'), hasWashOffBlock,
      washOffBlockText: hasWashOffBlock ? 'Bloqueio Operacional de Lavagem (Wash-off): precipitação superior a 0,2 mm/h.' : null,
      hasUavLegalBlock, uavLegalBlockText: hasUavLegalBlock ? 'Bloqueio Legal UAV (DL 91/2016): vento superior a 4,17 m/s (15,0 km/h).' : null,
      whatIfMitigations: p.whatIfMitigations ?? [], operationalAlerts: Array.from(alerts)
    },
    ppp
  };
}
