// src/features/application-efficiency/useApplicationEfficiencyModal.ts
// Hook de estado do Estúdio de 4 Passos (Criação + Edição de ensaios guardados, HD, Priors CDA/Bar & ISO 16122) (<= 195 LOC)

import { useEffect, useMemo, useState } from 'react';
import { resolveNozzleAtomizationType, type NozzleProfile } from '../../schemas/nozzle-profile.schema.ts';
import { listScopedNozzleProfiles } from '../settings/nozzles/services/nozzleProfileStorage.ts';
import { enrichCollectorMetrics, summarizeApplicationEfficiency } from './application-efficiency.service.ts';
import type {
  ApplicationEfficiencyCollector, ApplicationEfficiencyTestRecord,
  CollectorBrand, CollectorReadingSource, EquipmentSprayProtocolId, ProductActionMode, TestedLiquidType
} from './application-efficiency.types.ts';
import { evaluateSprayEfficiencyDiagnostic } from './equipment-spray-protocol.library.ts';
import { getSlotsForSchemeMode, type TargetSchemeMode, type VegetativePhaseId } from './target-scheme.positions.ts';
import { mapBatchFilesToPositions } from './batch-filename-parser.helper.ts';
import { analyzeCollectorBlob } from './optical/optical-image-decode.helper.ts';
import type { OpticalAnalysisResult } from './optical/optical-droplet-segmentation.engine.ts';
import type { AirflowAndNozzleCheckData } from './airflow-and-nozzle-check.helper.ts';
import {
  buildCollectorsForSlots, buildUavTelemetryFromDraft, DEFAULT_AIRFLOW_CHECK, formatStudioPriorSummary,
  formatStudioSymmetrySummary, hydrateCollectorsFromRecord, hydrateUavDraftFromRecord,
  resolveStudioActivePrior, type UavFlightTelemetryDraft
} from './efficiency-studio.helper.ts';

const toOptNum = (s: string): number | null => { const n = Number(s); return s.trim() && Number.isFinite(n) && n > 0 ? n : null; };

export interface UseApplicationEfficiencyModalArgs {
  isOpen: boolean; uid: string; cropId?: number | null; cropName: string;
  initialRecord?: ApplicationEfficiencyTestRecord | null;
  onClose: () => void; onSave: (record: ApplicationEfficiencyTestRecord) => Promise<void>;
}

