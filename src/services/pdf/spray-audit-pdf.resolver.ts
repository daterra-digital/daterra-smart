// src/services/pdf/spray-audit-pdf.resolver.ts
// Extrai os perfis reais ativos (Dexie + AuthContext + Série IRD 24h + Branding gated)

import type { AuthUser } from '../../context/AuthContext.tsx';
import type { Profile } from '../../types/profile.ts';
import type { EquipmentRecord } from '../../schemas/equipment.schema.ts';
import type { NozzleProfile } from '../../schemas/nozzle-profile.schema.ts';
import type { ProfileCropMomentSnapshot, ProfileEquipment } from '../../db/types.ts';
import type { FullWeatherData, WeatherLocation } from '../../features/weather/types.ts';
import type { ActiveMachineContext } from '../../features/weather/weatherWeekAggregator.ts';
import type { HourlyDriftPoint } from '../../features/weather/utils/weatherDriftTypes.ts';
import { isValidOwnerId } from '../../features/perfis/services/profileOwnership.ts';
import {
  loadScopedWeatherCalibrations,
  loadScopedWeatherCultures,
  loadScopedWeatherEquipments,
  loadScopedWeatherMoments,
  loadScopedWeatherNozzles
} from '../../features/weather/utils/weatherProfileLoader.ts';
import { computeWhatIfSimulation, resolveCalibrationChain } from '../../features/weather/utils/calibrationWhatIfHelpers.ts';
import { getIrdOperationalBand } from '../../features/weather/utils/irdOperationalThresholds.ts';
import { parseWindDirection } from '../../features/weather/utils/windDirection.ts';
import type { SprayAuditRawInput } from './spray-audit-pdf.types.ts';

export interface ResolveSprayAuditInputParams {
  user: AuthUser | null;
  profile: Profile | null;
  appVersion: string;
  customBrandingEnabled: boolean;
  data: FullWeatherData;
  locationName: string;
  location?: WeatherLocation | null;
  context?: ActiveMachineContext | null;
  activePoint?: HourlyDriftPoint | null;
  activeIrd: number | null;
  hourlySeries?: readonly HourlyDriftPoint[];
  scaleFactor?: number;
  minScore?: number;
  selectedIdx?: number;
}

const SIDE_LABELS: Readonly<Record<string, string>> = {
  LEFT: 'Esquerda', RIGHT: 'Direita', LEFT_OUTER: 'Esq. Ext.', LEFT_INNER: 'Esq. Int.',
  RIGHT_INNER: 'Dir. Int.', RIGHT_OUTER: 'Dir. Ext.', BOOM: 'Barra', LANCE: 'Lança',
  ROTOR: 'Rotor', LOWER_LEFT: 'Inf. Esq.', LOWER_RIGHT: 'Inf. Dir.',
  UPPER_LEFT: 'Sup. Esq.', UPPER_RIGHT: 'Sup. Dir.', CANNON_MAIN: 'Canhão', CANNON_DEFLECTOR: 'Defletor'
};

function computeLeftRightFlows(nz: NozzleProfile | null) {
  if (!nz?.slots?.length) return { left: null, right: null, symPct: null };
  let left = 0, right = 0, hasSides = false;
  for (const s of nz.slots) {
    if (!s.isActive) continue;
    const flow = s.measuredFlowLMin ?? s.flowAtPressureLMin;
    if (s.sectionSide?.includes('LEFT')) { left += flow; hasSides = true; }
    else if (s.sectionSide?.includes('RIGHT')) { right += flow; hasSides = true; }
  }
  if (!hasSides || (left === 0 && right === 0)) return { left: null, right: null, symPct: null };
  const maxSide = Math.max(left, right);
  return { left, right, symPct: maxSide > 0 ? (Math.abs(left - right) / maxSide) * 100 : 0 };
}

