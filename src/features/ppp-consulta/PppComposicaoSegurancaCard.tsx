import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import type { GuiaTopicId } from './ppp-guia-topics';
import {
  parseResistenciaTag,
  resolverGrupoQuimicoSubstancia,
  resolverGrupoResistencia,
  traduzirSegurancaClp,
} from './ppp-terminologia-legivel.helper';
import { PppInfoCardWrapper } from './PppInfoCardWrapper';
import { formatPtNumber } from './usePppCatalogo';

interface PppComposicaoSegurancaCardProps {
  readonly produto: DimensaoIdentidadeProduto;
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
}

export const PppComposicaoSegurancaCard: React.FC<PppComposicaoSegurancaCardProps> = ({
  produto,
  onOpenGuia,
}) => {
  const [showSafetyInfo, setShowSafetyInfo] = useState(false);

  useEffect(() => {
    setShowSafetyInfo(false);
  }, [produto.apv_acm]);

  const gruposResistencia = resolverGrupoResistencia(produto);
  const clp = traduzirSegurancaClp(produto.pictogramas_clp, produto.classificacao_toxicologica);
  const totalFrases = clp.frasesLegiveis.length || clp.codigosOriginais.length;

  return (
    <PppInfoCardWrapper
      title="Composição, Resistência e Segurança"
      summary="Substâncias ativas, grupo químico, FRAC/IRAC/HRAC e segurança."
      topicId="CLASSIFICACAO_5_EIXOS"
      onOpenGuia={onOpenGuia}
    >
      <div className="space-y-2.5">
        {produto.substancias_ativas.map((item) => (
          <div key={item.substancia.id_interno} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-bold text-slate-900">{item.substancia.nome_comum_iso}</p>
              <p className="font-mono text-xs text-slate-600">
                CAS {item.substancia.cas_number ?? 'N/D'} · {formatPtNumber(item.concentracao, 1)} {item.unidade_concentracao}
                {item.equivalente_elemento_puro !== undefined && ` · Equiv. puro: ${formatPtNumber(item.equivalente_elemento_puro, 1)} ${item.unidade_elemento_puro ?? ''}`}
              </p>
              <p className="text-xs text-slate-700">
                <span className="font-semibold text-slate-600">Grupo Químico:</span> {resolverGrupoQuimicoSubstancia(item, produto)}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-[#114037]">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {item.substancia.estado_aprovacao_ue}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
        <span className="text-xs font-bold text-slate-600">Gestão de Resistência:</span>
        {gruposResistencia.map((grp) => {
          const parsed = parseResistenciaTag(grp);
          return (
            <span key={grp} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#114037]">
              {parsed.codigo && <span className="rounded bg-[#114037] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">{parsed.codigo}</span>}
              {parsed.texto && <span>{parsed.texto}</span>}
            </span>
          );
        })}
      </div>

      <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-bold text-slate-800">
            <ShieldAlert className="h-4 w-4 text-amber-700" strokeWidth={1.75} aria-hidden="true" />
            Palavra-sinal: <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-950">{clp.palavraSinal}</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {clp.pictogramasTraduzidos.map((pic) => <span key={pic} className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">{pic}</span>)}
          </div>
        </div>
        {totalFrases > 0 && (
          <div className="border-t border-slate-200 pt-2">
            <button type="button" onClick={() => setShowSafetyInfo((v) => !v)} aria-expanded={showSafetyInfo} className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-[#114037] hover:underline cursor-pointer">
              <span>Informações de Segurança ({totalFrases})</span>
              {showSafetyInfo ? <ChevronUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> : <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            </button>
            {showSafetyInfo && (
              <div className="mt-1.5 space-y-2">
                {clp.frasesLegiveis.length > 0 && <ul className="list-disc space-y-0.5 pl-4 text-slate-700">{clp.frasesLegiveis.map((f) => <li key={f}>{f}</li>)}</ul>}
                {clp.codigosOriginais.length > 0 && <p className="font-mono text-[11px] leading-relaxed text-slate-600">Códigos regulamentares: {clp.codigosOriginais.join(' · ')}</p>}
              </div>
            )}
          </div>
        )}
      </div>
    </PppInfoCardWrapper>
  );
};
