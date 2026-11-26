import React, { useEffect, useState } from 'react';
import { Calculator, X } from 'lucide-react';
import { DaterraKeypadModal } from '../../components/keypad/DaterraKeypadModal';
import type { ParecerTecnicoPpp } from '../../lib/database/ppp-query-engine.service.ts';
import {
  calcularAjusteDoseEppo3D, calcularMisturaCaldaConcentracao, calcularMisturaCaldaDose,
  formatPtCalc, parsePtNumber, produtoContemCobre, resolverModeloPadraoPorGrupo, resolverOrdemWalesProduto,
  type ConcentracaoEstadoVegetativo, type EppoModelo3D, type PppCalcToolId,
} from './ppp-calculos.helper';
import { guardarCalculoPpp, type CalculoPppGuardado } from './ppp-calculos-storage.helper';
import { PppCalculadoraDesktopGrid } from './PppCalculadoraDesktopGrid';
import { getDensidadeOptionsForCultura, type DensidadeEppoOption } from './ppp-densidade.data';
import { buildPppKeypadConfig, type CalcFieldKey } from './ppp-keypad-shortcuts.helper';
import { calcularCorrecaoAcidoCalda, type CorretorAcidoTipo, type DurezaAguaTipo } from './ppp-ph-acido.helper';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import { formatConcentracaoCalda } from './ppp-terminologia-legivel.helper';
import { formatMetricRange } from './ppp-cascade.helper';

interface PppCalculadoraSheetProps {
  readonly isOpen: boolean; readonly initialTool: PppCalcToolId;
  readonly parecer: ParecerTecnicoPpp; readonly prescricao: PrescricaoFitofarmaceuticaSeed | null;
  readonly onClose: () => void;
  readonly onSeguirParaParcela: (calc: CalculoPppGuardado) => void;
}
const TOOL_LABELS: ReadonlyArray<readonly [PppCalcToolId, string]> = [
  ['ajuste-eppo', 'Ajuste EPPO'], ['calda-dose', 'Calda (Dose)'], ['calda-conc', 'Calda (Conc.)'], ['ph-hidrolise', 'pH & Hidrólise'], ['ordem-wales', 'Ordem WALES'],
];
const EMPTY_VALS: Record<CalcFieldKey, string> = { doseHa: '', areaHa: '', alturaM: '', entrelinhaM: '', larguraM: '', volCalda: '', depositoL: '', concHl: '', volRecHl: '', volAplHl: '', phAgua: '' };

