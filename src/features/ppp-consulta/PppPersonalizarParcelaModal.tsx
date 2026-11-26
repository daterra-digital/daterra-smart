import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, FileText, FlaskConical, MessageCircle, Pencil, Share2, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { DaterraKeypadModal } from '../../components/keypad/DaterraKeypadModal';
import { db, type ProfileCalibration } from '../../db/db';
import type { ResultadoCompatibilidadeCalda } from '../../lib/database/ppp-compatibility.engine.ts';
import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData';
import { eliminarCalculoGuardado, listarCalculosGuardadosProduto, type CalculoPppGuardado } from './ppp-calculos-storage.helper';
import { formatMetricRange } from './ppp-cascade.helper';
import type { GuiaTopicId } from './ppp-guia-topics';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import { PppParcelaResultadoTopCard } from './PppParcelaResultadoTopCard';
import { PppPulviScoreCard } from './PppPulviScoreCard';
import { formatConcentracaoCalda, formatNumeroRegisto } from './ppp-terminologia-legivel.helper';
import { exportarPrescricaoPdf, exportarPrescricaoWhatsApp } from './pppExportHelpers';
import { formatPtNumber } from './usePppCatalogo';

interface PppPersonalizarParcelaModalProps {
  readonly isOpen: boolean; readonly onClose: () => void; readonly produto: DimensaoIdentidadeProduto;
  readonly prescricao: PrescricaoFitofarmaceuticaSeed | null; readonly todosProdutosOptions: CatalogSelectOption[];
  readonly sdrtOptions: CatalogSelectOption[]; readonly onOpenGuiaTopic: (topicId: GuiaTopicId) => void;
  readonly simularMisturaParcela: (segundoApv: string, phAgua: number) => ResultadoCompatibilidadeCalda | null;
  readonly bloqueiaExportacao?: boolean; readonly transferredCalc?: CalculoPppGuardado | null;
}