export function useApplicationEfficiencyModal({ isOpen, uid, cropId = null, cropName, initialRecord = null, onClose, onSave }: UseApplicationEfficiencyModalArgs) {
  const initMode: TargetSchemeMode = initialRecord?.schemeMode ?? 'vertical_12';
  const [assayTitle, setAssayTitle] = useState(initialRecord?.assayTitle ?? '');
  const [subBlockCode, setSubBlockCode] = useState(initialRecord?.subBlockCode ?? '');
  const [linkedInspectionId, setLinkedInspectionId] = useState(initialRecord?.linkedInspectionId ? String(initialRecord.linkedInspectionId) : '');
  const [protocolType, setProtocolType] = useState<EquipmentSprayProtocolId>(initialRecord?.protocolType ?? 'arboreal_airblast');
  const [schemeMode, setSchemeMode] = useState<TargetSchemeMode>(initMode);
  const [vegetativePhase, setVegetativePhase] = useState<VegetativePhaseId>(initialRecord?.vegetativePhase ?? 'media');
  const [productActionMode, setProductActionMode] = useState<ProductActionMode>(initialRecord?.productActionMode ?? 'contacto');
  const [origemLeitura, setOrigemLeitura] = useState<CollectorReadingSource>(initialRecord?.origemLeitura ?? 'analise_otica_daterra');
  const [marcaColetor, setMarcaColetor] = useState<CollectorBrand>(initialRecord?.marcaColetor ?? 'Coletor Hidrossensível (WSP)');
  const [liquidoEnsaiado, setLiquidoEnsaiado] = useState<TestedLiquidType>(initialRecord?.liquidoEnsaiado ?? 'agua_limpa');
  const [loteDentroValidade, setLoteDentroValidade] = useState(initialRecord?.loteDentroValidade ?? true);
  const [campanha, setCampanha] = useState(initialRecord?.campanha ?? String(new Date().getFullYear()));
  const [dataEnsaio, setDataEnsaio] = useState<string | null>(initialRecord?.dataEnsaio ?? null);
  const [collectors, setCollectors] = useState<ApplicationEfficiencyCollector[]>(() => hydrateCollectorsFromRecord(initialRecord, initMode));
  const [selectedIndex, setSelectedIndex] = useState(1);
  const [opticalIndex, setOpticalIndex] = useState<number | null>(null);
  const [nozzleProfiles, setNozzleProfiles] = useState<NozzleProfile[]>([]);
  const [selectedNozzleId, setSelectedNozzleId] = useState('');
  const [workingPressureBar, setWorkingPressureBar] = useState(initialRecord?.pressaoBar ? String(initialRecord.pressaoBar) : '10');
  const [fanEnabled, setFanEnabled] = useState(true);
  const [humidadePct, setHumidadePct] = useState(initialRecord?.meteorologia?.humidadeRelativaPct ? String(initialRecord.meteorologia.humidadeRelativaPct) : '');
  const [uavDraft, setUavDraft] = useState<UavFlightTelemetryDraft>(() => hydrateUavDraftFromRecord(initialRecord));
  const [airflowCheck, setAirflowCheck] = useState<AirflowAndNozzleCheckData>(() => initialRecord?.airflowAndNozzleCheck ?? DEFAULT_AIRFLOW_CHECK);
  const [technicalConclusionsPt, setTechnicalConclusionsPt] = useState(initialRecord?.technicalConclusionsPt ?? '');
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchStatusMsg, setBatchStatusMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !uid) return;
    listScopedNozzleProfiles(uid).then(setNozzleProfiles).catch(() => setNozzleProfiles([]));
  }, [isOpen, uid]);

  const selectedProfile = useMemo(() => nozzleProfiles.find((p) => p.id === selectedNozzleId) ?? null, [nozzleProfiles, selectedNozzleId]);
  const showUavParamsCard = protocolType === 'uav_drone' || resolveNozzleAtomizationType(selectedProfile) === 'centrifugal_cda';
  const rhVal = toOptNum(humidadePct);
  const slots = useMemo(() => getSlotsForSchemeMode(schemeMode, true), [schemeMode]);

  const activePrior = useMemo(
    () => resolveStudioActivePrior({ selectedProfile, showUavParamsCard, uavDraft, workingPressureBar, fanEnabled, rhVal }),
    [selectedProfile, showUavParamsCard, uavDraft, workingPressureBar, fanEnabled, rhVal]
  );

  // Exclui coletores de deriva no solo (D1E/D1D) da média foliar da copa
  const activeCanopyCollectors = useMemo(() => {
    const filled = collectors.filter((c) => c.positionCode !== 'D1E' && c.positionCode !== 'D1D' && (c.analyzed || c.coberturaPct > 0 || c.densidadeGotasCm2 > 0));
    return filled.length > 0 ? filled : collectors.filter((c) => c.positionCode !== 'D1E' && c.positionCode !== 'D1D');
  }, [collectors]);
  const summary = useMemo(() => summarizeApplicationEfficiency(activeCanopyCollectors, { loteDentroValidade }), [activeCanopyCollectors, loteDentroValidade]);
  const diagnostic = useMemo(() => {
    const dmvs = activeCanopyCollectors.map((c) => c.dmvUm).filter((v): v is number => typeof v === 'number' && v > 0);
    const avgDmv = dmvs.length ? dmvs.reduce((a, b) => a + b, 0) / dmvs.length : null;
    const maxDrift = activeCanopyCollectors.reduce((m, c) => Math.max(m, c.riscoDerivaPct ?? 0), 0) || null;
    return evaluateSprayEfficiencyDiagnostic(summary, protocolType, productActionMode, { dmvUm: avgDmv, riscoDerivaPct: maxDrift });
  }, [summary, protocolType, productActionMode, activeCanopyCollectors]);

  const handleSelectNozzleProfile = (id: string) => {
    setSelectedNozzleId(id);
    const found = nozzleProfiles.find((p) => p.id === id);
    if (!found) return;
    if (found.referencePressureBar > 0) setWorkingPressureBar(String(found.referencePressureBar));
    const atom = resolveNozzleAtomizationType(found);
    if (atom === 'centrifugal_cda' || found.equipmentType === 'UAV_DRONE') {
      setUavDraft((prev) => ({
        ...prev, atomizationType: atom, rotorRpm: String(found.rotorRpm ?? found.uavRotaryRpm ?? prev.rotorRpm),
        targetVmdUm: String(found.targetVmdUm ?? found.uavTargetDv50Um ?? prev.targetVmdUm),
        pumpFlowLMin: found.pumpFlowRateLMin ? String(found.pumpFlowRateLMin) : prev.pumpFlowLMin,
        flightSpeedMs: found.recommendedFlightSpeedMs ? String(found.recommendedFlightSpeedMs) : prev.flightSpeedMs,
        swathWidthM: found.recommendedSwathWidthM ? String(found.recommendedSwathWidthM) : prev.swathWidthM
      }));
    }
  };

  const handleModeSwitch = (next: TargetSchemeMode) => {
    setSchemeMode(next);
    setCollectors(buildCollectorsForSlots(getSlotsForSchemeMode(next, true)));
    setSelectedIndex(1); setBatchStatusMsg(null);
  };
  const updateByIndex = (index: number, patch: Partial<ApplicationEfficiencyCollector>) => {
    setCollectors((prev) => prev.map((c) => (c.index === index ? { ...c, ...patch } : c)));
  };
  const applyOpticalResult = (index: number, res: OpticalAnalysisResult, blob: Blob | null) => {
    setOrigemLeitura('analise_otica_daterra');
    updateByIndex(index, {
      photoBlob: blob, overlayDataUrl: res.overlayDataUrl, analyzed: true, coberturaPct: res.coberturaPct,
      densidadeGotasCm2: res.densidadeGotasCm2, dmvUm: res.dmvUm, dmnUm: res.dmnUm, dv01Um: res.dv01Um, dv09Um: res.dv09Um,
      menorGotaUm: res.menorGotaUm, maiorGotaUm: res.maiorGotaUm, amplitudeRelativa: res.amplitudeRelativa,
      coeficienteDispersao: res.coeficienteDispersao, dropletClassPt: res.dropletClassPt, volumeDepositadoLHa: res.volumeDepositadoLHa,
      riscoDerivaPct: res.riscoDerivaPct, filteredArtifactsCount: res.filteredArtifactsCount, lowResolutionWarning: res.lowResolutionWarning
    });
  };
  const handleQuickPhoto = async (index: number, file: File) => {
    setIsBatchRunning(true);
    const code = slots.find((s) => s.index === index)?.code ?? String(index).padStart(2, '0');
    setBatchStatusMsg(`A analisar ${code} (HD 1800 px + Top-Hat)…`);
    try {
      const res = await analyzeCollectorBlob(file, { testedLiquid: liquidoEnsaiado, nozzlePrior: activePrior, humidadeRelativaPct: rhVal });
      applyOpticalResult(index, res, file);
      setBatchStatusMsg(`Posição ${code} analisada (${res.coberturaPct.toFixed(1).replace('.', ',')}% · ${Math.round(res.densidadeGotasCm2)} imp/cm²).`);
    } catch { setBatchStatusMsg('Não foi possível ler a imagem selecionada.'); }
    finally { setIsBatchRunning(false); }
  };
  const handleBatchFiles = async (files: File[]) => {
    const mapped = mapBatchFilesToPositions(files, slots.length);
    const firstDate = mapped.find((m) => m.parsed.dateIso)?.parsed.dateIso ?? null;
    if (firstDate) setDataEnsaio(firstDate);
    setIsBatchRunning(true);
    let okCount = 0;
    for (const item of mapped) {
      const code = item.parsed.positionCode ?? String(item.assignedIndex).padStart(2, '0');
      setBatchStatusMsg(`A analisar lote (${okCount + 1}/${mapped.length}) — ${code}…`);
      try {
        const res = await analyzeCollectorBlob(item.file, { testedLiquid: liquidoEnsaiado, nozzlePrior: activePrior, humidadeRelativaPct: rhVal });
        applyOpticalResult(item.assignedIndex, res, item.file);
        okCount += 1;
      } catch { /* ignora ficheiro inválido no lote */ }
    }
    setBatchStatusMsg(`${okCount}/${mapped.length} coletor(es) analisado(s)${firstDate ? ` · Ensaio ${firstDate}` : ''}.`);
    setIsBatchRunning(false);
  };
  const handleSave = async (linkedInspectionTitle?: string) => {
    if (!uid || isSaving) return;
    setIsSaving(true);
    try {
      const filledAll = collectors.filter((c) => c.analyzed || c.coberturaPct > 0 || c.densidadeGotasCm2 > 0);
      const toPersist = (filledAll.length > 0 ? filledAll : activeCanopyCollectors).map(enrichCollectorMetrics);
      const canopyForSum = toPersist.filter((c) => c.positionCode !== 'D1E' && c.positionCode !== 'D1D');
      const now = new Date().toISOString();
      await onSave({
        ...(initialRecord?.id != null ? { id: initialRecord.id } : {}),
        uid, createdAt: initialRecord?.createdAt ?? now, updatedAt: now, cropId, cropName,
        assayTitle: assayTitle.trim() || undefined, subBlockCode: subBlockCode || undefined,
        linkedInspectionId: linkedInspectionId ? Number(linkedInspectionId) : null, linkedInspectionTitle,
        campanha: campanha.trim() || undefined, protocolType, productActionMode, schemeMode, vegetativePhase, dataEnsaio,
        diagnosticHeadlinePt: diagnostic.headlinePt, nozzleLabel: activePrior?.sourceLabel,
        pressaoBar: activePrior?.atomizationType === 'hydraulic' ? activePrior.workingPressureBar : null,
        nozzlePriorSummaryPt: formatStudioPriorSummary(activePrior), symmetrySummaryPt: formatStudioSymmetrySummary(schemeMode, collectors),
        uavTelemetry: showUavParamsCard ? buildUavTelemetryFromDraft(uavDraft) : null,
        airflowAndNozzleCheck: airflowCheck, technicalConclusionsPt: technicalConclusionsPt.trim() || undefined,
        liquidoEnsaiado, meteorologia: { humidadeRelativaPct: rhVal }, origemLeitura, marcaColetor, loteDentroValidade,
        posicaoAlvo: schemeMode === 'vertical_12' ? 'copa_media' : 'solo_entrelinha',
        collectors: toPersist, summary: summarizeApplicationEfficiency(canopyForSum.length ? canopyForSum : toPersist, { loteDentroValidade })
      });
      onClose();
    } finally { setIsSaving(false); }
  };

  return {
    assayTitle, setAssayTitle, subBlockCode, setSubBlockCode, linkedInspectionId, setLinkedInspectionId,
    protocolType, setProtocolType, schemeMode, vegetativePhase, setVegetativePhase, productActionMode, setProductActionMode,
    origemLeitura, setOrigemLeitura, marcaColetor, setMarcaColetor, liquidoEnsaiado, setLiquidoEnsaiado,
    loteDentroValidade, setLoteDentroValidade, campanha, setCampanha, collectors, selectedIndex, setSelectedIndex,
    opticalIndex, setOpticalIndex, nozzleProfiles, selectedNozzleId, handleSelectNozzleProfile, workingPressureBar, setWorkingPressureBar,
    fanEnabled, setFanEnabled, humidadePct, setHumidadePct, uavDraft, updateUavDraft: (p: Partial<UavFlightTelemetryDraft>) => setUavDraft((prev) => ({ ...prev, ...p })),
    airflowCheck, setAirflowCheck, technicalConclusionsPt, setTechnicalConclusionsPt,
    showUavParamsCard, isBatchRunning, batchStatusMsg, isSaving, slots, activePrior, summary, diagnostic, rhVal,
    handleModeSwitch, updateByIndex, applyOpticalResult, handleQuickPhoto, handleBatchFiles, handleSave
  };
}
