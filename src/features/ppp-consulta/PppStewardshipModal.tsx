import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, ExternalLink, HelpCircle, RotateCcw, Sparkles, X } from 'lucide-react';
import type { EtlAtribuicaoLegal } from '../../lib/etl/etl-orchestrator.service.ts';
import type { ColecaoStewardship } from '../../lib/models/stewardship-learning.schema.ts';
import {
  GUIA_TEMAS_CATEGORIAS, PPP_GUIA_TOPICS, resolverCategoriaGuiaParaTopico,
  type GuiaCategoriaTabId, type GuiaPerguntaAcordeao, type GuiaTopicId,
} from './ppp-guia-topics';
import { PppStewardshipModalExtras } from './PppStewardshipModalExtras';
import { EPPO_DENSIDADE_FONTES_BIBLIOGRAFICAS } from './ppp-densidade.data';

interface PppStewardshipModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly selectedTopicId: GuiaTopicId | null;
  readonly defaultCategory?: GuiaCategoriaTabId;
  readonly onClearTopic: () => void;
  readonly stewardship: ColecaoStewardship;
  readonly atribuicoes: readonly EtlAtribuicaoLegal[];
  readonly disclaimerLegal: string;
}

const AccordionQuestionItem: React.FC<{
  readonly item: GuiaPerguntaAcordeao; readonly isOpen: boolean; readonly onToggle: () => void;
}> = ({ item, isOpen, onToggle }) => (
  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
    <button type="button" onClick={onToggle} className="flex w-full items-center justify-between bg-slate-50 p-4 text-left text-xs font-bold transition-all hover:bg-slate-100 sm:text-sm cursor-pointer">
      <span className="flex items-center gap-2.5 text-slate-800">
        <HelpCircle className="h-4 w-4 shrink-0 text-daterra-accent" strokeWidth={1.75} />
        <span>{item.pergunta}</span>
      </span>
      <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180 text-daterra-accent' : ''}`} strokeWidth={1.75} />
    </button>
    {isOpen && (
      <div className="animate-fade-in space-y-2 border-t border-slate-100 bg-white p-4 text-xs leading-relaxed text-slate-700 sm:p-5 sm:text-sm">
        <p><strong className="text-[#114037]">Fundamento Técnico:</strong> {item.fundamento_tecnico}</p>
        <p><strong className="text-[#114037]">Impacto na Decisão:</strong> {item.impacto_na_decisao}</p>
        <p><strong className="text-[#114037]">Aplicação Prática:</strong> {item.aplicacao_pratica}</p>
        <p><strong className="text-[#1D734B]">Procedimento Recomendado:</strong> {item.procedimento_recomendado}</p>
      </div>
    )}
  </div>
);

