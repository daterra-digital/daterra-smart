// src/features/application-efficiency/EfficiencyStepContext.tsx
// Passo 1 do Estúdio Eficiência da Aplicação: Contexto, Modalidade, Máquina, UAV & Calibração Auxiliar ISO 16122 (<= 160 LOC)

import React from 'react';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown.tsx';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData.ts';
import type { CultureSubBlock } from '../../db/types.ts';
import type { FieldInspectionRecord } from '../field-inspections/field-inspection.types.ts';
import type {
  CollectorBrand, CollectorReadingSource, EquipmentSprayProtocolId, ProductActionMode, TestedLiquidType
} from './application-efficiency.types.ts';
import { EQUIPMENT_SPRAY_PROTOCOLS, PRODUCT_ACTION_MODE_LABELS } from './equipment-spray-protocol.library.ts';
import type { AirflowAndNozzleCheckData } from './airflow-and-nozzle-check.helper.ts';
import { AirflowAndNozzleCheckCard } from './AirflowAndNozzleCheckCard.tsx';
import { UavSprayFlightParamsCard, type UavFlightTelemetryDraft } from './UavSprayFlightParamsCard.tsx';
import type { NozzleProfile } from '../../schemas/nozzle-profile.schema.ts';
import { resolveNozzleAtomizationType } from '../../schemas/nozzle-profile.schema.ts';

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

export interface EfficiencyStepContextProps {
  assayTitle: string;
  campanha: string;
  subBlockCode: string;
  subBlocks: readonly CultureSubBlock[];
  linkedInspectionId: string;
  inspections: readonly FieldInspectionRecord[];
  protocolType: EquipmentSprayProtocolId;
  productActionMode: ProductActionMode;
  origemLeitura: CollectorReadingSource;
  marcaColetor: CollectorBrand;
  liquidoEnsaiado: TestedLiquidType;
  loteDentroValidade: boolean;
  nozzleProfiles: readonly NozzleProfile[];
  selectedNozzleId: string;
  showUavParamsCard: boolean;
  uavDraft: UavFlightTelemetryDraft;
  airflowCheck: AirflowAndNozzleCheckData;
  onChangeAssayTitle: (v: string) => void;
  onChangeCampanha: (v: string) => void;
  onChangeSubBlock: (code: string) => void;
  onChangeLinkedInspection: (idStr: string) => void;
  onSelectProtocol: (id: EquipmentSprayProtocolId) => void;
  onSelectActionMode: (id: ProductActionMode) => void;
  onSelectSource: (id: CollectorReadingSource) => void;
  onSelectBrand: (id: CollectorBrand) => void;
  onSelectLiquid: (id: TestedLiquidType) => void;
  onChangeValidLot: (v: boolean) => void;
  onSelectNozzleProfile: (id: string) => void;
  onUpdateUavDraft: (patch: Partial<UavFlightTelemetryDraft>) => void;
  onChangeAirflowCheck: (next: AirflowAndNozzleCheckData) => void;
}

