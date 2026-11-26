import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ChevronLeft, Globe, SlidersHorizontal } from 'lucide-react';
import { PppCalculadoraSheet } from './PppCalculadoraSheet';
import { PppCatalogoSelectorBar } from './PppCatalogoSelectorBar';
import { PppDistribuidorCard } from './PppDistribuidorCard';
import { PppDistribuidorModal } from './PppDistribuidorModal';
import { PppFirstPlanCard } from './PppFirstPlanCard';
import { PppFunnelCockpitCard } from './PppFunnelCockpitCard';
import { PppLegalSourcesAccordion } from './PppLegalSourcesAccordion';
import { PppPersonalizarDroneModal } from './PppPersonalizarDroneModal';
import { PppPersonalizarParcelaModal } from './PppPersonalizarParcelaModal';
import { PppProdutosListaCard } from './PppProdutosListaCard';
import { filtrarListaPorPilulaRapida } from './ppp-directory.helper';
import { PppQuickDirectoryCard } from './PppQuickDirectoryCard';
import { PppStewardshipModal } from './PppStewardshipModal';
import { PppTabAmbienteDrone } from './PppTabAmbienteDrone';
import { PppTabAutorizacao } from './PppTabAutorizacao';
import { PppTabDroneUav } from './PppTabDroneUav';
import { PppTabPrescricao } from './PppTabPrescricao';
import { ALL_OPTION_ID } from './ppp-cascade.helper';
import type { CalculoPppGuardado } from './ppp-calculos-storage.helper';
import type { PppCatalogoModo } from './ppp-catalog-loader.helper';
import { isSeparadorDroneUavVisivel, type FunnelEntryMode } from './ppp-funnel-search.helper';
import type { GuiaCategoriaTabId, GuiaTopicId } from './ppp-guia-topics';
import { usePppCatalogo } from './usePppCatalogo';
import { usePppFunnelState } from './usePppFunnelState';

type PppTechnicalTab = 'autorizacao' | 'prescricao' | 'ambiente' | 'drone';

const TECHNICAL_TABS: ReadonlyArray<{ id: PppTechnicalTab; label: string }> = [
  { id: 'autorizacao', label: '1. Autorização & Composição' },
  { id: 'prescricao', label: '2. Condições de Utilização & Calda' },
  { id: 'ambiente', label: '3. Segurança & Ambiente' },
  { id: 'drone', label: '4. Drone UAV' },
];

