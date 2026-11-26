// src/features/application-efficiency/ApplicationEfficiencyInlineEditor.tsx
// Estúdio Eficiência da Aplicação em Stepper Horizontal Limpo de 4 Passos (Criação & Edição Inline, zero popup) (<= 145 LOC)

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Save } from 'lucide-react';
import type { CultureSubBlock } from '../../db/types.ts';
import type { FieldInspectionRecord } from '../field-inspections/field-inspection.types.ts';
import type { ApplicationEfficiencyTestRecord, EquipmentSprayProtocolId } from './application-efficiency.types.ts';
import { getSafeSprayProtocol } from './equipment-spray-protocol.library.ts';
import { OpticalCollectorAnalyzerModal } from './optical/OpticalCollectorAnalyzerModal.tsx';
import { SprayTargetSchemeSvg } from './SprayTargetSchemeSvg.tsx';
import { CollectorBatchImportCard } from './CollectorBatchImportCard.tsx';
import { EfficiencyStepContext } from './EfficiencyStepContext.tsx';
import { EfficiencyStepGranulometryTable } from './EfficiencyStepGranulometryTable.tsx';
import { EfficiencyStepSynthesis } from './EfficiencyStepSynthesis.tsx';
import { useApplicationEfficiencyModal } from './useApplicationEfficiencyModal.ts';

const STUDIO_STEPS = [
  { num: 1, title: 'Contexto & Máquina' },
  { num: 2, title: 'Esquema & Coletores' },
  { num: 3, title: 'Granulometria & Balanço' },
  { num: 4, title: 'Síntese & Conclusões' }
] as const;

export interface ApplicationEfficiencyInlineEditorProps {
  uid: string;
  cropId: number | null;
  cropName: string;
  subBlocks?: readonly CultureSubBlock[];
  inspections?: readonly FieldInspectionRecord[];
  initialRecord?: ApplicationEfficiencyTestRecord | null;
  onCancel: () => void;
  onSave: (record: ApplicationEfficiencyTestRecord) => Promise<void>;
}