function summarizeEquipmentDetails(eqV12: EquipmentRecord | null, eqLeg: ProfileEquipment | null) {
  const auxParts: string[] = [];
  if (eqV12?.handWashTank || eqLeg?.has_hand_washing_tank) auxParts.push('Lava-mãos');
  if (eqV12?.circuitFlushTank || eqLeg?.has_circuit_rinse) auxParts.push('Lava-circuito');
  if (eqV12?.chemicalInductor || eqLeg?.has_product_incorporator) auxParts.push('Incorporador');
  const mfg = [eqV12?.manufacturer ?? eqLeg?.manufacturer, eqV12?.model ?? eqLeg?.model].filter(Boolean).join(' ');
  const serial = [eqV12?.serialNumber ?? eqLeg?.serial_number, eqV12?.manufactureYear ?? eqLeg?.construction_year].filter(Boolean).join(' / ');
  const pump = [eqV12?.pumpAndFilters?.pumpManufacturer ?? eqLeg?.pump_manufacturer, eqV12?.pumpAndFilters?.pumpModel ?? eqLeg?.pump_model, eqV12?.pumpAndFilters?.pumpType ?? eqLeg?.pump_type].filter(Boolean).join(' ');
  const ctrl = [eqV12?.controlsAndRegulation?.commandManufacturer ?? eqLeg?.command_manufacturer, eqV12?.controlsAndRegulation?.sectionsCount ? `${eqV12.controlsAndRegulation.sectionsCount} secções` : null, (eqV12?.controlsAndRegulation?.isIsobus ?? eqLeg?.is_isobus) ? 'ISOBUS' : null].filter(Boolean).join(' · ');
  const fmtPt = (n: number) => String(n).replace('.', ',');
  const mano = eqV12?.manometer?.maxScaleValueBar ? `Máx. ${fmtPt(eqV12.manometer.maxScaleValueBar)} bar${eqV12.manometer.errorClassPct ? ` (Cl. ${fmtPt(eqV12.manometer.errorClassPct)}%)` : ''}` : eqLeg?.manometer_max_value ? `Máx. ${fmtPt(eqLeg.manometer_max_value)} bar` : null;
  return { auxTanksText: auxParts.join(', ') || null, manufacturerModel: mfg || null, serialAndYear: serial || null, pumpSummary: pump || null, controlsSummary: ctrl || null, manometerSummary: mano };
}