export const PppConsultaView: React.FC = () => {
  const navigate = useNavigate();
  const c = usePppCatalogo();
  const f = usePppFunnelState();
  const [activeTab, setActiveTab] = useState<PppTechnicalTab>('autorizacao');
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState<GuiaTopicId | null>(null);
  const [isParcelaModalOpen, setIsParcelaModalOpen] = useState(false);
  const [parcelaTransfer, setParcelaTransfer] = useState<CalculoPppGuardado | null>(null);
  const [isDroneModalOpen, setIsDroneModalOpen] = useState(false);

  const produtoAtivo = c.parecer?.produto ?? null;
  const isDroneTabVisible = isSeparadorDroneUavVisivel(produtoAtivo);
  const visibleTabs = useMemo(() => (isDroneTabVisible ? TECHNICAL_TABS : TECHNICAL_TABS.filter((t) => t.id !== 'drone')), [isDroneTabVisible]);
  const hasCombinacaoEspecifica = Boolean(c.selectedEppo && c.selectedEppo !== ALL_OPTION_ID && c.selectedInimigo && c.selectedInimigo !== ALL_OPTION_ID);
  const isTelaInicial = c.isTelaInicialBase && f.activeDirectoryMode === null;
  const showCockpit = !f.activeDirectoryMode && !c.isSearchListOpen && (!c.selectedApv || c.selectedApv === ALL_OPTION_ID) && (c.selectedEppo !== ALL_OPTION_ID || c.selectedInimigo !== ALL_OPTION_ID);
  const showListaProdutos = f.activeDirectoryMode === 'produto' || c.isSearchListOpen;
  const produtosListaComPilula = useMemo(() => (f.activeDirectoryMode === 'produto' ? filtrarListaPorPilulaRapida(c.listaProdutosFiltrados, f.quickFilterPill, c.catalogoModo) : c.listaProdutosFiltrados), [f.activeDirectoryMode, f.quickFilterPill, c.listaProdutosFiltrados, c.catalogoModo]);

  useEffect(() => { if (activeTab === 'drone' && !isDroneTabVisible) setActiveTab('autorizacao'); }, [activeTab, isDroneTabVisible]);

  const resolucaoDistribuidora = f.resolverDistribuidoraProduto(produtoAtivo);
  const defaultGuideCat: GuiaCategoriaTabId = showCockpit && c.selectedInimigo !== ALL_OPTION_ID && c.selectedEppo === ALL_OPTION_ID ? 'INIMIGO_PROTECAO_INTEGRADA' : showCockpit && c.selectedEppo !== ALL_OPTION_ID ? 'CULTURA_FENOLOGIA' : 'PRODUTO_CALDA';
  const handleOpenGuiaTopic = (topicId: GuiaTopicId) => { setSelectedTopicId(topicId); setIsGuideOpen(true); };
  const handleVoltarAoInicio = () => { f.resetFunnelUi(); setActiveTab('autorizacao'); c.voltarAoInicio(true); };
  const handleChangeCatalogoModo = (modo: PppCatalogoModo) => { f.resetFunnelUi(); setActiveTab('autorizacao'); c.setCatalogoModo(modo); };
  const handleEntryAction = (mode: FunnelEntryMode) => { c.voltarAoInicio(false); f.openDirectoryMode(mode); };
  const handleSelectFunilContexto = (eppo: string, inimigo: string, apv = ALL_OPTION_ID) => { f.setActiveDirectoryMode(null); c.selecionarFunilContexto(eppo, inimigo, apv); };
  const handleSelectProdutoLista = (apv: string) => { f.setActiveDirectoryMode(null); setActiveTab('autorizacao'); c.selecionarProdutoDaLista(apv); };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-5 pb-40 md:pb-32 animate-fade-in">
      <header className="bg-white rounded-3xl px-4 sm:px-5 py-4 border border-slate-200 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <button type="button" onClick={() => navigate('/ferramentas')} className="touch-target px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex items-center gap-1.5 text-xs font-bold cursor-pointer shrink-0">
            <ChevronLeft className="w-4 h-4 text-[#114037]" strokeWidth={1.75} aria-hidden="true" /><span>Voltar</span>
          </button>
          <div className="h-8 w-[1px] bg-slate-200 hidden sm:block" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-[#114037]">Consulta de Fitofarmacêuticos</h1>
              <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#114037] border border-emerald-300">Base PPP Offline</span>
            </div>
            <p className="text-xs text-slate-600">Pesquisa preditiva por produto, cultura, inimigo cultural e compatibilidade de calda</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <Globe className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} />
            <span className="font-bold text-[#114037]">Portugal (PT · DGAV)</span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">Outros: Brevemente</span>
          </div>
          <button type="button" onClick={() => { setSelectedTopicId(null); setIsGuideOpen(true); }} className="touch-target inline-flex items-center justify-center gap-2 rounded-xl border border-[#114037] bg-white px-4 py-2 text-xs font-bold text-[#114037] hover:bg-emerald-50 cursor-pointer">
            <BookOpen className="h-4 w-4" strokeWidth={1.75} />Guia Técnico
          </button>
        </div>
      </header>

      {c.isLoading && <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">A carregar catálogo completo offline...</div>}
      {c.errorMessage && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{c.errorMessage}</div>}

      {!c.isLoading && (
        <>
          <PppCatalogoSelectorBar catalogoModo={c.catalogoModo} onChangeCatalogoModo={handleChangeCatalogoModo} counts={c.catalogoCounts} />
          <PppFirstPlanCard
            parecer={c.parecer} prescricao={c.prescricaoAtual} filtroSifito={c.filtroSifito}
            selectedEppo={c.selectedEppo} selectedInimigo={c.selectedInimigo}
            culturaOptions={c.culturaOptions} inimigoOptions={c.inimigoOptions} onOpenGuia={handleOpenGuiaTopic}
            searchQuery={c.searchQuery} onSearchQueryChange={(q) => { f.setActiveDirectoryMode(null); c.setSearchQuery(q); }}
            isTelaInicial={isTelaInicial} onVoltarAoInicio={handleVoltarAoInicio}
            activeDirectoryMode={f.activeDirectoryMode} entryMode={f.entryMode} onEntryAction={handleEntryAction}
            sugestoesPreditivas={c.sugestoesPreditivas} onSelectFunilContexto={handleSelectFunilContexto}
            resolucaoDistribuidora={resolucaoDistribuidora} onOpenDistribuidorModal={() => f.abrirDistribuidorModal(produtoAtivo)}
          />

          {f.activeDirectoryMode && (
            <PppQuickDirectoryCard
              mode={f.activeDirectoryMode} catalogoModo={c.catalogoModo}
              filtroSifito={c.filtroSifito} onChangeFiltroSifito={c.setFiltroSifito}
              selectedPill={f.quickFilterPill} onSelectPill={f.setQuickFilterPill}
              funnelIndex={c.funnelIndex} searchQuery={c.searchQuery}
              onSelectCultura={(k) => handleSelectFunilContexto(k, ALL_OPTION_ID, ALL_OPTION_ID)}
              onSelectInimigo={(k) => handleSelectFunilContexto(ALL_OPTION_ID, k, ALL_OPTION_ID)}
            />
          )}

          {showListaProdutos ? (
            <PppProdutosListaCard produtos={produtosListaComPilula} catalogoModo={c.catalogoModo} filtroSifito={c.filtroSifito} distribuidores={f.distribuidores} onSelectProduto={handleSelectProdutoLista} />
          ) : showCockpit ? (
            <PppFunnelCockpitCard
              selectedEppo={c.selectedEppo} selectedInimigo={c.selectedInimigo} prescricoes={c.prescricoesAtivas} produtos={c.produtosCatalogo}
              culturasMap={c.culturasMap} inimigosMap={c.inimigosMap} distribuidores={f.distribuidores}
              onSelectCulturaInimigo={(eppo, inim) => handleSelectFunilContexto(eppo, inim, ALL_OPTION_ID)}
              onSelectProduto={handleSelectProdutoLista} onOpenGuia={handleOpenGuiaTopic}
            />
          ) : !isTelaInicial && c.parecer && (
            <>
              <nav aria-label="Separadores técnicos PPP" className={`grid gap-2 ${visibleTabs.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 lg:grid-cols-4'}`}>
                {visibleTabs.map((tab) => (
                  <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={`min-h-[48px] rounded-2xl border px-3 py-2.5 text-left text-xs font-bold transition cursor-pointer ${activeTab === tab.id ? 'border-[#114037] bg-[#114037] text-white shadow-xs' : 'border-slate-200 bg-white text-slate-700 hover:border-[#1D734B]'}`}>
                    <span className="block">{tab.label}</span>
                  </button>
                ))}
              </nav>

              {activeTab === 'autorizacao' && (
                <div className="space-y-4">
                  <PppDistribuidorCard produto={c.parecer.produto} resolucao={resolucaoDistribuidora} onRequestUpdate={() => f.abrirDistribuidorModal(c.parecer?.produto)} />
                  <PppTabAutorizacao produto={c.parecer.produto} prescricao={hasCombinacaoEspecifica ? c.prescricaoAtual : null} gruposCulturasInimigos={c.gruposCulturasInimigos} selectedEppo={c.selectedEppo} selectedInimigo={c.selectedInimigo} onSelectFinalidade={c.selecionarFinalidadeProduto} onOpenGuia={handleOpenGuiaTopic} />
                </div>
              )}
              {activeTab === 'prescricao' && (
                <PppTabPrescricao estadoMembro={c.estadoMembro} prescricao={c.prescricaoAtual} parecer={c.parecer} mistura={c.misturaBase} hasCombinacaoEspecifica={hasCombinacaoEspecifica} onSelecionarFinalidadeClick={() => setActiveTab('autorizacao')} onOpenCalculadora={f.abrirCalcSheet} onOpenGuia={handleOpenGuiaTopic} />
              )}
              {activeTab === 'ambiente' && (
                <PppTabAmbienteDrone estadoMembro={c.estadoMembro} parecer={c.parecer} prescricao={c.prescricaoAtual} hasCombinacaoEspecifica={hasCombinacaoEspecifica} onSelecionarFinalidadeClick={() => setActiveTab('autorizacao')} onOpenGuia={handleOpenGuiaTopic} />
              )}
              {activeTab === 'drone' && isDroneTabVisible && <PppTabDroneUav produto={c.parecer.produto} estadoMembro={c.estadoMembro} onOpenGuia={handleOpenGuiaTopic} />}

              <div className="pt-1">
                <button type="button" disabled={c.bloqueiaExportacao} onClick={() => (activeTab === 'drone' && isDroneTabVisible ? setIsDroneModalOpen(true) : setIsParcelaModalOpen(true))} className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold shadow-sm ${c.bloqueiaExportacao ? 'cursor-not-allowed bg-slate-200 text-slate-500 opacity-50 pointer-events-none' : 'bg-[#114037] text-white hover:bg-[#1D734B] cursor-pointer'}`}>
                  <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
                  {c.bloqueiaExportacao ? 'Personalização e Exportação Bloqueadas (Venda e Uso Interditos)' : activeTab === 'drone' ? 'Personalizar para a Minha Parcela (Drone UAV)' : 'Personalizar para a Minha Parcela'}
                </button>
              </div>
              <PppPersonalizarParcelaModal isOpen={isParcelaModalOpen} onClose={() => { setIsParcelaModalOpen(false); setParcelaTransfer(null); }} produto={c.parecer.produto} prescricao={c.prescricaoAtual} todosProdutosOptions={c.todosProdutosOptions} sdrtOptions={c.sdrtOptions} simularMisturaParcela={c.simularMisturaParcela} onOpenGuiaTopic={handleOpenGuiaTopic} bloqueiaExportacao={c.bloqueiaExportacao} transferredCalc={parcelaTransfer} />
              <PppPersonalizarDroneModal isOpen={isDroneModalOpen} onClose={() => setIsDroneModalOpen(false)} produto={c.parecer.produto} prescricao={c.prescricaoAtual} estadoMembro={c.estadoMembro} onOpenGuiaTopic={handleOpenGuiaTopic} bloqueiaExportacao={c.bloqueiaExportacao} />
              <PppCalculadoraSheet isOpen={f.calcSheet.isOpen} initialTool={f.calcSheet.tool} parecer={c.parecer} prescricao={c.prescricaoAtual} onClose={f.fecharCalcSheet} onSeguirParaParcela={(calc) => { f.fecharCalcSheet(); setParcelaTransfer(calc); setIsParcelaModalOpen(true); }} />
            </>
          )}

          <PppLegalSourcesAccordion dataRecolha={c.dataRecolha} />
          <PppDistribuidorModal isOpen={f.distModal.isOpen} onClose={f.fecharDistribuidorModal} initialDistribuidora={f.distModal.empresaDistribuidora} initialMorada={f.distModal.morada} initialCodigoPostal={f.distModal.codigoPostal} initialTelefone={f.distModal.telefone} initialEmail={f.distModal.email} initialWebsite={f.distModal.website} initialDetentora={f.distModal.empresaDetentora} initialProdutoApv={f.distModal.produtoApv} />
          <PppStewardshipModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} selectedTopicId={selectedTopicId} defaultCategory={defaultGuideCat} onClearTopic={() => setSelectedTopicId(null)} stewardship={c.parecer?.stewardship ?? { pilulas: [], regras_mitigacao: [] }} atribuicoes={c.parecer?.atribuicoes_legais ?? []} disclaimerLegal={c.parecer?.disclaimer_legal ?? 'Consulta informativa baseada no catálogo SIFITO/DGAV e EPPO v2.'} />
        </>
      )}
    </div>
  );
};
