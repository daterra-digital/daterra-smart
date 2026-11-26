// src/features/application-efficiency/CollectorBatchImportCard.tsx
// Cartão de instruções de captura, importação em lote (AAAA-MM-DD_01..12) e priors de bicos dos perfis (<= 175 LOC)

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FolderUp, HelpCircle, SlidersHorizontal } from 'lucide-react';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown.tsx';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData.ts';
import { resolveNozzleAtomizationType, type NozzleProfile } from '../../schemas/nozzle-profile.schema.ts';
import type { NozzleHydraulicPrior } from './nozzle-hydraulic-priors.helper.ts';

export interface CollectorBatchImportCardProps {
  nozzleProfiles: readonly NozzleProfile[];
  selectedNozzleProfileId: string;
  workingPressureBar: string;
  fanEnabled: boolean;
  humidadeRelativaPct: string;
  activePrior: NozzleHydraulicPrior | null;
  isBatchRunning: boolean;
  batchStatusMsg: string | null;
  onSelectNozzleProfile: (profileId: string) => void;
  onWorkingPressureChange: (val: string) => void;
  onFanEnabledChange: (val: boolean) => void;
  onHumidadeChange: (val: string) => void;
  onBatchFilesSelected: (files: File[]) => void;
}

export const CollectorBatchImportCard: React.FC<CollectorBatchImportCardProps> = ({
  nozzleProfiles, selectedNozzleProfileId, workingPressureBar, fanEnabled, humidadeRelativaPct,
  activePrior, isBatchRunning, batchStatusMsg,
  onSelectNozzleProfile, onWorkingPressureChange, onFanEnabledChange, onHumidadeChange, onBatchFilesSelected
}) => {
  const [guideOpen, setGuideOpen] = useState(true);
  const [priorsOpen, setPriorsOpen] = useState(false);

  const nozzleOptions: CatalogSelectOption[] = [
    { id: '', label: 'Sem perfil de bico (análise ótica independente)' },
    ...nozzleProfiles.map((p) => {
      const isCda = resolveNozzleAtomizationType(p) === 'centrifugal_cda';
      const specTag = isCda
        ? `CDA · ${Math.round(p.rotorRpm ?? p.uavRotaryRpm ?? 9500)} RPM · VMD ${Math.round(p.targetVmdUm ?? p.uavTargetDv50Um ?? 180)} µm`
        : `${p.referencePressureBar} bar`;
      return { id: p.id, label: `${p.name} (${specTag})` };
    })
  ];
  const isPriorCda = activePrior?.atomizationType === 'centrifugal_cda';

  const selectedLabel =
    nozzleOptions.find((o) => o.id === selectedNozzleProfileId)?.label ?? nozzleOptions[0].label;

  return (
    <div className="space-y-2.5">
      <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setGuideOpen((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <span className="text-xs font-black text-[#114037] inline-flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-[#1D734B] shrink-0" />
            Como Fotografar e Importar Coletores (Individual ou em Lote)
          </span>
          {guideOpen ? <ChevronUp className="w-4 h-4 text-[#114037]" /> : <ChevronDown className="w-4 h-4 text-[#114037]" />}
        </button>

        {guideOpen && (
          <div className="px-3.5 pb-3.5 space-y-2.5 text-[11px] text-slate-700 border-t border-emerald-200/70 pt-2.5">
            <p>
              <strong className="text-[#114037]">Opção A — No Campo (Câmara Direta):</strong> Toque numa posição no esquema 2D (<code>01</code> a <code>12</code>) e prima <em>Fotografar</em> para capturar o Coletor Hidrossensível (WSP) diretamente com a câmara traseira.
            </p>
            <p>
              <strong className="text-[#114037]">Opção B — Importação em Lote (Várias Fotos de Uma Vez):</strong> Nomeie os ficheiros com o formato simples{' '}
              <code className="px-1.5 py-0.5 rounded bg-white border border-emerald-200 font-mono text-[#114037]">AAAA-MM-DD_01.png</code> até{' '}
              <code className="px-1.5 py-0.5 rounded bg-white border border-emerald-200 font-mono text-[#114037]">AAAA-MM-DD_12.png</code>{' '}
              e deriva no solo <code>_D1E</code> / <code>_D1D</code> (aceita <code>.jpg</code>/<code>.webp</code>). O DATERRA Smart atribui automaticamente cada foto ao esquema 2D.
            </p>
            <div className="flex items-center gap-2.5 flex-wrap pt-0.5">
              <label className="min-h-[44px] px-4 rounded-xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer touch-target">
                <FolderUp className="w-4 h-4 text-[#3CA64C]" />
                <span>{isBatchRunning ? 'A analisar lote (Análise Ótica DATERRA Smart)…' : 'Importar Lote de Coletores (01–12)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={isBatchRunning}
                  className="hidden"
                  onChange={(e) => {
                    const list = Array.from(e.target.files ?? []);
                    if (list.length > 0) onBatchFilesSelected(list);
                    e.target.value = '';
                  }}
                />
              </label>
              {batchStatusMsg && <span className="text-[11px] font-bold text-[#114037]">{batchStatusMsg}</span>}
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setPriorsOpen((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <span className="text-xs font-black text-[#114037] inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-[#1D734B] shrink-0" />
            Priors Hidráulicos de Bicos &amp; Humidade Relativa (Opcional)
          </span>
          {priorsOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
        </button>

        {priorsOpen && (
          <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-100 space-y-2.5">
            <SearchableRoundedDropdown
              label="Perfil de Bico / Calibração (ex.: Albuz ATR)"
              value={selectedLabel}
              selectedId={selectedNozzleProfileId}
              options={nozzleOptions}
              usePortal
              onSelectOption={(opt) => onSelectNozzleProfile(opt.id)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              {isPriorCda ? (
                <div className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[10px] font-black text-[#114037] flex items-center">
                  Atomização Centrífuga (Sem Pressão Hidráulica)
                </div>
              ) : (
                <label className="text-[11px] font-bold text-[#114037] block">
                  Pressão Trabalho (bar)
                  <input type="number" step="0.5" min="1" max="40" value={workingPressureBar} onChange={(e) => onWorkingPressureChange(e.target.value)} className="mt-1 w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 bg-white font-mono text-xs" />
                </label>
              )}
              <label className="text-[11px] font-bold text-[#114037] block">
                Humidade Relativa (%)
                <input type="number" step="1" min="15" max="100" value={humidadeRelativaPct} placeholder="ex.: 60" onChange={(e) => onHumidadeChange(e.target.value)} className="mt-1 w-full min-h-[40px] px-2.5 rounded-xl border border-slate-200 bg-white font-mono text-xs" />
              </label>
              <label className="min-h-[40px] px-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                <input type="checkbox" checked={fanEnabled} onChange={(e) => onFanEnabledChange(e.target.checked)} className="w-4 h-4 accent-[#114037] rounded" />
                <span>Ventilador ligado</span>
              </label>
            </div>
            {activePrior && (
              <p className="text-[11px] font-semibold text-[#114037] bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                {isPriorCda
                  ? `Espetro CDA esperado (${activePrior.sourceLabel} · ${activePrior.rotorRpm ?? 'N/D'} RPM · Alt. ${activePrior.flightHeightM ?? 'N/D'} m): `
                  : `Espetro nominal esperado (${activePrior.sourceLabel} @ ${activePrior.workingPressureBar} bar): `}
                <strong className="font-mono">Dv10 {activePrior.expectedDv10Um} µm · Dv50 {activePrior.expectedDv50Um} µm · Dv90 {activePrior.expectedDv90Um} µm</strong>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
