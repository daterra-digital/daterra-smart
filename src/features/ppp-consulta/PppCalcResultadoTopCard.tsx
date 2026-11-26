import React from 'react';
import { AlertTriangle, ArrowRight, BookmarkCheck, Check, CheckCircle2, Copy } from 'lucide-react';
import {
  formatPtCalc, resolverOrdemWalesProduto,
  type ConcentracaoEstadoVegetativo, type EppoModelo3D, type PppCalcToolId, type ResultadoAjusteEppo3D, type ResultadoMisturaCaldaConc, type ResultadoMisturaCaldaDose,
} from './ppp-calculos.helper';
import type { ResultadoCorrecaoAcido } from './ppp-ph-acido.helper';

interface PppCalcResultadoTopCardProps {
  readonly tool: PppCalcToolId;
  readonly rotuloRefLabel: string;
  readonly eppoModelo: EppoModelo3D;
  readonly concMode: ConcentracaoEstadoVegetativo;
  readonly unitGa: string;
  readonly baseUnit: string;
  readonly concUnit: string;
  readonly doseMaxRef?: number | null;
  readonly eppoRes: ResultadoAjusteEppo3D;
  readonly caldaDoseRes: ResultadoMisturaCaldaDose;
  readonly caldaConcRes: ResultadoMisturaCaldaConc;
  readonly acidoRes: ResultadoCorrecaoAcido;
  readonly walesSteps: ReturnType<typeof resolverOrdemWalesProduto>;
  readonly isCalculoPronto: boolean;
  readonly copied: boolean;
  readonly exportedDone: boolean;
  readonly onCopy: () => void;
  readonly onExportExploracao: () => void;
  readonly onSeguirParcela: () => void;
}

