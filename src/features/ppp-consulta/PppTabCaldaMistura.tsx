import React from 'react';
import { AlertTriangle, Calculator, FlaskConical, ListOrdered } from 'lucide-react';
import type { ResultadoCompatibilidadeCalda } from '../../lib/database/ppp-compatibility.engine.ts';
import type { ParecerTecnicoPpp } from '../../lib/database/ppp-query-engine.service.ts';
import type { PppCalcToolId } from './ppp-calculos.helper';
import { resolverFormulacaoCanonicoTab2 } from './ppp-estado-visual.helper';
import type { GuiaTopicId } from './ppp-guia-topics';
import {
  formatSolubilidadePt, interpretarChuvaPratica, interpretarHidrolisePratica,
  interpretarLogKowPratico, interpretarPkaPratico, interpretarSolubilidadePratica,
} from './ppp-interpretacao-parametros.helper';
import { PppInfoCardWrapper } from './PppInfoCardWrapper';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import { formatPtNumber } from './usePppCatalogo';

interface PppTabCaldaMisturaProps {
  readonly parecer: ParecerTecnicoPpp;
  readonly prescricao: PrescricaoFitofarmaceuticaSeed | null;
  readonly mistura: ResultadoCompatibilidadeCalda | null;
  readonly onOpenCalculadora?: (tool: PppCalcToolId) => void;
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
}

export const PppTabCaldaMistura: React.FC<PppTabCaldaMisturaProps> = ({
  parecer, prescricao, mistura, onOpenCalculadora, onOpenGuia,
}) => {
  const params = parecer.avaliacoes_substancias[0]?.parametros_fisico_quimicos;
  const formDesc = resolverFormulacaoCanonicoTab2(parecer.produto, mistura);

  const propsTable = [
    {
      label: 'pH Ótimo da Calda',
      value: params?.ph_ideal_min !== undefined && params?.ph_ideal_max !== undefined ? `${formatPtNumber(params.ph_ideal_min, 1)} – ${formatPtNumber(params.ph_ideal_max, 1)}` : '6,0 – 7,5',
      hint: 'Manter a água nesta faixa antes de juntar o produto para estabilidade e eficácia máximas.',
    },
    {
      label: 'Hidrólise Alcalina',
      value: params?.hidrolise_alcalina_alerta ? 'Sensível (Evitar pH > 7,5)' : 'Estável em pH neutro',
      hint: interpretarHidrolisePratica(params?.hidrolise_alcalina_alerta),
    },
    {
      label: 'pKa',
      value: params?.pka !== undefined ? formatPtNumber(params.pka, 2) : (params?.pka_nota ?? 'Não ionizável'),
      hint: interpretarPkaPratico(params?.pka, params?.pka_nota),
    },
    {
      label: 'log Kow',
      value: params?.log_kow !== undefined ? formatPtNumber(params.log_kow, 2) : 'N/D',
      hint: interpretarLogKowPratico(params?.log_kow),
    },
    {
      label: 'Solubilidade',
      value: formatSolubilidadePt(params?.solubilidade_mg_l),
      hint: interpretarSolubilidadePratica(params?.solubilidade_mg_l),
    },
    {
      label: 'Resistência à lavagem (chuva)',
      value: params?.resistencia_chuva_horas !== undefined ? `${formatPtNumber(params.resistencia_chuva_horas, 1)} h${params.resistencia_chuva_classe ? ` · ${params.resistencia_chuva_classe}` : ''}` : 'N/D',
      hint: interpretarChuvaPratica(params?.resistencia_chuva_horas, params?.resistencia_chuva_classe),
    },
  ];

  return (
    <div className="space-y-4">
      <PppInfoCardWrapper
        title="Ordem W.A.L.E.S. & Compatibilidade no Depósito" summary="Sequência W.A.L.E.S. e pH."
        topicId="WALES_MISTURA" onOpenGuia={onOpenGuia} icon={<ListOrdered className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}
        badge={formDesc.sigla !== 'N/D' ? <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#114037]">Formulação {formDesc.textoCompleto}</span> : undefined}
      >
        <p className="text-sm leading-relaxed text-slate-700">
          {prescricao?.precaucoes_biologicas_mistura ?? 'Manter a agitação hidráulica contínua no depósito e efetuar Jar Test antes de misturas complexas.'}
        </p>
        {onOpenCalculadora && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => onOpenCalculadora('ordem-wales')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#114037] hover:bg-emerald-100 cursor-pointer"><Calculator className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> Ordem de Mistura (WALES)</button>
            <button type="button" onClick={() => onOpenCalculadora('ph-hidrolise')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-[#114037] hover:bg-emerald-50 cursor-pointer"><Calculator className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> Consultar pH &amp; Hidrólise</button>
          </div>
        )}
        {mistura && mistura.ph_alvo_recomendado.min >= 6.0 && (
          <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
            <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" strokeWidth={1.75} /><p><strong>Exceção Cúprica (pH ≥ 6,0):</strong> Formulações com cobre exigem pH igual ou superior a 6,0 (alvo <span className="font-mono font-bold tabular-nums">{formatPtNumber(mistura.ph_alvo_recomendado.min, 1)}–{formatPtNumber(mistura.ph_alvo_recomendado.max, 1)}</span>) para evitar fitotoxicidade.</p></div>
            <button type="button" onClick={() => onOpenGuia('PH_EXCECAO_CUPRICA')} className="shrink-0 font-bold underline cursor-pointer">Ver regra</button>
          </div>
        )}
      </PppInfoCardWrapper>

      <PppInfoCardWrapper title="Propriedades Físico-Químicas (pKa, log Kow & Lavagem)" summary="Estabilidade química e lavagem." topicId="PKA_LOGKOW_CHUVA" onOpenGuia={onOpenGuia} icon={<FlaskConical className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {propsTable.map((prop) => (
            <div key={prop.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500">{prop.label}</p>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">{prop.value}</p>
              <p className="mt-1 text-xs text-slate-600">{prop.hint}</p>
            </div>
          ))}
        </div>
      </PppInfoCardWrapper>

      <p className="px-1 text-[11px] text-slate-500">Fonte(s): AERU / PPDB · PES Stewardship · Referência DATERRA Smart · Data de recolha: 22/11/2026</p>
    </div>
  );
};
