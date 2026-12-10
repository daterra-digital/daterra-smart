// src/features/application-efficiency/ApplicationEfficiencyModal.tsx
// Modal offline-first de Controlo de Eficiência da Aplicação com Esquema 2D, Lote, Priors e 12 Métricas (<= 135 LOC)

import React from 'react';
import { AlertTriangle, CheckCircle2, Droplets, X } from 'lucide-react';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown.tsx';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData.ts';
import {
  APPLICATION_EFFICIENCY_TITLE, type ApplicationEfficiencyTestRecord,
  type CollectorBrand, type CollectorReadingSource, type EquipmentSprayProtocolId, type ProductActionMode, type TestedLiquidType
} from './application-efficiency.types.ts';
import { EQUIPMENT_SPRAY_PROTOCOLS, PRODUCT_ACTION_MODE_LABELS, getSafeSprayProtocol } from './equipment-spray-protocol.library.ts';
import { OpticalCollectorAnalyzerModal } from './optical/OpticalCollectorAnalyzerModal.tsx';
import { SprayTargetSchemeSvg } from './SprayTargetSchemeSvg.tsx';
import { CollectorBatchImportCard } from './CollectorBatchImportCard.tsx';
import { CollectorMetricsDetailGrid } from './CollectorMetricsDetailGrid.tsx';
import { UavSprayFlightParamsCard } from './UavSprayFlightParamsCard.tsx';
import { useApplicationEfficiencyModal } from './useApplicationEfficiencyModal.ts';

const PROTOCOL_OPTS: CatalogSelectOption[] = (Object.keys(EQUIPMENT_SPRAY_PROTOCOLS) as EquipmentSprayProtocolId[]).map((id) => ({ id, label: EQUIPMENT_SPRAY_PROTOCOLS[id].shortLabel }));
const ACTION_OPTS: CatalogSelectOption[] = (Object.keys(PRODUCT_ACTION_MODE_LABELS) as ProductActionMode[]).map((id) => ({ id, label: PRODUCT_ACTION_MODE_LABELS[id] }));
const SOURCE_OPTS: CatalogSelectOption[] = [
  { id: 'analise_otica_daterra', label: 'Análise Ótica DATERRA Smart' },
  { id: 'registo_manual_laboratorio', label: 'Registo Manual / Laboratório' },
  { id: 'leitor_otico_externo', label: 'Importação de Leitor Ótico Externo' }
];
const BRAND_OPTS: CatalogSelectOption[] = ['Coletor Hidrossensível (WSP)', 'Coletor de Deposição', 'Outro'].map((b) => ({ id: b, label: b }));
const LIQUID_OPTS: CatalogSelectOption[] = [
  { id: 'agua_limpa', label: 'Água limpa (ensaio)' },
  { id: 'calda_fitofarmaceutica', label: 'Calda fitofarmacêutica' },
  { id: 'bioprotecao_nutricao', label: 'Bioproteção / Nutrição foliar' }
];

export interface ApplicationEfficiencyModalProps {
  isOpen: boolean; uid: string; cropId?: number | null; cropName?: string;
  onClose: () => void; onSave: (record: ApplicationEfficiencyTestRecord) => Promise<void>;
}