export const EfficiencyStepContext: React.FC<EfficiencyStepContextProps> = (p) => {
  const protoSpec = EQUIPMENT_SPRAY_PROTOCOLS[p.protocolType] ?? EQUIPMENT_SPRAY_PROTOCOLS.arboreal_airblast;
  const subBlockOpts: CatalogSelectOption[] = [
    { id: '', label: 'Parcela completa (sem sub-bloco)' },
    ...p.subBlocks.map((sb) => ({ id: sb.code, label: `${sb.code} — ${sb.label} (${sb.areaHa.toFixed(2).replace('.', ',')} ha)` }))
  ];
  const inspOpts: CatalogSelectOption[] = [
    { id: '', label: 'Sem evento fitossanitário associado' },
    ...p.inspections.slice(0, 25).map((r) => ({ id: String(r.id ?? ''), label: `${r.title} (${r.capturedAt.slice(0, 10)})` }))
  ];
  const nozzleOpts: CatalogSelectOption[] = [
    { id: '', label: 'Sem perfil de bico (análise independente)' },
    ...p.nozzleProfiles.map((nz) => {
      const isCda = resolveNozzleAtomizationType(nz) === 'centrifugal_cda';
      return { id: nz.id, label: `${nz.name} (${isCda ? `CDA ${Math.round(nz.rotorRpm ?? nz.uavRotaryRpm ?? 9500)} RPM` : `${nz.referencePressureBar} bar`})` };
    })
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="sm:col-span-2 block space-y-1">
          <span className="text-xs font-bold text-[#114037] block">Identificação do Ensaio / Modalidade</span>
          <input type="text" value={p.assayTitle} onChange={(e) => p.onChangeAssayTitle(e.target.value)} placeholder="Ex.: Ensaio 1 — TDF 540 RPM ou MOD 2 Redução 25% Calda" className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900" />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#114037] block">Campanha</span>
          <input type="text" value={p.campanha} onChange={(e) => p.onChangeCampanha(e.target.value)} className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-mono font-bold text-slate-900" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SearchableRoundedDropdown label="Sub-bloco / Modalidade da Parcela (opcional)" value={subBlockOpts.find((o) => o.id === p.subBlockCode)?.label ?? subBlockOpts[0].label} selectedId={p.subBlockCode} options={subBlockOpts} usePortal onSelectOption={(o) => p.onChangeSubBlock(o.id)} />
        <SearchableRoundedDropdown label="Evento Fitossanitário Associado (opcional)" value={inspOpts.find((o) => o.id === p.linkedInspectionId)?.label ?? inspOpts[0].label} selectedId={p.linkedInspectionId} options={inspOpts} usePortal onSelectOption={(o) => p.onChangeLinkedInspection(o.id)} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SearchableRoundedDropdown label="Protocolo por Equipamento" value={protoSpec.shortLabel} selectedId={p.protocolType} options={PROTOCOL_OPTS} usePortal onSelectOption={(o) => p.onSelectProtocol(o.id as EquipmentSprayProtocolId)} />
        <SearchableRoundedDropdown label="Modo de Ação do Produto" value={PRODUCT_ACTION_MODE_LABELS[p.productActionMode]} selectedId={p.productActionMode} options={ACTION_OPTS} usePortal onSelectOption={(o) => p.onSelectActionMode(o.id as ProductActionMode)} />
        <SearchableRoundedDropdown label="Perfil de Bicos / Equipamento" value={nozzleOpts.find((o) => o.id === p.selectedNozzleId)?.label ?? nozzleOpts[0].label} selectedId={p.selectedNozzleId} options={nozzleOpts} usePortal onSelectOption={(o) => p.onSelectNozzleProfile(o.id)} />
      </div>

      <p className="text-[11px] font-semibold text-[#114037] bg-emerald-50/80 border border-emerald-200 rounded-xl px-3.5 py-2">{protoSpec.layoutGuidePt}</p>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <SearchableRoundedDropdown label="Origem da Leitura" value={SOURCE_OPTS.find((o) => o.id === p.origemLeitura)?.label ?? ''} selectedId={p.origemLeitura} options={SOURCE_OPTS} usePortal onSelectOption={(o) => p.onSelectSource(o.id as CollectorReadingSource)} />
        <SearchableRoundedDropdown label="Tipo de Coletor" value={p.marcaColetor} selectedId={p.marcaColetor} options={BRAND_OPTS} usePortal onSelectOption={(o) => p.onSelectBrand(o.id as CollectorBrand)} />
        <SearchableRoundedDropdown label="Líquido Ensaiado" value={LIQUID_OPTS.find((o) => o.id === p.liquidoEnsaiado)?.label ?? ''} selectedId={p.liquidoEnsaiado} options={LIQUID_OPTS} usePortal onSelectOption={(o) => p.onSelectLiquid(o.id as TestedLiquidType)} />
        <label className="min-h-[42px] flex items-center gap-2 px-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-[11px] font-bold text-slate-800">
          <input type="checkbox" checked={p.loteDentroValidade} onChange={(e) => p.onChangeValidLot(e.target.checked)} className="w-4 h-4 accent-[#114037] rounded shrink-0" />
          <span>Lote válido</span>
        </label>
      </div>

      {p.showUavParamsCard && <UavSprayFlightParamsCard draft={p.uavDraft} onChange={p.onUpdateUavDraft} />}

      <AirflowAndNozzleCheckCard value={p.airflowCheck} onChange={p.onChangeAirflowCheck} />
    </div>
  );
};
