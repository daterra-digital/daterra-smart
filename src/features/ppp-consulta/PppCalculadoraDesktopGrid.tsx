import React, { useState } from 'react';
import { Layers, Pencil, Sprout, Trees } from 'lucide-react';
import {
  formatPtCalc, resolverOrdemWalesProduto,
  type ConcentracaoEstadoVegetativo, type EppoModelo3D, type PppCalcToolId,
  type ResultadoAjusteEppo3D, type ResultadoMisturaCaldaConc, type ResultadoMisturaCaldaDose,
} from './ppp-calculos.helper';
import type { DensidadeEppoOption } from './ppp-densidade.data';
import { PppDensidadeSelector } from './PppDensidadeSelector';
import type { CalcFieldKey } from './ppp-keypad-shortcuts.helper';
import {
  CORRETORES_ACIDO_OPTIONS, DUREZAS_AGUA_OPTIONS,
  type CorretorAcidoTipo, type DurezaAguaTipo, type ResultadoCorrecaoAcido,
} from './ppp-ph-acido.helper';
import { PppCalcResultadoTopCard } from './PppCalcResultadoTopCard';

interface FieldSpec { readonly key: CalcFieldKey; readonly label: string; readonly unit: string }

interface PppCalculadoraDesktopGridProps {
  readonly tool: PppCalcToolId;
  readonly rotuloRefLabel: string;
  readonly vals: Record<CalcFieldKey, string>;
  readonly eppoAtivo3D: boolean;
  readonly eppoModelo: EppoModelo3D;
  readonly onChangeEppoModelo: (m: EppoModelo3D) => void;
  readonly densidadeOptions: readonly DensidadeEppoOption[];
  readonly selectedDensidadeId: string | null;
  readonly onSelectDensidade: (opt: DensidadeEppoOption) => void;
  readonly concMode: ConcentracaoEstadoVegetativo;
  readonly onChangeConcMode: (m: ConcentracaoEstadoVegetativo) => void;
  readonly durezaAgua: DurezaAguaTipo;
  readonly onChangeDurezaAgua: (d: DurezaAguaTipo) => void;
  readonly corretorAcido: CorretorAcidoTipo;
  readonly onChangeCorretorAcido: (c: CorretorAcidoTipo) => void;
  readonly onOpenKeypad: (k: CalcFieldKey) => void;
  readonly unitGa: string;
  readonly baseUnit: string;
  readonly concUnit: string;
  readonly doseMaxRef?: number | null;
  readonly eppoRes: ResultadoAjusteEppo3D;
  readonly caldaDoseRes: ResultadoMisturaCaldaDose;
  readonly caldaConcRes: ResultadoMisturaCaldaConc;
  readonly acidoRes: ResultadoCorrecaoAcido;
  readonly walesSteps: ReturnType<typeof resolverOrdemWalesProduto>;
  readonly onExportExploracao: () => void;
  readonly onSeguirParcela: () => void;
  readonly exportedDone: boolean;
}