export const ApplicationEfficiencyInlineEditor: React.FC<ApplicationEfficiencyInlineEditorProps> = ({
  uid, cropId, cropName, subBlocks = [], inspections = [], initialRecord = null, onCancel, onSave
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(initialRecord ? 2 : 1);
  const vm = useApplicationEfficiencyModal({ isOpen: true, uid, cropId, cropName, initialRecord, onClose: onCancel, onSave });
  const safeProto = getSafeSprayProtocol(vm.protocolType, vm.productActionMode);
  const linkedTitle = inspections.find((i) => String(i.id) === vm.linkedInspectionId)?.title;

  const triggerSave = () => { void vm.handleSave(linkedTitle); };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <button type="button" onClick={onCancel} className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#114037] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
            <ChevronLeft className="w-4 h-4" /><span>Ensaios</span>
          </button>
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#3CA64C] block">
              {initialRecord ? 'A editar ensaio guardado' : 'Novo Ensaio · Estúdio 4 Passos'}
            </span>
            <h4 className="text-xs sm:text-sm font-black text-[#114037] truncate">{vm.assayTitle || cropName}</h4>
          </div>
        </div>
        <button type="button" disabled={vm.isSaving || vm.isBatchRunning} onClick={triggerSave} className="min-h-[40px] px-4 rounded-xl bg-[#3CA64C] hover:bg-[#329040] text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 touch-target">
          <Save className="w-4 h-4" /><span>{vm.isSaving ? 'A guardar…' : 'Guardar Ensaio'}</span>
        </button>
      </div>

      {/* Stepper Horizontal Limpo de 4 Passos */}
      <nav aria-label="Passos do Estúdio de Eficiência" className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {STUDIO_STEPS.map((s) => {
          const active = step === s.num;
          return (
            <button key={s.num} type="button" onClick={() => setStep(s.num)} className={`min-h-[44px] px-3 py-2 rounded-2xl border text-left flex items-center gap-2 cursor-pointer transition-all ${active ? 'bg-[#114037] text-white border-[#114037] shadow-xs' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50/60'}`}>
              <span className={`w-6 h-6 rounded-full text-[11px] font-mono font-black flex items-center justify-center shrink-0 ${active ? 'bg-[#3CA64C] text-white' : 'bg-white border border-slate-300 text-[#114037]'}`}>{s.num}</span>
              <span className="text-[11px] font-extrabold leading-tight truncate">{s.title}</span>
            </button>
          );
        })}
      </nav>

      {step === 1 && (
        <EfficiencyStepContext
          assayTitle={vm.assayTitle} campanha={vm.campanha} subBlockCode={vm.subBlockCode} subBlocks={subBlocks}
          linkedInspectionId={vm.linkedInspectionId} inspections={inspections} protocolType={vm.protocolType}
          productActionMode={vm.productActionMode} origemLeitura={vm.origemLeitura} marcaColetor={vm.marcaColetor}
          liquidoEnsaiado={vm.liquidoEnsaiado} loteDentroValidade={vm.loteDentroValidade} nozzleProfiles={vm.nozzleProfiles}
          selectedNozzleId={vm.selectedNozzleId} showUavParamsCard={vm.showUavParamsCard} uavDraft={vm.uavDraft}
          airflowCheck={vm.airflowCheck} onChangeAssayTitle={vm.setAssayTitle} onChangeCampanha={vm.setCampanha}
          onChangeSubBlock={vm.setSubBlockCode} onChangeLinkedInspection={vm.setLinkedInspectionId}
          onSelectProtocol={(next: EquipmentSprayProtocolId) => { vm.setProtocolType(next); vm.handleModeSwitch(next === 'arboreal_airblast' ? 'vertical_12' : 'horizontal_plants'); }}
          onSelectActionMode={vm.setProductActionMode} onSelectSource={vm.setOrigemLeitura} onSelectBrand={vm.setMarcaColetor}
          onSelectLiquid={vm.setLiquidoEnsaiado} onChangeValidLot={vm.setLoteDentroValidade}
          onSelectNozzleProfile={vm.handleSelectNozzleProfile} onUpdateUavDraft={vm.updateUavDraft} onChangeAirflowCheck={vm.setAirflowCheck}
        />
      )}

      {step === 2 && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-7">
            <SprayTargetSchemeSvg
              mode={vm.schemeMode} vegetativePhase={vm.vegetativePhase} slots={vm.slots} collectors={vm.collectors}
              selectedIndex={vm.selectedIndex} minTargetCovPct={safeProto.minCoveragePct} maxTargetCovPct={safeProto.maxCoveragePct}
              onModeChange={vm.handleModeSwitch} onVegetativePhaseChange={vm.setVegetativePhase}
              onSelectIndex={vm.setSelectedIndex} onQuickPhotoFile={vm.handleQuickPhoto} onOpenOpticalModal={vm.setOpticalIndex}
            />
          </div>
          <div className="xl:col-span-5 space-y-3">
            <div className="p-3 rounded-2xl bg-[#114037] text-white grid grid-cols-3 gap-2 text-center">
              <div><span className="text-[9px] text-emerald-200 uppercase font-bold block">1. Cobertura</span><strong className="text-sm font-mono">{vm.summary.mediaCoberturaPct.toFixed(1).replace('.', ',')}%</strong></div>
              <div><span className="text-[9px] text-emerald-200 uppercase font-bold block">2. Densidade</span><strong className="text-sm font-mono">{Math.round(vm.summary.mediaDensidadeGotasCm2)} imp/cm²</strong></div>
              <div><span className="text-[9px] text-emerald-200 uppercase font-bold block">3. CV (%)</span><strong className="text-sm font-mono">{vm.summary.cvCoberturaPct.toFixed(1).replace('.', ',')}%</strong></div>
            </div>
            <CollectorBatchImportCard
              nozzleProfiles={vm.nozzleProfiles} selectedNozzleProfileId={vm.selectedNozzleId} workingPressureBar={vm.workingPressureBar}
              fanEnabled={vm.fanEnabled} humidadeRelativaPct={vm.humidadePct} activePrior={vm.activePrior}
              isBatchRunning={vm.isBatchRunning} batchStatusMsg={vm.batchStatusMsg} onSelectNozzleProfile={vm.handleSelectNozzleProfile}
              onWorkingPressureChange={vm.setWorkingPressureBar} onFanEnabledChange={vm.setFanEnabled}
              onHumidadeChange={vm.setHumidadePct} onBatchFilesSelected={vm.handleBatchFiles}
            />
          </div>
        </div>
      )}

      {step === 3 && (
        <EfficiencyStepGranulometryTable
          mode={vm.schemeMode} collectors={vm.collectors} selectedIndex={vm.selectedIndex}
          activePrior={vm.activePrior} onSelectIndex={vm.setSelectedIndex} onUpdateCollector={vm.updateByIndex}
        />
      )}

      {step === 4 && (
        <EfficiencyStepSynthesis
          cropId={cropId} assayTitle={vm.assayTitle} collectors={vm.collectors} summary={vm.summary}
          diagnostic={vm.diagnostic} technicalConclusionsPt={vm.technicalConclusionsPt} isSaving={vm.isSaving}
          onChangeConclusions={vm.setTechnicalConclusionsPt} onSave={triggerSave}
        />
      )}

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <button type="button" disabled={step === 1} onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)} className="min-h-[42px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#114037] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40">
          <ChevronLeft className="w-4 h-4" /><span>Passo Anterior</span>
        </button>
        {step < 4 && (
          <button type="button" onClick={() => setStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4)} className="min-h-[42px] px-4 rounded-xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer">
            <span>Passo Seguinte</span><ChevronRight className="w-4 h-4 text-[#3CA64C]" />
          </button>
        )}
      </div>

      <OpticalCollectorAnalyzerModal isOpen={vm.opticalIndex !== null} collectorLabel={vm.collectors.find((c) => c.index === vm.opticalIndex)?.label ?? 'Coletor'} testedLiquid={vm.liquidoEnsaiado} initialPhotoBlob={vm.collectors.find((c) => c.index === vm.opticalIndex)?.photoBlob ?? null} nozzlePrior={vm.activePrior} humidadeRelativaPct={vm.rhVal} onClose={() => vm.setOpticalIndex(null)} onApplyResult={(res, blob) => { if (vm.opticalIndex !== null) vm.applyOpticalResult(vm.opticalIndex, res, blob); }} />
    </div>
  );
};