export const PppPersonalizarParcelaModal: React.FC<PppPersonalizarParcelaModalProps> = ({
  isOpen, onClose, produto, prescricao, todosProdutosOptions, sdrtOptions, simularMisturaParcela, onOpenGuiaTopic, bloqueiaExportacao = false, transferredCalc = null,
}) => {
  const [modo, setModo] = useState<'perfis' | 'manual' | 'guardados'>('manual');
  const [calibracoes, setCalibracoes] = useState<ProfileCalibration[]>([]);
  const [guardados, setGuardados] = useState<CalculoPppGuardado[]>([]);
  const [selectedCalibId, setSelectedCalibId] = useState('');
  const [depositoL, setDepositoL] = useState<number | null>(null);
  const [areaHa, setAreaHa] = useState<number | null>(null);
  const [volumeCaldaHa, setVolumeCaldaHa] = useState<number | null>(null);
  const [phAgua, setPhAgua] = useState<number | null>(null);
  const [doseOverrideHa, setDoseOverrideHa] = useState<number | null>(null);
  const [acidoInfo, setAcidoInfo] = useState<string | null>(null);
  const [segundoApv, setSegundoApv] = useState('');
  const [bicoSdrtPct, setBicoSdrtPct] = useState(50);
  const [activeKeypad, setActiveKeypad] = useState<'deposito' | 'area' | 'volume' | 'ph' | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const aplicarCalculoGuardado = (calc: CalculoPppGuardado) => {
    if (calc.depositoL) setDepositoL(calc.depositoL);
    if (calc.areaHa) setAreaHa(calc.areaHa);
    if (calc.volumeCaldaLHa) setVolumeCaldaHa(calc.volumeCaldaLHa);
    if (calc.phAgua) setPhAgua(calc.phAgua);
    if (calc.doseAjustadaHa) setDoseOverrideHa(calc.doseAjustadaHa);
    if (calc.acidoTotalDeposito && calc.acidoUnidade) setAcidoInfo(`${formatPtNumber(calc.acidoTotalDeposito, 1)} ${calc.acidoUnidade} (${calc.acidoLabel ?? 'Corretor'})`);
    setModo('manual');
  };

  useEffect(() => {
    if (!isOpen) return;
    db.profiles_calibrations.toArray().then(setCalibracoes).catch(() => setCalibracoes([]));
    listarCalculosGuardadosProduto(produto.apv_acm).then(setGuardados).catch(() => setGuardados([]));
    setShowExportMenu(false); setSelectedCalibId(''); setAcidoInfo(null); setDoseOverrideHa(null);
    if (transferredCalc) { aplicarCalculoGuardado(transferredCalc); return; }
    setDepositoL(null); setAreaHa(null); setVolumeCaldaHa(null); setPhAgua(null);
  }, [isOpen, produto.apv_acm, transferredCalc]);

  const calibOptions = useMemo<CatalogSelectOption[]>(() =>
    calibracoes.map((c) => ({ id: String(c.id ?? ''), label: `${c.nomePerfil || c.equipment_name || 'Calibração'} (${formatPtNumber(c.volumeCalibradoLHa ?? c.calculated_spray_volume_lha, 0)} L/ha)` })), [calibracoes]);

  const handleSelectCalib = async (id: string) => {
    setSelectedCalibId(id);
    const found = calibracoes.find((c) => String(c.id ?? '') === id);
    if (!found) return;
    setVolumeCaldaHa(found.volumeCalibradoLHa ?? found.calculated_spray_volume_lha ?? null);
    if (found.equipment_id) { const eq = await db.profiles_equipment.get(found.equipment_id).catch(() => undefined); if (eq?.tank_capacity_l) setDepositoL(eq.tank_capacity_l); }
    if (found.cultureParcelId) { const cult = await db.profiles_cultures.get(Number(found.cultureParcelId)).catch(() => undefined); if (cult?.area_ha) setAreaHa(cult.area_ha); }
  };

  const mistura = useMemo(() => simularMisturaParcela(segundoApv, phAgua ?? 6.5), [simularMisturaParcela, segundoApv, phAgua]);
  if (!isOpen) return null;

  const unitGa = prescricao?.unidade_ga ?? 'kg/ha';
  const unidadeBase = unitGa.replace(/\/ha$/i, '') || 'kg';
  const doseRef = doseOverrideHa ?? (prescricao ? (prescricao.dose_solo_ga_min + prescricao.dose_solo_ga_max) / 2 : 0);
  const hasInputs = Boolean(depositoL && depositoL > 0 && areaHa && areaHa > 0 && volumeCaldaHa && volumeCaldaHa > 0 && doseRef > 0);
  const caldaTotalL = hasInputs ? areaHa! * volumeCaldaHa! : 0;
  const depositos = hasInputs ? Math.max(0.1, caldaTotalL / depositoL!) : 0;
  const produtoTotal = hasInputs ? areaHa! * doseRef : 0;
  const produtoPorDeposito = hasInputs ? produtoTotal / depositos : 0;
  const concEfetivaLabel = hasInputs ? `${formatPtNumber((doseRef / volumeCaldaHa!) * 100, 2)} ${unidadeBase}/hL` : 'N/D';
  const spe3Base = prescricao?.zona_tampao_spe3_metros ?? 20;
  const spe3Ajustada = Math.max(5, Math.round(spe3Base * (1 - bicoSdrtPct / 100)));
  const registoLabel = formatNumeroRegisto(produto.apv_acm, produto.tipo_autorizacao);
  const rotuloConc = prescricao ? formatConcentracaoCalda(prescricao.concentracao_min, prescricao.concentracao_max, prescricao.unidade_concentracao) : 'N/D';
  const rotuloDose = prescricao ? formatMetricRange(prescricao.dose_solo_ga_min, prescricao.dose_solo_ga_max, unitGa, 2) : 'N/D';
  const rotuloVol = prescricao ? formatMetricRange(prescricao.volume_calda_min_l_ha, prescricao.volume_calda_max_l_ha, 'L/ha', 0) : 'N/D';

  const buildExportPayload = () => ({
    titulo: 'Prescrição Terrestre Personalizada', subtitulo: `${prescricao?.eppo_cultura ?? 'Cultura'} -> ${prescricao?.eppo_inimigo ?? 'Alvo'}`,
    modo: 'TERRESTRE' as const, produtoNome: produto.nome_comercial, apvAcm: registoLabel, culturaEppo: prescricao?.eppo_cultura ?? 'VITVI', estadoMembro: prescricao?.estado_membro ?? 'PT',
    linhas: [
      { label: 'Área / Volume Calda', value: `${areaHa ?? '--'} ha · ${volumeCaldaHa ?? '--'} L/ha` },
      { label: 'Depósito / N.º Depósitos', value: `${depositoL ?? '--'} L · ${formatPtNumber(depositos, 1)} depósitos` },
      { label: 'Produto Total / Por Depósito', value: `${formatPtNumber(produtoTotal, 2)} ${unidadeBase} · ${formatPtNumber(produtoPorDeposito, 2)} ${unidadeBase}/dep.` },
      { label: 'pH Água / Corretor / SPe3', value: `pH ${phAgua !== null ? formatPtNumber(phAgua, 1) : 'N/D'} · ${acidoInfo ?? 'Sem ácido'} · ${spe3Ajustada} m` },
      { label: 'Ordem W.A.L.E.S.', value: mistura?.ordem_wales.map((w) => `${w.ordem}. ${w.nome_comercial} (${w.formulacao})`).join(' -> ') ?? 'N/D' },
    ],
    alertas: (mistura?.alertas ?? []).map((a) => `${a.severidade}: ${a.mensagem}`),
  });

  return (
    <div role="dialog" aria-modal="true" aria-label="Personalizar para a Minha Parcela (Terrestre)" className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 text-slate-900 shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2"><SlidersHorizontal className="h-5 w-5 text-[#1D734B]" /><h2 className="text-base font-extrabold text-[#114037]">Personalizar para a Minha Parcela · {registoLabel}</h2></div>
          <button type="button" onClick={onClose} aria-label="Fechar personalização" className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-4 space-y-4">
          <PppParcelaResultadoTopCard rotuloDose={rotuloDose} rotuloConc={rotuloConc} rotuloVolume={rotuloVol} rotuloSpe3={spe3Base} unidadeBase={unidadeBase} hasInputsCompletos={hasInputs} produtoTotal={produtoTotal} produtoPorDeposito={produtoPorDeposito} volumeCaldaHa={volumeCaldaHa} concEfetivaLabel={concEfetivaLabel} spe3Ajustada={spe3Ajustada} acidoInfo={acidoInfo} mistura={mistura} />
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button type="button" onClick={() => setModo('perfis')} className={`min-h-[40px] rounded-lg px-2 text-[11px] font-bold cursor-pointer ${modo === 'perfis' ? 'bg-white text-[#114037] shadow-xs' : 'text-slate-600'}`}>Usar Perfis Guardados</button>
            <button type="button" onClick={() => setModo('manual')} className={`min-h-[40px] rounded-lg px-2 text-[11px] font-bold cursor-pointer ${modo === 'manual' ? 'bg-white text-[#114037] shadow-xs' : 'text-slate-600'}`}>Personalização Manual</button>
            <button type="button" onClick={() => setModo('guardados')} className={`min-h-[40px] rounded-lg px-2 text-[11px] font-bold cursor-pointer ${modo === 'guardados' ? 'bg-white text-[#114037] shadow-xs' : 'text-slate-600'}`}>Cálculos Guardados ({guardados.length})</button>
          </div>

          {modo === 'guardados' ? (
            <div className="space-y-2">
              {guardados.length === 0 ? <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">Sem cálculos guardados para este produto. Use <strong>Copiar e seguir para a parcela</strong> ou <strong>Exportar para a exploração</strong> numa calculadora.</p> : (
                guardados.map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
                    <div className="min-w-0 flex-1"><p className="font-bold text-[#114037] flex items-center gap-1"><Bookmark className="h-3.5 w-3.5 text-[#3CA64C]" /> {g.tituloTool}</p><p className="mt-0.5 text-slate-700">{g.resumoPrincipal}</p></div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button type="button" onClick={() => aplicarCalculoGuardado(g)} className="min-h-[36px] rounded-lg bg-[#114037] px-3 py-1 font-bold text-white cursor-pointer">Aplicar</button>
                      <button type="button" aria-label="Eliminar cálculo" onClick={() => void eliminarCalculoGuardado(g.id).then(() => setGuardados((p) => p.filter((x) => x.id !== g.id)))} className="min-h-[36px] rounded-lg border border-rose-200 bg-white p-2 text-rose-700 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {modo === 'perfis' && <SearchableRoundedDropdown label="Calibração Guardada" value={calibOptions.find((o) => o.id === selectedCalibId)?.label ?? ''} selectedId={selectedCalibId} options={calibOptions} emptyCatalogHint="Sem calibrações guardadas." onSelectOption={(o) => void handleSelectCalib(o.id)} />}
                <SearchableRoundedDropdown label="2.º Produto (W.A.L.E.S.)" value={todosProdutosOptions.find((o) => o.id === segundoApv)?.label ?? ''} selectedId={segundoApv} options={todosProdutosOptions} onSelectOption={(o) => setSegundoApv(o.id)} />
                {modo === 'manual' && <SearchableRoundedDropdown label="Bico Anti-Deriva (SDRT)" value={sdrtOptions.find((o) => o.id === String(bicoSdrtPct))?.label ?? ''} selectedId={String(bicoSdrtPct)} options={sdrtOptions} onSelectOption={(o) => setBicoSdrtPct(Number(o.id))} />}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <button type="button" onClick={() => setActiveKeypad('deposito')} className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left cursor-pointer"><span className="text-[11px] font-semibold text-slate-600">Depósito</span><span className="font-mono text-xs font-bold text-[#114037] flex items-center gap-1">{depositoL ? `${formatPtNumber(depositoL, 0)} L` : '--'} <Pencil className="h-3 w-3 text-slate-400" /></span></button>
                <button type="button" onClick={() => setActiveKeypad('area')} className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left cursor-pointer"><span className="text-[11px] font-semibold text-slate-600">Área</span><span className="font-mono text-xs font-bold text-[#114037] flex items-center gap-1">{areaHa ? `${formatPtNumber(areaHa, 2)} ha` : '--'} <Pencil className="h-3 w-3 text-slate-400" /></span></button>
                <button type="button" onClick={() => setActiveKeypad('volume')} className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left cursor-pointer"><span className="text-[11px] font-semibold text-slate-600">Volume</span><span className="font-mono text-xs font-bold text-[#114037] flex items-center gap-1">{volumeCaldaHa ? `${formatPtNumber(volumeCaldaHa, 0)} L/ha` : '--'} <Pencil className="h-3 w-3 text-slate-400" /></span></button>
                <button type="button" onClick={() => setActiveKeypad('ph')} className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left cursor-pointer"><span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1"><FlaskConical className="h-3 w-3 text-[#1D734B]" />pH Água</span><span className="font-mono text-xs font-bold text-[#114037] flex items-center gap-1">{phAgua !== null ? formatPtNumber(phAgua, 1) : '--'} <Pencil className="h-3 w-3 text-slate-400" /></span></button>
              </div>
            </>
          )}

          <PppPulviScoreCard phAgua={phAgua ?? 6.5} mistura={mistura} bicoSdrtPct={(bicoSdrtPct === 50 || bicoSdrtPct === 75 || bicoSdrtPct === 90 ? bicoSdrtPct : 0)} distanciaAguaMetros={spe3Ajustada} temBloqueioRegulamentar={false} prescricao={prescricao} onOpenGuia={onOpenGuiaTopic} />

          {bloqueiaExportacao ? (
            <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-bold text-red-900">Exportação bloqueada: produto ou finalidade interdita no SIFITO/DGAV.</p>
          ) : !showExportMenu ? (
            <button type="button" disabled={!hasInputs} onClick={() => setShowExportMenu(true)} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#114037] px-4 py-3 text-sm font-bold text-white hover:bg-[#1D734B] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"><Share2 className="h-4 w-4" /> Exportar</button>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => exportarPrescricaoWhatsApp(buildExportPayload())} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#3CA64C] px-4 py-2.5 text-xs font-bold text-white cursor-pointer"><MessageCircle className="h-4 w-4" /> WhatsApp</button>
              <button type="button" onClick={() => void exportarPrescricaoPdf(buildExportPayload())} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#114037] bg-white px-4 py-2.5 text-xs font-bold text-[#114037] cursor-pointer"><FileText className="h-4 w-4" /> Documento PDF</button>
            </div>
          )}
        </div>
        <DaterraKeypadModal
          isOpen={activeKeypad !== null} onClose={() => setActiveKeypad(null)}
          initialValue={activeKeypad === 'deposito' ? (depositoL ? formatPtNumber(depositoL, 0) : '') : activeKeypad === 'area' ? (areaHa ? formatPtNumber(areaHa, 2) : '') : activeKeypad === 'volume' ? (volumeCaldaHa ? formatPtNumber(volumeCaldaHa, 0) : '') : (phAgua !== null ? formatPtNumber(phAgua, 1) : '')}
          initialUnit={activeKeypad === 'deposito' ? 'L' : activeKeypad === 'area' ? 'ha' : activeKeypad === 'volume' ? 'L/ha' : 'pH'}
          commonValues={activeKeypad === 'deposito' ? [400, 600, 1000, 1500, 2000] : activeKeypad === 'area' ? [0.5, 1, 2.5, 5, 10] : activeKeypad === 'volume' ? [200, 300, 400, 500, 800, 1000] : [5.5, 6.0, 6.5, 7.0, 7.5]}
          label={activeKeypad === 'deposito' ? 'Capacidade do Depósito (L)' : activeKeypad === 'area' ? 'Área da Parcela (ha)' : activeKeypad === 'volume' ? 'Volume de Calda (L/ha)' : 'pH Medido da Água'}
          validationRules={activeKeypad === 'ph' ? { required: true, min: 0, max: 14, minInclusive: true, maxInclusive: true, allowDecimal: true, maxDecimals: 1 } : { required: true, min: 0.01, max: 20000, minInclusive: true, maxInclusive: true, allowDecimal: true, maxDecimals: 2 }}
          onConfirm={(v) => { if (activeKeypad === 'deposito') setDepositoL(v); else if (activeKeypad === 'area') setAreaHa(v); else if (activeKeypad === 'volume') setVolumeCaldaHa(v); else if (activeKeypad === 'ph') setPhAgua(v); }}
        />
      </div>
    </div>
  );
};