export const PppStewardshipModal: React.FC<PppStewardshipModalProps> = ({
  isOpen, onClose, selectedTopicId, defaultCategory = 'PRODUTO_CALDA', onClearTopic, stewardship, atribuicoes, disclaimerLegal,
}) => {
  const [activeCat, setActiveCat] = useState<GuiaCategoriaTabId>(defaultCategory);
  const [openKey, setOpenKey] = useState<string>('0');

  useEffect(() => {
    if (!isOpen) return;
    const cat = resolverCategoriaGuiaParaTopico(selectedTopicId, defaultCategory);
    setActiveCat(cat);
    const firstTopic = selectedTopicId ?? GUIA_TEMAS_CATEGORIAS.find((c) => c.id === cat)?.topicIds[0] ?? 'AUTORIZACAO_DATAS';
    setOpenKey(`${firstTopic}-0`);
  }, [selectedTopicId, defaultCategory, isOpen]);

  if (!isOpen) return null;

  const focusedTopic = selectedTopicId ? PPP_GUIA_TOPICS[selectedTopicId] : null;
  const activeCategoria = GUIA_TEMAS_CATEGORIAS.find((c) => c.id === activeCat) ?? GUIA_TEMAS_CATEGORIAS[0];
  const topicsToRender = focusedTopic ? [focusedTopic] : activeCategoria.topicIds.map((id) => PPP_GUIA_TOPICS[id]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Guia Técnico de Fitofarmacêuticos" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs animate-fade-in sm:p-4" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between border-b border-daterra-secondary/40 bg-daterra-primary p-4 text-white sm:p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-daterra-accent/30 bg-daterra-accent/20 text-daterra-accent">
              <BookOpen className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <span className="block text-[10px] font-extrabold uppercase tracking-widest text-daterra-accent">Cápsula de Conhecimento DATERRA Smart</span>
              <h3 className="mt-0.5 text-base font-black leading-tight text-white sm:text-lg">
                {focusedTopic ? focusedTopic.titulo : 'Guia Técnico · Consulta de Fitofarmacêuticos'}
              </h3>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar modal" className="touch-target shrink-0 rounded-full p-2 text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer">
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        <nav aria-label="Temas do Guia Técnico" className="grid shrink-0 grid-cols-1 gap-1.5 border-b border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
          {GUIA_TEMAS_CATEGORIAS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => { onClearTopic(); setActiveCat(cat.id); setOpenKey(`${cat.topicIds[0]}-0`); }}
              className={`min-h-[42px] rounded-xl border px-3 py-1.5 text-left text-xs font-bold transition cursor-pointer ${activeCat === cat.id && !focusedTopic ? 'border-[#114037] bg-[#114037] text-white' : activeCat === cat.id ? 'border-[#114037] bg-emerald-50 text-[#114037]' : 'border-slate-200 bg-white text-slate-700 hover:border-[#1D734B]'}`}
            >
              {cat.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 scrollbar-thin sm:p-6">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
            <p className="font-bold uppercase tracking-wide">Aviso Regulamentar</p>
            <p className="mt-1">{disclaimerLegal}</p>
          </div>

          {topicsToRender.map((topic) => (
            <section key={topic.id} className="space-y-2.5">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wide text-daterra-primary sm:text-sm">
                <Sparkles className="h-4 w-4 shrink-0 text-daterra-accent" strokeWidth={1.75} />
                <span>{topic.titulo}</span>
              </div>
              <div className="space-y-2">
                {topic.perguntas.map((q, idx) => {
                  const key = `${topic.id}-${idx}`;
                  return <AccordionQuestionItem key={key} item={q} isOpen={openKey === key} onToggle={() => setOpenKey(openKey === key ? '' : key)} />;
                })}
              </div>
            </section>
          ))}

          {!focusedTopic && activeCat === 'PRODUTO_CALDA' && <PppStewardshipModalExtras stewardship={stewardship} atribuicoes={atribuicoes} />}
          {(activeCat === 'CULTURA_FENOLOGIA' || selectedTopicId === 'CULTURA_FENOLOGIA' || selectedTopicId === 'DOSES_EPPO_3D') && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#114037]">Fontes Bibliográficas — Densidade &amp; Calibração EPPO 3D</h4>
              <ul className="space-y-1.5 text-[11px] leading-relaxed text-slate-700 list-disc pl-4">
                {EPPO_DENSIDADE_FONTES_BIBLIOGRAFICAS.map((ref) => <li key={ref}>{ref}</li>)}
              </ul>
            </section>
          )}

          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-daterra-primary to-daterra-secondary p-4 text-white shadow-md sm:flex-row">
            <div className="space-y-0.5 text-center sm:text-left">
              <span className="block text-[10px] font-extrabold uppercase tracking-wider text-daterra-accent">Academia DATERRA</span>
              <p className="text-xs font-medium text-slate-200">Aprofunde o rigor agronómico com módulos interativos e certificação.</p>
            </div>
            <a href="https://academia.daterra.com.pt" target="_blank" rel="noopener noreferrer" className="touch-target flex shrink-0 items-center gap-2 rounded-xl bg-daterra-accent px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all hover:bg-daterra-accent/90 sm:text-sm">
              <span>Aceder à Academia</span>
              <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
            </a>
          </div>
        </div>

        <div className={`flex shrink-0 border-t border-slate-200 bg-slate-50 p-4 ${focusedTopic ? 'justify-between gap-3' : 'justify-end'}`}>
          {focusedTopic && (
            <button type="button" onClick={onClearTopic} className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-[#114037] bg-white px-4 py-2.5 text-xs font-bold text-[#114037] hover:bg-emerald-50 cursor-pointer">
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} /> Ver tema completo
            </button>
          )}
          <button type="button" onClick={onClose} className="touch-target rounded-xl bg-daterra-primary px-6 py-2.5 text-xs font-bold text-white shadow-md transition-colors hover:bg-daterra-primary-hover cursor-pointer">
            Compreendido
          </button>
        </div>
      </div>
    </div>
  );
};
