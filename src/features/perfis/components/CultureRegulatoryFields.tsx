// src/features/perfis/components/CultureRegulatoryFields.tsx
// Campos regulamentares opcionais da Parcela: iSIP/IFAP, envolventes sensíveis e Rede Natura 2000 (<= 110 LOC)

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import type { CultureV11FormState } from '../services/cultureFormState.ts';
import type { CultureKeypadField } from '../services/cultureKeypadHelpers.ts';
import { NumericKeypadField } from './NumericKeypadField.tsx';

export interface CultureRegulatoryFieldsProps {
  form: CultureV11FormState;
  fieldErrors: Record<string, string>;
  onUpdate: (patch: Partial<CultureV11FormState>) => void;
  onOpenKeypad: (field: CultureKeypadField) => void;
}

export const CultureRegulatoryFields: React.FC<CultureRegulatoryFieldsProps> = ({
  form,
  fieldErrors,
  onUpdate,
  onOpenKeypad
}) => (
  <div className="space-y-4 pt-3 border-t border-slate-100">
    <p className="text-[11px] font-bold tracking-wide uppercase text-[#114037] flex items-center gap-1.5">
      <ShieldCheck className="w-3.5 h-3.5 text-[#1D734B] shrink-0" />
      <span>Enquadramento Regulamentar e Envolventes Sensíveis (Opcional)</span>
    </p>

    <div>
      <label className="block text-xs font-semibold text-[#114037] mb-1.5">
        N.º de Parcelário iSIP / IFAP
      </label>
      <input
        type="text"
        value={form.numeroParcelarioIsip}
        onChange={(e) => onUpdate({ numeroParcelarioIsip: e.target.value })}
        placeholder="Ex: 123456789-01"
        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#114037] focus:ring-2 focus:ring-[#114037]/15 input-mono"
      />
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
      <NumericKeypadField
        label="Dist. linhas de água (m)"
        value={form.distanciaLinhasAguaM}
        unit="m"
        placeholder="Ex: 15"
        errorMsg={fieldErrors.distanciaLinhasAguaM}
        onOpenKeypad={() => onOpenKeypad('distanciaLinhasAguaM')}
        onClear={() => onUpdate({ distanciaLinhasAguaM: '' })}
      />
      <NumericKeypadField
        label="Dist. habitações (m)"
        value={form.distanciaHabitacoesM}
        unit="m"
        placeholder="Ex: 50"
        errorMsg={fieldErrors.distanciaHabitacoesM}
        onOpenKeypad={() => onOpenKeypad('distanciaHabitacoesM')}
        onClear={() => onUpdate({ distanciaHabitacoesM: '' })}
      />
      <NumericKeypadField
        label="Dist. apiários (m)"
        value={form.distanciaApiariosM}
        unit="m"
        placeholder="Ex: 100"
        errorMsg={fieldErrors.distanciaApiariosM}
        onOpenKeypad={() => onOpenKeypad('distanciaApiariosM')}
        onClear={() => onUpdate({ distanciaApiariosM: '' })}
      />
    </div>

    <label className="min-h-[48px] flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer touch-target">
      <div>
        <span className="text-xs font-bold text-[#114037] block">Parcela em área Rede Natura 2000</span>
        <span className="text-[11px] text-slate-500">Assinale se a parcela se encontra inserida ou confinante com ZPE/ZEC.</span>
      </div>
      <input
        type="checkbox"
        checked={form.redeNatura2000}
        onChange={(e) => onUpdate({ redeNatura2000: e.target.checked })}
        className="w-5 h-5 accent-[#114037] rounded shrink-0"
      />
    </label>
  </div>
);
