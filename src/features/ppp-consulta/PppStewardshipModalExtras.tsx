import React from 'react';
import { HardHat, ListOrdered, Scale, ShieldAlert } from 'lucide-react';
import type { EtlAtribuicaoLegal } from '../../lib/etl/etl-orchestrator.service.ts';
import type { ColecaoStewardship } from '../../lib/models/stewardship-learning.schema.ts';
import { DEFINICOES_EPI_SEED } from './ppp-prescricoes-seed';

const WALES_GUIDE = [
  '1. Corretor de pH / Água (encher depósito até 50%)',
  '2. Pós Molháveis e Solúveis (SP / WP / WG)',
  '3. Suspensões em Cápsulas (CS)',
  '4. Suspensões Concentradas (SC)',
  '5. Emulsões e Dispersões em Óleo (EW / EC / OD)',
  '6. Concentrados Solúveis e Adjuvantes (SL)',
];

interface PppStewardshipModalExtrasProps {
  readonly stewardship: ColecaoStewardship;
  readonly atribuicoes: readonly EtlAtribuicaoLegal[];
}

export const PppStewardshipModalExtras: React.FC<PppStewardshipModalExtrasProps> = ({
  stewardship,
  atribuicoes,
}) => (
  <>
    <section className="space-y-2">
      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
        <ListOrdered className="h-4 w-4 text-daterra-accent" strokeWidth={1.75} /> Ordem W.A.L.E.S. &amp; Regras PES
      </h4>
      <ul className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
        {WALES_GUIDE.map((step) => (
          <li key={step} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-800">{step}</li>
        ))}
      </ul>
      {stewardship.regras_mitigacao.map((r) => (
        <div key={`${r.etapa}-${r.condicao_disparo}`} className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#1D734B]" strokeWidth={1.75} />
          <span><strong>{r.etapa} · {r.condicao_disparo}:</strong> {r.acao_recomendada}</span>
        </div>
      ))}
    </section>

    <section className="space-y-2">
      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
        <HardHat className="h-4 w-4 text-daterra-accent" strokeWidth={1.75} /> Dicionário de EPI &amp; Fontes
      </h4>
      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        {DEFINICOES_EPI_SEED.map((epi) => (
          <div key={epi.codigo_epi} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
            <p className="font-bold text-slate-900">{epi.nome_curto} ({epi.fase_operacional})</p>
            <p className="mt-0.5 text-slate-600">{epi.descricao_detalhada}</p>
          </div>
        ))}
      </div>
      {atribuicoes.map((a, idx) => (
        <p key={`${a.texto_atribuicao ?? 'attr'}-${idx}`} className="flex items-center gap-1.5 rounded-xl bg-slate-50 p-2 text-[11px] text-slate-600">
          <Scale className="h-3.5 w-3.5 shrink-0 text-daterra-accent" strokeWidth={1.75} />
          <span>{a.texto_atribuicao}</span>
        </p>
      ))}
    </section>
  </>
);
