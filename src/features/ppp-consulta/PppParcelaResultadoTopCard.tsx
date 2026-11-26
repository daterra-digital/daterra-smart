import React from 'react';
import { AlertTriangle, Calculator } from 'lucide-react';
import type { ResultadoCompatibilidadeCalda } from '../../lib/database/ppp-compatibility.engine.ts';
import { formatPtNumber } from './usePppCatalogo';

interface PppParcelaResultadoTopCardProps {
  readonly rotuloDose: string;
  readonly rotuloConc: string;
  readonly rotuloVolume: string;
  readonly rotuloSpe3: number;
  readonly unidadeBase: string;
  readonly hasInputsCompletos: boolean;
  readonly produtoTotal: number;
  readonly produtoPorDeposito: number;
  readonly volumeCaldaHa: number | null;
  readonly concEfetivaLabel: string;
  readonly spe3Ajustada: number;
  readonly acidoInfo?: string | null;
  readonly mistura: ResultadoCompatibilidadeCalda | null;
}

export const PppParcelaResultadoTopCard: React.FC<PppParcelaResultadoTopCardProps> = ({
  rotuloDose, rotuloConc, rotuloVolume, rotuloSpe3, unidadeBase, hasInputsCompletos,
  produtoTotal, produtoPorDeposito, volumeCaldaHa, concEfetivaLabel, spe3Ajustada,
  acidoInfo, mistura,
}) => (
  <div className="space-y-2.5">
    <div className="rounded-2xl bg-[#114037] p-4 text-white space-y-3 shadow-sm">
      <div className="rounded-xl bg-white/10 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-emerald-200">Rótulo Autorizado (DGAV):</span>
        <span className="font-mono font-bold text-white">{rotuloDose} · {rotuloConc} · {rotuloVolume} · SPe3 {rotuloSpe3} m</span>
      </div>

      {!hasInputsCompletos ? (
        <p className="rounded-xl bg-white/10 p-3 text-xs text-emerald-100">
          Selecione um perfil, aplique um cálculo guardado ou preencha <strong>Depósito</strong>, <strong>Área</strong> e <strong>Volume</strong> abaixo para calcular a prescrição da sua parcela.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div><p className="text-[10px] uppercase text-emerald-200">Total Produto (Parcela)</p><p className="mt-0.5 font-mono text-base font-extrabold tabular-nums">{formatPtNumber(produtoTotal, 2)} {unidadeBase}</p></div>
          <div><p className="text-[10px] uppercase text-emerald-200">Produto / Depósito</p><p className="mt-0.5 font-mono text-base font-extrabold tabular-nums">{formatPtNumber(produtoPorDeposito, 2)} {unidadeBase}</p></div>
          <div><p className="text-[10px] uppercase text-emerald-200">Volume Aplicado</p><p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums">{volumeCaldaHa ? `${formatPtNumber(volumeCaldaHa, 0)} L/ha` : 'N/D'}</p></div>
          <div><p className="text-[10px] uppercase text-emerald-200">Conc. Efetiva</p><p className="mt-0.5 font-mono text-sm font-extrabold tabular-nums">{concEfetivaLabel}</p></div>
          <div><p className="text-[10px] uppercase text-emerald-200">Corretor Ácido / pH</p><p className="mt-0.5 font-mono text-xs font-extrabold">{acidoInfo || 'Sem correção ácida'}</p></div>
          <div><p className="text-[10px] uppercase text-emerald-200">SPe3 Ajustada</p><p className="mt-0.5 font-mono text-base font-extrabold tabular-nums">{spe3Ajustada} m</p></div>
        </div>
      )}
    </div>

    {mistura && (
      <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
        <p className="flex items-center gap-1.5 font-bold text-slate-800"><Calculator className="h-4 w-4 shrink-0 text-[#1D734B]" strokeWidth={1.75} />Ordem W.A.L.E.S.: {mistura.ordem_wales.map((w) => `${w.ordem}. ${w.nome_comercial} (${w.formulacao})`).join(' → ')}</p>
        {mistura.alertas.map((a) => (
          <p key={a.codigo} className={`flex items-start gap-1.5 rounded-lg p-2 ${a.severidade === 'BLOQUEIO' ? 'bg-red-100 text-red-900' : 'bg-amber-100 text-amber-900'}`}>
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} /><span><strong>{a.severidade}:</strong> {a.mensagem}</span>
          </p>
        ))}
      </div>
    )}
  </div>
);