export const ApplicationEfficiencyModal: React.FC<ApplicationEfficiencyModalProps> = ({
  isOpen, uid, cropId = null, cropName = 'Exploração Geral', onClose, onSave
}) => {
  const vm = useApplicationEfficiencyModal({ isOpen, uid, cropId, cropName, onClose, onSave });
  if (!isOpen) return null;

  const safeProto = getSafeSprayProtocol(vm.protocolType, vm.productActionMode);
  const protoSpec = safeProto.spec;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in" role="dialog" aria-modal="true">
      <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="p-5 bg-[#114037] text-white flex items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200 block">Deposição &amp; Gotas · Análise Ótica DATERRA Smart</span>
            <h3 className="text-base font-black leading-tight mt-0.5 flex items-center gap-2"><Droplets className="w-4 h-4 text-[#3CA64C]" />{APPLICATION_EFFICIENCY_TITLE}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SearchableRoundedDropdown label="Protocolo por Equipamento" value={protoSpec.shortLabel} selectedId={vm.protocolType} options={PROTOCOL_OPTS} usePortal onSelectOption={(o) => { const next = o.id as EquipmentSprayProtocolId; vm.setProtocolType(next); vm.handleModeSwitch(next === 'arboreal_airblast' ? 'vertical_12' : 'horizontal_strip'); }} />
            <SearchableRoundedDropdown label="Modo de Ação do Produto" value={PRODUCT_ACTION_MODE_LABELS[vm.productActionMode]} selectedId={vm.productActionMode} options={ACTION_OPTS} usePortal onSelectOption={(o) => vm.setProductActionMode(o.id as ProductActionMode)} />
          </div>
          <p className="text-[11px] font-semibold text-[#114037] bg-emerald-50/80 border border-emerald-200 rounded-xl px-3.5 py-2">{protoSpec.layoutGuidePt}</p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SearchableRoundedDropdown label="Origem da Leitura" value={SOURCE_OPTS.find((o) => o.id === vm.origemLeitura)?.label ?? ''} selectedId={vm.origemLeitura} options={SOURCE_OPTS} usePortal onSelectOption={(o) => vm.setOrigemLeitura(o.id as CollectorReadingSource)} />
            <SearchableRoundedDropdown label="Tipo de Coletor" value={vm.marcaColetor} selectedId={vm.marcaColetor} options={BRAND_OPTS} usePortal onSelectOption={(o) => vm.setMarcaColetor(o.id as CollectorBrand)} />
            <SearchableRoundedDropdown label="Líquido Ensaiado" value={LIQUID_OPTS.find((o) => o.id === vm.liquidoEnsaiado)?.label ?? ''} selectedId={vm.liquidoEnsaiado} options={LIQUID_OPTS} usePortal onSelectOption={(o) => vm.setLiquidoEnsaiado(o.id as TestedLiquidType)} />
          </div>

          <CollectorBatchImportCard nozzleProfiles={vm.nozzleProfiles} selectedNozzleProfileId={vm.selectedNozzleId} workingPressureBar={vm.workingPressureBar} fanEnabled={vm.fanEnabled} humidadeRelativaPct={vm.humidadePct} activePrior={vm.activePrior} isBatchRunning={vm.isBatchRunning} batchStatusMsg={vm.batchStatusMsg} onSelectNozzleProfile={vm.handleSelectNozzleProfile} onWorkingPressureChange={vm.setWorkingPressureBar} onFanEnabledChange={vm.setFanEnabled} onHumidadeChange={vm.setHumidadePct} onBatchFilesSelected={vm.handleBatchFiles} />

          {vm.showUavParamsCard && <UavSprayFlightParamsCard draft={vm.uavDraft} onChange={vm.updateUavDraft} />}

          <SprayTargetSchemeSvg mode={vm.schemeMode} slots={vm.slots} collectors={vm.collectors} selectedIndex={vm.selectedIndex} minTargetCovPct={safeProto.minCoveragePct} maxTargetCovPct={safeProto.maxCoveragePct} onModeChange={vm.handleModeSwitch} onSelectIndex={vm.setSelectedIndex} onQuickPhotoFile={vm.handleQuickPhoto} onOpenOpticalModal={vm.setOpticalIndex} />

          <div className="p-3.5 rounded-2xl bg-[#114037] text-white grid grid-cols-3 gap-2 text-center">
            <div><span className="text-[10px] text-emerald-200 uppercase font-bold block">Cobertura Média</span><strong className="text-base font-mono tabular-nums">{vm.summary.mediaCoberturaPct.toFixed(1).replace('.', ',')}%</strong></div>
            <div><span className="text-[10px] text-emerald-200 uppercase font-bold block">CV Cobertura</span><strong className="text-base font-mono tabular-nums">{vm.summary.cvCoberturaPct.toFixed(1).replace('.', ',')}%</strong></div>
            <div><span className="text-[10px] text-emerald-200 uppercase font-bold block">Densidade Média</span><strong className="text-base font-mono tabular-nums">{vm.summary.mediaDensidadeGotasCm2.toFixed(0)} imp/cm²</strong></div>
          </div>

          <div className={`p-3 rounded-2xl border text-xs space-y-1 ${vm.diagnostic.status === 'otimo' ? 'bg-emerald-50 border-emerald-200 text-[#114037]' : vm.diagnostic.status === 'critico' ? 'bg-rose-50 border-rose-300 text-rose-900' : 'bg-amber-50 border-amber-300 text-amber-950'}`}>
            <strong className="flex items-center gap-1.5 font-black">{vm.diagnostic.status === 'otimo' ? <CheckCircle2 className="w-4 h-4 text-[#3CA64C] shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}{vm.diagnostic.headlinePt}</strong>
            {vm.diagnostic.findings.map((f) => <p key={f.code} className="text-[11px] font-semibold">{f.messagePt}</p>)}
          </div>

          <CollectorMetricsDetailGrid mode={vm.schemeMode} collectors={vm.collectors} selectedIndex={vm.selectedIndex} activePrior={vm.activePrior} onSelectIndex={vm.setSelectedIndex} onUpdateCollector={vm.updateByIndex} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <label className="block space-y-1"><span className="text-xs font-bold text-[#114037] block">Campanha</span><input type="text" value={vm.campanha} onChange={(e) => vm.setCampanha(e.target.value)} className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 input-mono" /></label>
            <label className="min-h-[42px] flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs font-bold text-slate-800 mt-4 sm:mt-5"><input type="checkbox" checked={vm.loteDentroValidade} onChange={(e) => vm.setLoteDentroValidade(e.target.checked)} className="w-4 h-4 accent-[#114037] rounded" /><span>Lote de coletores dentro da validade</span></label>
          </div>
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button type="button" onClick={onClose} className="min-h-[48px] px-4 rounded-2xl bg-white border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer touch-target">Cancelar</button>
          <button type="button" disabled={vm.isSaving || vm.isBatchRunning} onClick={() => { void vm.handleSave(); }} className="min-h-[48px] px-5 rounded-2xl bg-[#3CA64C] hover:bg-[#329040] text-white font-black text-xs cursor-pointer touch-target disabled:opacity-50">{vm.isSaving ? 'A guardar…' : 'Guardar Ensaio'}</button>
        </div>
      </div>

      <OpticalCollectorAnalyzerModal isOpen={vm.opticalIndex !== null} collectorLabel={vm.collectors.find((c) => c.index === vm.opticalIndex)?.label ?? 'Coletor'} testedLiquid={vm.liquidoEnsaiado} initialPhotoBlob={vm.collectors.find((c) => c.index === vm.opticalIndex)?.photoBlob ?? null} nozzlePrior={vm.activePrior} humidadeRelativaPct={vm.rhVal} onClose={() => vm.setOpticalIndex(null)} onApplyResult={(res, blob) => { if (vm.opticalIndex !== null) vm.applyOpticalResult(vm.opticalIndex, res, blob); }} />
    </div>
  );
};