export async function resolveSprayAuditPdfInput(params: ResolveSprayAuditInputParams): Promise<SprayAuditRawInput> {
  const { user, profile, appVersion, customBrandingEnabled, data, locationName, location, context, activePoint, activeIrd, hourlySeries = [], scaleFactor = 1, minScore = 5, selectedIdx = 0 } = params;
  const uid = user?.id || user?.uid || '';
  const ownerKeys = Array.from(new Set([user?.id, user?.uid].filter((v): v is string => isValidOwnerId(v))));

  const [calibrations, cultures, moments, eqBundle, nzBundle] = uid
    ? await Promise.all([
        loadScopedWeatherCalibrations(uid, ownerKeys), loadScopedWeatherCultures(uid, ownerKeys),
        loadScopedWeatherMoments(uid, ownerKeys), loadScopedWeatherEquipments(uid, ownerKeys),
        loadScopedWeatherNozzles(uid, ownerKeys)
      ])
    : [[], [], [], { v12: [], legacy: [] }, { v12: [], legacy: [] }];

  const cal = context?.calibrationId ? calibrations.find((c) => String(c.id) === String(context.calibrationId)) ?? null : null;
  const chain = cal ? resolveCalibrationChain(cal, cultures, moments, eqBundle.v12, eqBundle.legacy, nzBundle.v12, nzBundle.legacy, data.current) : null;
  const cult = chain?.culture ?? (context?.cultureId ? cultures.find((c) => String(c.id) === String(context.cultureId)) ?? null : null);
  const mom = cult && (cal?.cultureMomentId || cult.active_moment_id)
    ? moments.find((m) => String(m.id) === String(cal?.cultureMomentId ?? cult.active_moment_id)) ?? null : null;
  let momSnap: ProfileCropMomentSnapshot | null = null;
  if (mom?.snapshotJson) { try { momSnap = JSON.parse(mom.snapshotJson) as ProfileCropMomentSnapshot; } catch { /* ignore */ } }

  const eqV12 = cal?.equipmentId ? eqBundle.v12.find((e) => e.id === cal.equipmentId) ?? null : null;
  const eqLeg = !eqV12 && cal?.equipmentId ? eqBundle.legacy.find((e) => String(e.id) === String(cal.equipmentId)) ?? null : null;
  const nzV12 = cal?.nozzleProfileId ? nzBundle.v12.find((n) => n.id === cal.nozzleProfileId) ?? null : null;
  const eqMeta = summarizeEquipmentDetails(eqV12, eqLeg);
  const flowSides = computeLeftRightFlows(nzV12);

  const sim = chain ? computeWhatIfSimulation(chain, {
    speedKmh: chain.baseSpeedKmh, pressureBar: context?.workingPressureBar ?? chain.basePressureBar,
    airflowM3h: chain.baseAirflowM3h, heightVal: chain.baseHeightVal, cdaDiscRpm: chain.baseCdaDiscRpm
  }, data.current) : null;

  const ev = activePoint?.evaluation;
  const ptDir = parseWindDirection(ev?.windDirectionDeg ?? data.current?.windDirectionDeg);
  const dirText = ptDir ? `${ptDir.degrees}° ${ptDir.cardinalOrigin}` : data.current?.windDirectionText || 'N/D';
  const bandLabel = activeIrd !== null ? getIrdOperationalBand(activeIrd).shortLabel : ev?.bandLabelPt || 'Sem avaliação';

  const extProfile = profile as (Profile & { applicator_card?: string; applicatorCard?: string }) | null;
  const fullName = profile ? `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim() : user?.name || '';
  const address = [profile?.address, profile?.postal_code, profile?.city].filter(Boolean).join(', ');
  const barrierParts = [cult?.windbreak_barrier?.replace(/_/g, ' '), cult?.interrow_cover_3d?.replace(/_/g, ' ')].filter(Boolean);
  const companyName = profile?.company_name || user?.farmName || null;

  const irdHourlySeries = hourlySeries.slice(0, 24).map((pt, idx) => ({
    hourLabel: pt.timeFormatted,
    irdPct: pt.evaluation.status === 'VALID' && pt.evaluation.score !== null
      ? Math.round(Math.min(200, Math.max(minScore, pt.evaluation.score * scaleFactor)))
      : null,
    isSelected: idx === selectedIdx
  }));

  return {
    issuedAt: new Date(), appVersion, locationName: location?.name || locationName,
    latitude: cult?.latitude ?? location?.latitude ?? null, longitude: cult?.longitude ?? location?.longitude ?? null,
    customBranding: {
      enabled: customBrandingEnabled,
      entityName: profile?.co_branding?.companyName || companyName || 'DATERRA Smart',
      subtitle: profile?.co_branding?.technicianName || (profile?.nif ? `NIF ${profile.nif}` : null)
    },
    holderName: fullName || user?.name || null, holderEmail: profile?.email || user?.email || null,
    holderPhone: profile?.phone || null, companyName, nif: profile?.nif || null, address: address || null,
    applicatorCard: extProfile?.applicator_card ?? extProfile?.applicatorCard ?? null,
    parcelName: cult?.name || context?.cultureName || locationName, cropName: cult?.crop_type || momSnap?.cultureLabel || null,
    variety: cult?.variety || momSnap?.varietyLabel || null, seasonLabel: cult?.season_label || null,
    areaHa: cult?.area_ha ?? null, trainingSystem: cult?.training_system || cult?.installation_system || null,
    municipalityParish: [cult?.municipality, cult?.parish].filter(Boolean).join(' / ') || cult?.location || null,
    phenologicalStage: mom?.stageLabel || cult?.phenological_stage || cult?.last_phenological_stage || null,
    geometry: chain?.geometryMode ?? cult?.geometry_mode ?? null,
    rowDistanceM: cal?.entrelinhaM ?? momSnap?.rowDistanceM ?? cult?.row_distance_m ?? null,
    canopyHeightM: mom?.canopyHeightM ?? momSnap?.canopyHeightM ?? cult?.canopy_height_m ?? null,
    canopyWidthM: mom?.canopyWidthM ?? momSnap?.canopyWidthM ?? cult?.canopy_width_m ?? null,
    lwaM2Ha: chain?.lwaM2Ha ?? momSnap?.lwaBilateral ?? cult?.last_lwa_m2_ha ?? null,
    trvM3Ha: chain?.trvM3Ha ?? momSnap?.trvPure ?? cult?.last_trv_m3_ha ?? null,
    eppoVolumeLHa: chain?.volumeEppoLHa ?? cal?.volumeRecomendadoEppoLHa ?? cult?.last_spray_volume_lha ?? null,
    sensitiveZoneDistanceM: cult?.sensitive_zone_distance_m ?? null,
    barrierOrCover: barrierParts.join(' · ') || null, slopePct: cult?.parcel_slope_pct ?? null,
    isUav: Boolean(context?.isUavEquipment || chain?.equipKind === 'UAV'),
    equipmentName: eqV12?.name ?? eqLeg?.name ?? context?.equipmentName ?? null,
    equipmentTypeLabel: chain?.equipmentMetaLabel ?? context?.equipmentTypeLabel ?? eqV12?.type ?? null,
    ...eqMeta, tankCapacityL: eqV12?.tankCapacityL ?? eqLeg?.tank_capacity_l ?? null,
    ippLastInspectionDate: eqV12?.iso16122Inspection?.lastInspectionDate ?? eqLeg?.inspection_date ?? null,
    ippExpiryDate: cal?.iso16122?.dataValidadeIpp ?? null,
    airflowConfiguredM3h: cal?.caudalArAplicadoM3H ?? eqV12?.defaultAirflowM3h ?? null,
    airflowOptimalM3h: sim?.optimalAirflowM3h ?? cal?.caudalArOtimoM3H ?? null,
    nozzleProfileName: nzV12?.name ?? context?.nozzleName ?? null,
    nozzleOrSdrt: context?.nozzleName || context?.nozzleType || null,
    nozzleBasePressureBar: nzV12?.referencePressureBar ?? cal?.pressaoBaseBicoBar ?? null,
    activeNozzlesCount: nzV12?.activeSlotsCount ?? cal?.numBicosAtivos ?? null,
    totalNozzlesCount: nzV12?.totalSlotsCount ?? nzV12?.slots.length ?? null,
    totalFlowLMin: sim?.scaledFlowLMin ?? cal?.debitoTotalLMin ?? nzV12?.totalActiveFlowLMin ?? null,
    leftFlowLMin: flowSides.left, rightFlowLMin: flowSides.right,
    symmetryDeviationPct: cal?.iso16122?.simetriaEsqDirPct ?? flowSides.symPct,
    nozzleSlots: nzV12?.slots.map((s) => ({
      position: s.slotLabel, side: s.sectionSide ? (SIDE_LABELS[s.sectionSide] ?? s.sectionSide) : '-',
      modelAngleColor: [s.brand, s.model, s.sprayAngleDeg ? `${s.sprayAngleDeg}°` : null, s.color].filter(Boolean).join(' '),
      isActive: s.isActive, tabulatedFlowLMin: s.flowAtPressureLMin, measuredFlowLMin: s.measuredFlowLMin ?? null
    })) ?? null,
    calibrationName: cal?.nomePerfil ?? context?.calibrationName ?? null,
    pressureBar: context?.workingPressureBar ?? cal?.pressaoBar ?? null,
    speedKmh: cal?.velocidadeKmh ?? eqV12?.defaultSpeedKmh ?? null,
    sprayVolumeLHa: sim?.appliedVolumeLHa ?? cal?.volumeCalibradoLHa ?? null,
    transmissionGear: cal?.relacaoEngrenagem ?? null, engineRpm: cal?.rotacaoMotorRpm ?? null, ptoRpm: cal?.rotacaoTdfRpm ?? null,
    canopyRetentionPct: eqLeg?.machine_efficiency_pct ?? null, sha256Seal: cal?.sha256Seal ?? null,
    operationalAlerts: (sim?.simAlertsPt ?? []).filter((a) => !/^IRD[\s(]/i.test(a.trim())),
    irdScorePct: activeIrd, irdBandLabel: bandLabel, acceptableIrdLimitPct: context?.acceptableIrdLimitPct ?? 75,
    irdHourlySeries,
    windSpeedKmh: ev?.windKmh ?? data.current?.windSpeedKmh ?? null, windGustsKmh: ev?.gustsKmh ?? data.current?.windGustsKmh ?? null,
    windDirectionText: dirText, temperatureC: data.current?.temperatureC ?? null,
    humidityPct: ev?.humidityPct ?? data.current?.humidityPercent ?? null,
    deltaTC: ev?.deltaTC ?? data.current?.deltaT ?? null, precipitationMmH: ev?.precipMm ?? data.current?.precipitationMm ?? null
  };
}