export const PppCalculadoraSheet: React.FC<PppCalculadoraSheetProps> = ({ isOpen, initialTool, parecer, prescricao, onClose, onSeguirParaParcela }) => {
  const [tool, setTool] = useState<PppCalcToolId>(initialTool);
  const [eppoModelo, setEppoModelo] = useState<EppoModelo3D>('LWA');
  const [selectedDensidade, setSelectedDensidade] = useState<DensidadeEppoOption | null>(null);
  const [concMode, setConcMode] = useState<ConcentracaoEstadoVegetativo>('jovem');
  const [durezaAgua, setDurezaAgua] = useState<DurezaAguaTipo>('MEDIA');
  const [corretorAcido, setCorretorAcido] = useState<CorretorAcidoTipo>('CITRICO');
  const [activeField, setActiveField] = useState<CalcFieldKey | null>(null);
  const [vals, setVals] = useState<Record<CalcFieldKey, string>>(EMPTY_VALS);
  const [exportedDone, setExportedDone] = useState(false);

  const culturaCtx = prescricao?.nome_cultura_pt || prescricao?.eppo_cultura || '';
  const { grupo3d, modelo: defaultModelo } = resolverModeloPadraoPorGrupo(culturaCtx);
  const densidadeOptions = getDensidadeOptionsForCultura(culturaCtx);

  useEffect(() => {
    if (!isOpen) return;
    setTool(initialTool); setEppoModelo(defaultModelo); setSelectedDensidade(null);
    setConcMode('jovem'); setActiveField(null); setExportedDone(false);
    const concBase = prescricao?.concentracao_max ?? prescricao?.concentracao_min ?? null;
    const concNorm = concBase && /^(L|kg)\/hL$/i.test(prescricao?.unidade_concentracao ?? '') ? concBase * 1000 : concBase;
    setVals({
      ...EMPTY_VALS,
      doseHa: prescricao?.dose_solo_ga_max ? formatPtCalc(prescricao.dose_solo_ga_max, 2) : (prescricao?.dose_solo_ga_min ? formatPtCalc(prescricao.dose_solo_ga_min, 2) : ''),
      concHl: concNorm ? formatPtCalc(concNorm, 0) : '',
      volRecHl: prescricao?.volume_calda_max_l_ha ? formatPtCalc(prescricao.volume_calda_max_l_ha, 0) : '',
    });
  }, [isOpen, initialTool, prescricao, defaultModelo]);

  if (!isOpen) return null;

  const num = (k: CalcFieldKey): number | null => parsePtNumber(vals[k]);
  const unitGa = prescricao?.unidade_ga ?? 'kg/ha';
  const baseUnit = unitGa.replace(/\/ha$/i, '') || 'kg';
  const concUnit = /^(L|mL)\/hL$/i.test(prescricao?.unidade_concentracao ?? '') ? 'mL/hL' : 'g/hL';
  const subParams = parecer.avaliacoes_substancias[0]?.parametros_fisico_quimicos;
  const eppoRes = calcularAjusteDoseEppo3D({ modelo: eppoModelo, doseReferenciaHa: num('doseHa') ?? 0, areaParcelaHa: num('areaHa'), alturaCopaM: num('alturaM'), entrelinhaM: num('entrelinhaM'), larguraCopaM: num('larguraM'), densidadeIndice: selectedDensidade?.indice ?? null });
  const caldaDoseRes = calcularMisturaCaldaDose(num('doseHa') ?? 0, num('volCalda'), num('depositoL'));
  const caldaConcRes = calcularMisturaCaldaConcentracao(num('concHl') ?? 0, num('depositoL'), concMode, num('volRecHl'), num('volAplHl'));
  const acidoRes = calcularCorrecaoAcidoCalda({ phMedido: num('phAgua'), depositoL: num('depositoL'), dureza: durezaAgua, corretor: corretorAcido, temCobre: produtoContemCobre(parecer.produto), hidroliseAlerta: Boolean(subParams?.hidrolise_alcalina_alerta), phIdealMin: subParams?.ph_ideal_min, phIdealMax: subParams?.ph_ideal_max });
  const walesSteps = resolverOrdemWalesProduto(parecer.produto.tipo_formulacao_gifap ?? parecer.produto.tipo_formulacao);

  const rotuloRefLabel = tool === 'calda-conc'
    ? formatConcentracaoCalda(prescricao?.concentracao_min, prescricao?.concentracao_max, prescricao?.unidade_concentracao)
    : tool === 'ph-hidrolise' ? `pH ${formatPtCalc(acidoRes.phOtimoMin, 1)}–${formatPtCalc(acidoRes.phOtimoMax, 1)}`
      : formatMetricRange(prescricao?.dose_solo_ga_min, prescricao?.dose_solo_ga_max, unitGa, 2);

  const buildPayload = (origem: 'exploracao' | 'parcela'): Omit<CalculoPppGuardado, 'id' | 'createdAt'> => ({
    apvAcm: parecer.produto.apv_acm, produtoNome: parecer.produto.nome_comercial, eppoCultura: prescricao?.eppo_cultura, eppoInimigo: prescricao?.eppo_inimigo,
    tool, tituloTool: TOOL_LABELS.find(([id]) => id === tool)?.[1] ?? tool, origem,
    areaHa: num('areaHa'), depositoL: num('depositoL'), volumeCaldaLHa: num('volCalda') ?? num('volAplHl'),
    doseAjustadaHa: tool === 'ajuste-eppo' && eppoRes.isComplete ? eppoRes.doseAjustadaHa : num('doseHa'),
    totalProdutoParcela: tool === 'ajuste-eppo' && eppoRes.isComplete ? eppoRes.totalProdutoParcela : null,
    produtoPorDeposito: tool === 'calda-dose' && caldaDoseRes.isComplete ? caldaDoseRes.quantidadeProdutoDeposito : (tool === 'calda-conc' && caldaConcRes.isComplete ? caldaConcRes.quantidadeConvertidaKgOuL : null),
    phAgua: num('phAgua'), acidoTotalDeposito: tool === 'ph-hidrolise' && acidoRes.dosePorHl > 0 ? acidoRes.totalDeposito : null,
    acidoUnidade: acidoRes.unidade, acidoLabel: acidoRes.corretorLabel, densidadeLabel: selectedDensidade ? `${selectedDensidade.label} (${formatPtCalc(selectedDensidade.indice, 2)})` : undefined,
    resumoPrincipal: tool === 'ajuste-eppo' ? `EPPO ${eppoModelo}: ${formatPtCalc(eppoRes.doseAjustadaHa, 2)} ${unitGa} · Total ${formatPtCalc(eppoRes.totalProdutoParcela, 2)} ${baseUnit}`
      : tool === 'calda-dose' ? `${formatPtCalc(caldaDoseRes.quantidadeProdutoDeposito, 2)} ${baseUnit}/dep. (${formatPtCalc(caldaDoseRes.areaCobertaHa, 2)} ha)`
        : tool === 'calda-conc' ? `${formatPtCalc(caldaConcRes.quantidadeConvertidaKgOuL, 3)} ${concUnit.startsWith('mL') ? 'L' : 'kg'}/dep.`
          : tool === 'ph-hidrolise' ? `${acidoRes.statusLabel}${acidoRes.totalDeposito > 0 ? ` · ${formatPtCalc(acidoRes.totalDeposito, 1)} ${acidoRes.unidade}` : ''}`
            : `Ordem WALES: ${(walesSteps.find((s) => s.ativoParaProduto) ?? walesSteps[0]).codigo}`,
  });

  const activeMeta = activeField ? buildPppKeypadConfig(activeField, prescricao ?? null, unitGa, concUnit) : null;

  return (
    <>
      <div role="dialog" aria-modal="true" aria-label="Calculadoras Rápidas PPP" className="fixed inset-0 z-40 flex items-end md:items-center justify-center bg-black/55 md:p-6 backdrop-blur-xs" onClick={onClose}>
        <div className="flex max-h-[88dvh] md:max-h-[85vh] w-full max-w-lg md:max-w-xl flex-col overflow-hidden rounded-t-3xl md:rounded-3xl border-t md:border border-slate-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
          <header className="flex shrink-0 items-center justify-between bg-[#114037] px-4 py-3 text-white">
            <div className="flex items-center gap-2"><Calculator className="h-5 w-5 text-[#3CA64C]" /><div><h3 className="text-sm font-extrabold">{parecer.produto.nome_comercial}</h3><p className="text-[11px] text-emerald-100">Calculadora técnica · ajuste à sua parcela</p></div></div>
            <button type="button" onClick={onClose} aria-label="Fechar calculadora" className="touch-target rounded-full p-1.5 text-emerald-100 hover:bg-white/10 cursor-pointer"><X className="h-5 w-5" /></button>
          </header>
          <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2">
            {TOOL_LABELS.map(([id, lbl]) => <button key={id} type="button" onClick={() => { setTool(id); setActiveField(null); setExportedDone(false); }} className={`min-h-[38px] shrink-0 rounded-full px-3 py-1 text-xs font-bold cursor-pointer ${tool === id ? 'bg-[#114037] text-white' : 'border border-slate-200 bg-white text-slate-700'}`}>{lbl}</button>)}
          </div>
          <div className="flex-1 overflow-y-auto p-4 md:p-5">
            <PppCalculadoraDesktopGrid
              tool={tool} rotuloRefLabel={rotuloRefLabel} vals={vals} eppoAtivo3D={grupo3d !== 'baixa'}
              eppoModelo={eppoModelo} onChangeEppoModelo={setEppoModelo} densidadeOptions={densidadeOptions}
              selectedDensidadeId={selectedDensidade?.id ?? null} onSelectDensidade={setSelectedDensidade}
              concMode={concMode} onChangeConcMode={setConcMode} durezaAgua={durezaAgua} onChangeDurezaAgua={setDurezaAgua}
              corretorAcido={corretorAcido} onChangeCorretorAcido={setCorretorAcido} onOpenKeypad={setActiveField}
              unitGa={unitGa} baseUnit={baseUnit} concUnit={concUnit} doseMaxRef={prescricao?.dose_solo_ga_max ?? prescricao?.dose_solo_ga_min ?? null}
              eppoRes={eppoRes} caldaDoseRes={caldaDoseRes} caldaConcRes={caldaConcRes} acidoRes={acidoRes} walesSteps={walesSteps}
              exportedDone={exportedDone}
              onExportExploracao={() => { void guardarCalculoPpp(buildPayload('exploracao'), true).then(() => setExportedDone(true)); }}
              onSeguirParcela={() => { void guardarCalculoPpp(buildPayload('parcela'), false).then(onSeguirParaParcela); }}
            />
          </div>
        </div>
      </div>
      {activeField && activeMeta && <DaterraKeypadModal isOpen={true} onClose={() => setActiveField(null)} initialValue={vals[activeField]} initialUnit={activeMeta.unit} commonValues={activeMeta.commonValues} label={activeMeta.label} validationRules={activeMeta.rules} onConfirm={(value) => { setVals((prev) => ({ ...prev, [activeField]: formatPtCalc(value, activeMeta.decimals) })); setActiveField(null); }} />}
    </>
  );
};
