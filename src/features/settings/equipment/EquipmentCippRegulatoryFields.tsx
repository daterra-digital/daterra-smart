// src/features/settings/equipment/EquipmentCippRegulatoryFields.tsx
// Campos regulamentares CIPP (DL n.º 78/2020) para pulverizadores terrestres e manuais (<= 95 LOC)

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { DateDdMmYyyyPicker } from '../../perfis/components/DateDdMmYyyyPicker.tsx';
import type { EquipmentV12FormState } from './equipmentFormState.ts';

export interface EquipmentCippRegulatoryFieldsProps {
  form: EquipmentV12FormState;
  onUpdate: (patch: Partial<EquipmentV12FormState>) => void;
  onDateValidityChange: (valid: boolean) => void;
}

const INPUT_CLS =
  'w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#114037]';

export const EquipmentCippRegulatoryFields: React.FC<EquipmentCippRegulatoryFieldsProps> = ({
  form,
  onUpdate,
  onDateValidityChange
}) => {
  if (form.type === 'UAV_DRONE') return null;

  return (
    <div className="space-y-3 pt-3 border-t border-slate-200">
      <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#114037]">
        <ShieldCheck className="w-3.5 h-3.5 text-[#1D734B] shrink-0" />
        <span>Registo CIPP — Selo e Entidade Inspetora (Opcional)</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#114037] block">N.º Selo CIPP</span>
          <input
            type="text"
            value={form.cippSeloNumero}
            onChange={(e) => onUpdate({ cippSeloNumero: e.target.value })}
            placeholder="Ex: CIPP-PT-2026-0451"
            className={`${INPUT_CLS} input-mono`}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#114037] block">Entidade Inspetora (CIPP)</span>
          <input
            type="text"
            value={form.cippEntidade}
            onChange={(e) => onUpdate({ cippEntidade: e.target.value })}
            placeholder="Ex: Centro CIPP reconhecido DGAV"
            className={INPUT_CLS}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <DateDdMmYyyyPicker
          label="Data Última Inspeção CIPP"
          isoValue={form.cippUltimaInspecao}
          onChangeIso={(iso) => onUpdate({ cippUltimaInspecao: iso })}
          onValidityChange={onDateValidityChange}
        />
        <DateDdMmYyyyPicker
          label="Validade do Selo CIPP"
          isoValue={form.cippValidade}
          onChangeIso={(iso) => onUpdate({ cippValidade: iso })}
          onValidityChange={onDateValidityChange}
        />
      </div>
    </div>
  );
};