export const PppCalcResultadoTopCard: React.FC<PppCalcResultadoTopCardProps> = ({
  tool, rotuloRefLabel, eppoModelo, concMode, unitGa, baseUnit, concUnit, doseMaxRef,
  eppoRes, caldaDoseRes, caldaConcRes, acidoRes, walesSteps, isCalculoPronto,
  copied, exportedDone, onCopy, onExportExploracao, onSeguirParcela,
}) => {
  const concLarge = concUnit.startsWith('mL') ? 'L' : 'kg';
  const walesAtivo = walesSteps.find((s) => s.ativoParaProduto) ?? walesSteps[0];
  const acimaMax = Boolean(doseMaxRef && ((tool === 'ajuste-eppo' && eppoRes.isComplete && eppoRes.doseAjustadaHa > doseMaxRef)));

  return (
    <div className="rounded-2xl bg-[#114037] p-4 text-white space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-1.5 text-[11px]">
        <span className="font-bold text-emerald-200">Rótulo Autorizado (DGAV):</span>
        <span className="font-mono font-extrabold text-white">{rotuloRefLabel}</span>
      </div>

      {tool === 'ajuste-eppo' && (!eppoRes.isComplete ? (
        <p className="rounded-xl bg-white/10 p-3 text-xs text-emerald-100">Selecione a <strong>Densidade Foliar</strong> e preencha altura, entrelinhas{eppoModelo === 'TRV' ? ', largura' : ''} e área da parcela para calcular o ajuste EPPO 3D.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          <div><p className="text-[10px] font-bold uppercase text-emerald-200">{eppoModelo === 'TRV' ? 'Índice TRV' : 'Índice LWA'}</p><p className="font-mono text-base sm:text-lg font-extrabold">{formatPtCalc(eppoRes.indiceAtivo, 0)} <span className="text-[11px]">{eppoModelo === 'TRV' ? 'm³/ha' : 'm²/ha'}</span></p></div>
          <div><p className="text-[10px] font-bold uppercase text-emerald-200">Dose Parcela</p><p className="font-mono text-base sm:text-lg font-extrabold">{formatPtCalc(eppoRes.doseAjustadaHa, 2)} <span className="text-[11px]">{unitGa}</span></p></div>
          <div><p className="text-[10px] font-bold uppercase text-emerald-200">Total Produto</p><p className="font-mono text-base sm:text-lg font-extrabold">{formatPtCalc(eppoRes.totalProdutoParcela, 2)} <span className="text-[11px]">{baseUnit}</span></p></div>
        </div>
      ))}

      {tool === 'calda-dose' && (!caldaDoseRes.isComplete ? (
        <p className="rounded-xl bg-white/10 p-3 text-xs text-emerald-100">Introduza o <strong>Volume Aplicado (L/ha)</strong> e a <strong>Capacidade do Depósito (L)</strong> para calcular a mistura na sua parcela.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          <div><p className="text-[10px] font-bold uppercase text-emerald-200">Produto Depósito</p><p className="font-mono text-base sm:text-lg font-extrabold">{formatPtCalc(caldaDoseRes.quantidadeProdutoDeposito, 2)} {baseUnit}</p></div>
          <div><p className="text-[10px] font-bold uppercase text-emerald-200">Área Coberta</p><p className="font-mono text-base font-extrabold">{formatPtCalc(caldaDoseRes.areaCobertaHa, 2)} ha</p></div>
          <div><p className="text-[10px] font-bold uppercase text-emerald-200">Conc. Efetiva</p><p className="font-mono text-base font-extrabold">{formatPtCalc(caldaDoseRes.concentracaoEfetivaHl, 2)} {baseUnit}/hL</p></div>
        </div>
      ))}

      {tool === 'calda-conc' && (!caldaConcRes.isComplete ? (
        <p className="rounded-xl bg-white/10 p-3 text-xs text-emerald-100">Introduza a <strong>Capacidade do Depósito (L)</strong>{concMode === 'adulta' ? ' e os volumes recomendado/aplicado' : ''} para calcular a quantidade para o depósito.</p>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-3">
            <div><p className="text-[10px] font-bold uppercase text-emerald-200">Produto no Depósito</p><p className="font-mono text-xl font-extrabold">{formatPtCalc(caldaConcRes.quantidadeBase, 0)} {concUnit.replace('/hL', '')}</p></div>
            <div><p className="text-[10px] font-bold uppercase text-emerald-200">Equivalente ({concLarge})</p><p className="font-mono text-xl font-extrabold">{formatPtCalc(caldaConcRes.quantidadeConvertidaKgOuL, 3)} {concLarge}</p></div>
          </div>
          {concMode === 'adulta' && (
            <p className="rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-100">Dose equiv.: <span className="font-mono font-extrabold text-white">~{formatPtCalc(caldaConcRes.doseEquivalenteHa, 2)} {concLarge}/ha</span> (ajuste ×{formatPtCalc(caldaConcRes.fatorAjusteVolume, 2)})</p>
          )}
        </div>
      ))}

      {tool === 'ph-hidrolise' && (
        <div className={`rounded-xl p-3 text-xs space-y-1.5 ${acidoRes.estado === 'BLOQUEIO_CUPRICO' ? 'bg-red-600/85 text-white border border-red-300' : acidoRes.estado === 'NECESSITA_ACIDIFICACAO' ? 'bg-amber-400/20 text-amber-100 border border-amber-300/40' : acidoRes.estado === 'INCOMPLETO' ? 'bg-white/10 text-emerald-100' : 'bg-emerald-900/60 text-emerald-50 border border-emerald-400/30'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold text-sm flex items-center gap-1.5">{acidoRes.estado === 'ADEQUADO' ? <CheckCircle2 className="h-4 w-4 text-[#3CA64C]" /> : <AlertTriangle className="h-4 w-4 text-amber-300" />}{acidoRes.statusLabel}</span>
            <span className="rounded-full bg-black/25 px-2.5 py-0.5 font-mono text-[11px] font-bold">pH ótimo: {formatPtCalc(acidoRes.phOtimoMin, 1)}–{formatPtCalc(acidoRes.phOtimoMax, 1)}</span>
          </div>
          {acidoRes.estado === 'NECESSITA_ACIDIFICACAO' && (
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-black/20 p-2 font-mono">
              <div><p className="text-[10px] text-amber-200">Por hL (100 L)</p><p className="text-sm font-extrabold text-white">{formatPtCalc(acidoRes.dosePorHl, 1)} {acidoRes.unidade}/hL</p></div>
              <div><p className="text-[10px] text-amber-200">Total Depósito</p><p className="text-sm font-extrabold text-white">{formatPtCalc(acidoRes.totalDeposito, 1)} {acidoRes.unidade}</p></div>
            </div>
          )}
          <p className="leading-relaxed text-[11px]">{acidoRes.mensagem}</p>
        </div>
      )}

      {tool === 'ordem-wales' && (
        <div>
          <p className="text-[10px] font-bold uppercase text-emerald-200">Posição deste Produto na Ordem W.A.L.E.S.</p>
          <p className="mt-0.5 font-mono text-lg font-extrabold">{walesAtivo.codigo}</p>
          <p className="mt-1 text-xs text-emerald-100 leading-relaxed">{walesAtivo.descricao}</p>
        </div>
      )}

      {acimaMax && (
        <div className="flex items-center gap-1.5 rounded-xl bg-amber-400/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-100">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>Dose ajustada excede o limite do rótulo ({formatPtCalc(doseMaxRef!, 2)} {unitGa})</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
        <button type="button" disabled={!isCalculoPronto} onClick={onCopy} className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-300/35 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed">
          {copied ? <><Check className="h-3.5 w-3.5 text-[#3CA64C]" /> Copiado</> : <><Copy className="h-3.5 w-3.5" /> Copiar</>}
        </button>
        <button type="button" disabled={!isCalculoPronto} onClick={onExportExploracao} className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-300/35 bg-emerald-800/80 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed">
          <BookmarkCheck className="h-3.5 w-3.5" /> {exportedDone ? 'Exportado para a exploração' : 'Exportar para a exploração'}
        </button>
        <button type="button" disabled={!isCalculoPronto} onClick={onSeguirParcela} className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#3CA64C] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#329341] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed">
          <span>Copiar e seguir para a parcela</span> <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
