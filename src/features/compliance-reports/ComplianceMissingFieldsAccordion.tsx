// src/features/compliance-reports/ComplianceMissingFieldsAccordion.tsx
// Acordeão Vermelho de Lacunas com Sub-Acordeões Temáticos e Preenchimento Inline nos Perfis (<= 175 LOC)

import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ExternalLink, Save } from 'lucide-react';
import { DaterraKeypadModal } from '../../components/keypad/DaterraKeypadModal.tsx';
import { NumericKeypadField } from '../perfis/components/NumericKeypadField.tsx';
import {
  COMPLIANCE_GAP_GROUP_LABELS,
  type ComplianceGapGroup,
  type ComplianceValidationGap
} from './report-validator.service.ts';

export interface ComplianceMissingFieldsAccordionProps {
  finalityLabel: string;
  missingRequired: readonly ComplianceValidationGap[];
  onNavigate: (route: string) => void;
  onSaveInline: (fieldKey: string, value: string | boolean) => Promise<boolean>;
}

const GROUP_ORDER: readonly ComplianceGapGroup[] = [
  'titular', 'cultura', 'equipamento', 'calibracao_iso', 'meteo_operacao'
];

export const ComplianceMissingFieldsAccordion: React.FC<ComplianceMissingFieldsAccordionProps> = ({
  finalityLabel, missingRequired, onNavigate, onSaveInline
}) => {
  const [masterOpen, setMasterOpen] = useState(true);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    titular: true, cultura: true, equipamento: true, calibracao_iso: true, meteo_operacao: true
  });
  const [activeFieldKey, setActiveFieldKey] = useState<string | null>(null);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [keypadGap, setKeypadGap] = useState<ComplianceValidationGap | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<ComplianceGapGroup, ComplianceValidationGap[]>();
    for (const gap of missingRequired) {
      const list = map.get(gap.group) ?? [];
      list.push(gap);
      map.set(gap.group, list);
    }
    return GROUP_ORDER.filter((g) => map.has(g)).map((g) => ({ group: g, items: map.get(g)! }));
  }, [missingRequired]);

  if (missingRequired.length === 0) {
    return (
      <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#114037] flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 text-[#3CA64C] shrink-0" />
        <span>Todos os requisitos obrigatórios para {finalityLabel} estão preenchidos.</span>
      </div>
    );
  }

  const handleSave = async (gap: ComplianceValidationGap, value: string | boolean) => {
    setSavingKey(gap.fieldKey);
    try {
      const ok = await onSaveInline(gap.fieldKey, value);
      if (ok) {
        setActiveFieldKey(null);
        setDraftValues((p) => { const next = { ...p }; delete next[gap.fieldKey]; return next; });
      }
    } finally { setSavingKey(null); }
  };

  return (
    <div className="rounded-2xl border-2 border-rose-300 bg-rose-50/70 overflow-hidden">
      <button
        type="button"
        onClick={() => setMasterOpen((v) => !v)}
        className="w-full min-h-[48px] px-4 py-3 bg-rose-100/90 hover:bg-rose-100 text-rose-950 flex items-center justify-between gap-2 text-xs font-black cursor-pointer touch-target"
      >
        <span className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
          <span>Pré-Validação de Lacunas — {missingRequired.length} {missingRequired.length === 1 ? 'dado em falta' : 'dados em falta'}</span>
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform ${masterOpen ? 'rotate-180' : ''}`} />
      </button>

      {masterOpen && (
        <div className="p-3 space-y-2.5">
          {grouped.map(({ group, items }) => {
            const isOpen = openGroups[group] !== false;
            return (
              <div key={group} className="rounded-xl border border-rose-200 bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenGroups((p) => ({ ...p, [group]: !isOpen }))}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-rose-50/70 hover:bg-rose-50 text-rose-950 flex items-center justify-between text-xs font-extrabold cursor-pointer"
                >
                  <span>{COMPLIANCE_GAP_GROUP_LABELS[group]} ({items.length})</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="divide-y divide-rose-100">
                    {items.map((gap) => {
                      const isEditing = activeFieldKey === gap.fieldKey;
                      const val = draftValues[gap.fieldKey] ?? '';
                      return (
                        <div key={gap.fieldKey} className="p-3 space-y-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="min-w-0">
                              <strong className="text-rose-950 block">{gap.label}</strong>
                              <span className="text-[11px] text-rose-700 block">{gap.reason}</span>
                            </div>
                            {gap.inputKind === 'navigate_only' ? (
                              <button type="button" onClick={() => onNavigate(gap.targetRoute)} className="min-h-[38px] px-3 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                                <ExternalLink className="w-3.5 h-3.5" /><span>Criar Perfil / Calibração</span>
                              </button>
                            ) : (
                              <button type="button" onClick={() => setActiveFieldKey(isEditing ? null : gap.fieldKey)} className="min-h-[38px] px-3 rounded-xl bg-white hover:bg-rose-50 border border-rose-300 text-rose-900 text-[11px] font-extrabold cursor-pointer shrink-0">
                                {isEditing ? 'Fechar' : 'Preencher'}
                              </button>
                            )}
                          </div>

                          {isEditing && gap.inputKind !== 'navigate_only' && (
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-end gap-2.5">
                              <div className="flex-1">
                                {gap.inputKind === 'number' ? (
                                  <NumericKeypadField
                                    label={gap.label}
                                    value={val}
                                    unit={gap.unit}
                                    placeholder={gap.placeholder}
                                    onOpenKeypad={() => setKeypadGap(gap)}
                                    onClear={() => setDraftValues((p) => ({ ...p, [gap.fieldKey]: '' }))}
                                  />
                                ) : gap.inputKind === 'checkbox' ? (
                                  <p className="text-[11px] font-semibold text-slate-700">
                                    Confirma que o manómetro, a válvula antigota (&lt;= 5 s) e o desgaste de bicos (&lt;= 10%) foram verificados?
                                  </p>
                                ) : (
                                  <input
                                    type="text"
                                    value={val}
                                    onChange={(e) => setDraftValues((p) => ({ ...p, [gap.fieldKey]: e.target.value }))}
                                    placeholder={gap.placeholder || 'Introduza o valor...'}
                                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 outline-none focus:border-[#114037] input-mono"
                                  />
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={savingKey === gap.fieldKey || (gap.inputKind !== 'checkbox' && !val.trim())}
                                onClick={() => handleSave(gap, gap.inputKind === 'checkbox' ? true : val)}
                                className="min-h-[44px] px-4 rounded-xl bg-[#3CA64C] hover:bg-[#329040] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                              >
                                <Save className="w-3.5 h-3.5" /><span>{savingKey === gap.fieldKey ? 'A guardar…' : 'Guardar'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {keypadGap && (
        <DaterraKeypadModal
          isOpen
          onClose={() => setKeypadGap(null)}
          label={keypadGap.label}
          initialValue={draftValues[keypadGap.fieldKey] ?? ''}
          initialUnit={keypadGap.unit ?? ''}
          commonValues={[24.9, 45, 65, 90, 101]}
          validationRules={{ required: true, min: 0.1, allowDecimal: true, maxDecimals: 1 }}
          onConfirm={(num) => {
            setDraftValues((p) => ({ ...p, [keypadGap.fieldKey]: String(num).replace('.', ',') }));
            setKeypadGap(null);
          }}
        />
      )}
    </div>
  );
};