export const PppCalculadoraDesktopGrid: React.FC<PppCalculadoraDesktopGridProps> = ({
  tool, rotuloRefLabel, vals, eppoAtivo3D, eppoModelo, onChangeEppoModelo,
  densidadeOptions, selectedDensidadeId, onSelectDensidade,
  concMode, onChangeConcMode, durezaAgua, onChangeDurezaAgua, corretorAcido, onChangeCorretorAcido,
  onOpenKeypad, unitGa, baseUnit, concUnit, doseMaxRef,
  eppoRes, caldaDoseRes, caldaConcRes, acidoRes, walesSteps,
  onExportExploracao, onSeguirParcela, exportedDone,
}) => {
  const [copied, setCopied] = useState(false);

  const eppoFields: readonly FieldSpec[] = eppoModelo === 'TRV'
    ? [{ key: 'alturaM', label: 'Altura da Copa (h)', unit: 'm' }, { key: 'entrelinhaM', label: 'Espaçamento Entrelinhas (r)', unit: 'm' }, { key: 'larguraM', label: 'Largura da Copa (w)', unit: 'm' }, { key: 'doseHa', label: 'Dose de Rótulo (DGAV)', unit: unitGa }, { key: 'areaHa', label: 'Área da Parcela', unit: 'ha' }]
    : [{ key: 'alturaM', label: 'Altura da Copa (h)', unit: 'm' }, { key: 'entrelinhaM', label: 'Espaçamento Entrelinhas (r)', unit: 'm' }, { key: 'doseHa', label: 'Dose de Rótulo (DGAV)', unit: unitGa }, { key: 'areaHa', label: 'Área da Parcela', unit: 'ha' }];

  const concFields: readonly FieldSpec[] = concMode === 'adulta'
    ? [{ key: 'concHl', label: 'Concentração de Rótulo', unit: concUnit }, { key: 'depositoL', label: 'Capacidade Depósito', unit: 'L' }, { key: 'volRecHl', label: 'Volume Recomendado', unit: 'L/ha' }, { key: 'volAplHl', label: 'Volume Aplicado', unit: 'L/ha' }]
    : [{ key: 'concHl', label: 'Concentração de Rótulo', unit: concUnit }, { key: 'depositoL', label: 'Capacidade Depósito', unit: 'L' }];

  const fieldsByTool: Record<Exclude<PppCalcToolId, 'ordem-wales'>, readonly FieldSpec[]> = {
    'ajuste-eppo': eppoFields,
    'calda-dose': [
      { key: 'doseHa', label: 'Dose de Rótulo (DGAV)', unit: unitGa },
      { key: 'volCalda', label: 'Volume Aplicado', unit: 'L/ha' },
      { key: 'depositoL', label: 'Capacidade Depósito', unit: 'L' },
    ],
    'calda-conc': concFields,
    'ph-hidrolise': [
      { key: 'phAgua', label: 'pH Medido da Água', unit: 'pH' },
      { key: 'depositoL', label: 'Capacidade do Depósito', unit: 'L' },
    ],
  };

  const isCalculoPronto =
    (tool === 'ajuste-eppo' && eppoRes.isComplete) ||
    (tool === 'calda-dose' && caldaDoseRes.isComplete) ||
    (tool === 'calda-conc' && caldaConcRes.isComplete) ||
    (tool === 'ph-hidrolise' && acidoRes.isComplete) ||
    tool === 'ordem-wales';

  const handleCopy = () => {
    const concLarge = concUnit.startsWith('mL') ? 'L' : 'kg';
    let txt = '';
    if (tool === 'ajuste-eppo') txt = `EPPO 3D (${eppoModelo} ${formatPtCalc(eppoRes.indiceAtivo, 0)}): Dose ${formatPtCalc(eppoRes.doseAjustadaHa, 2)} ${unitGa} · Total ${formatPtCalc(eppoRes.totalProdutoParcela, 2)} ${baseUnit}`;
    else if (tool === 'calda-dose') txt = `Calda (Dose): ${formatPtCalc(caldaDoseRes.quantidadeProdutoDeposito, 2)} ${baseUnit} / depósito`;
    else if (tool === 'calda-conc') txt = `Calda (Conc.): ${formatPtCalc(caldaConcRes.quantidadeBase, 0)} ${concUnit.replace('/hL', '')} (${formatPtCalc(caldaConcRes.quantidadeConvertidaKgOuL, 3)} ${concLarge})`;
    else if (tool === 'ph-hidrolise') txt = `${acidoRes.statusLabel}: ${acidoRes.dosePorHl > 0 ? `${formatPtCalc(acidoRes.totalDeposito, 1)} ${acidoRes.unidade} de ${acidoRes.corretorLabel}` : acidoRes.mensagem}`;
    else txt = `Ordem WALES: ${(walesSteps.find((s) => s.ativoParaProduto) ?? walesSteps[0]).codigo}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(txt).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => {});
    }
  };

  return (
    <div className="space-y-4">
      <PppCalcResultadoTopCard
        tool={tool} rotuloRefLabel={rotuloRefLabel} eppoModelo={eppoModelo} concMode={concMode}
        unitGa={unitGa} baseUnit={baseUnit} concUnit={concUnit} doseMaxRef={doseMaxRef}
        eppoRes={eppoRes} caldaDoseRes={caldaDoseRes} caldaConcRes={caldaConcRes} acidoRes={acidoRes} walesSteps={walesSteps}
        isCalculoPronto={isCalculoPronto} copied={copied} exportedDone={exportedDone}
        onCopy={handleCopy} onExportExploracao={onExportExploracao} onSeguirParcela={onSeguirParcela}
      />

      {tool === 'ajuste-eppo' && !eppoAtivo3D && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
          <p className="font-bold text-[#114037]">Não aplicável a culturas baixas (2D)</p>
          <p className="mt-1">O ajuste geométrico EPPO 3D (LWA / TRV) aplica-se apenas a culturas arbóreas e arbustivas (Vinha, Olival ou Fruteiras).</p>
        </div>
      )}

      {tool === 'ajuste-eppo' && eppoAtivo3D && (
        <>
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
            <button type="button" onClick={() => onChangeEppoModelo('LWA')} className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${eppoModelo === 'LWA' ? 'bg-[#114037] text-white' : 'bg-white text-slate-700'}`}><Layers className="h-4 w-4" /> Parede Foliar (LWA)</button>
            <button type="button" onClick={() => onChangeEppoModelo('TRV')} className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${eppoModelo === 'TRV' ? 'bg-[#114037] text-white' : 'bg-white text-slate-700'}`}><Trees className="h-4 w-4" /> Volume de Copa (TRV)</button>
          </div>
          <PppDensidadeSelector options={densidadeOptions} selectedId={selectedDensidadeId} onSelect={onSelectDensidade} />
        </>
      )}

      {tool === 'calda-conc' && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
          <button type="button" onClick={() => onChangeConcMode('jovem')} className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${concMode === 'jovem' ? 'bg-[#114037] text-white' : 'bg-white text-slate-700'}`}><Sprout className="h-4 w-4" /> Planta Jovem</button>
          <button type="button" onClick={() => onChangeConcMode('adulta')} className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${concMode === 'adulta' ? 'bg-[#114037] text-white' : 'bg-white text-slate-700'}`}><Trees className="h-4 w-4" /> Planta Adulta</button>
        </div>
      )}

      {tool === 'ph-hidrolise' && (
        <div className="space-y-2.5">
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-600">Dureza da Água</span>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {DUREZAS_AGUA_OPTIONS.map((d) => (
                <button key={d.id} type="button" onClick={() => onChangeDurezaAgua(d.id)} className={`min-h-[40px] rounded-xl border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${durezaAgua === d.id ? 'border-[#114037] bg-[#114037] text-white' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>{d.label}</button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-600">Corretor Ácido</span>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {CORRETORES_ACIDO_OPTIONS.map((c) => (
                <button key={c.id} type="button" onClick={() => onChangeCorretorAcido(c.id)} className={`min-h-[40px] rounded-xl border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${corretorAcido === c.id ? 'border-[#114037] bg-[#114037] text-white' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>{c.label}</button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tool === 'ordem-wales' ? (
        <ul className="space-y-1.5 text-xs">
          {walesSteps.map((st) => (
            <li key={st.ordem} className={`rounded-xl border p-2.5 ${st.ativoParaProduto ? 'border-[#114037] bg-emerald-50 font-bold text-[#114037]' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
              <p>{st.codigo} {st.ativoParaProduto && <span className="ml-1 rounded bg-[#114037] px-2 py-0.5 text-[10px] text-white">Este produto</span>}</p>
              <p className="mt-0.5 font-normal text-slate-600">{st.descricao}</p>
            </li>
          ))}
        </ul>
      ) : (tool !== 'ajuste-eppo' || eppoAtivo3D) && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {fieldsByTool[tool].map((f) => (
            <button key={f.key} type="button" onClick={() => onOpenKeypad(f.key)} className="touch-target flex min-h-[52px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left hover:border-[#114037] cursor-pointer">
              <span className="text-xs font-bold text-slate-700">{f.label}</span>
              <span className="inline-flex items-center gap-2 font-mono text-sm font-extrabold text-[#114037]">
                <span className={vals[f.key] ? 'text-[#114037]' : 'text-slate-400 font-sans text-xs'}>{vals[f.key] ? `${vals[f.key]} ${f.unit}` : `Inserir (${f.unit})`}</span>
                <Pencil className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} />
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
