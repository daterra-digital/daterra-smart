// src/features/application-efficiency/optical/OpticalCollectorAnalyzerModal.tsx
// Modal de Análise Ótica DATERRA Smart — 100% Offline no Browser com Grelha, Priors e Contornos (<= 175 LOC)

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, ScanLine, Sparkles, X } from 'lucide-react';
import { SearchableRoundedDropdown } from '../../perfis/components/SearchableRoundedDropdown.tsx';
import type { CatalogSelectOption } from '../../perfis/data/cultureCatalogData.ts';
import type { TestedLiquidType } from '../application-efficiency.types.ts';
import type { NozzleHydraulicPrior } from '../nozzle-hydraulic-priors.helper.ts';
import {
  COLLECTOR_CARD_PRESETS,
  type CollectorCardPresetId,
  type CollectorQuadCorners
} from './optical-collector-calibration.helper.ts';
import { analyzeCollectorBlob } from './optical-image-decode.helper.ts';
import type { OpticalAnalysisResult } from './optical-droplet-segmentation.engine.ts';

const PRESET_OPTS: CatalogSelectOption[] = [
  { id: '76x26', label: COLLECTOR_CARD_PRESETS['76x26'].label },
  { id: '52x76', label: COLLECTOR_CARD_PRESETS['52x76'].label },
  { id: 'custom', label: 'Personalizado (mm)' }
];

const CROP_INSET_OPTS = [0, 0.05, 0.1, 0.15] as const;

export interface OpticalCollectorAnalyzerModalProps {
  isOpen: boolean;
  collectorLabel: string;
  testedLiquid: TestedLiquidType;
  initialPhotoBlob?: Blob | null;
  nozzlePrior?: NozzleHydraulicPrior | null;
  humidadeRelativaPct?: number | null;
  onClose: () => void;
  onApplyResult: (result: OpticalAnalysisResult, photoBlob: Blob | null) => void;
}

export const OpticalCollectorAnalyzerModal: React.FC<OpticalCollectorAnalyzerModalProps> = ({
  isOpen, collectorLabel, testedLiquid, initialPhotoBlob = null,
  nozzlePrior = null, humidadeRelativaPct = null, onClose, onApplyResult
}) => {
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(initialPhotoBlob);
  const [cardPreset, setCardPreset] = useState<CollectorCardPresetId>('76x26');
  const [customW, setCustomW] = useState('76');
  const [customH, setCustomH] = useState('26');
  const [inset, setInset] = useState<number>(0);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<OpticalAnalysisResult | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPhotoBlob(initialPhotoBlob);
      setResult(null);
      setErrorMsg(null);
    }
  }, [isOpen, initialPhotoBlob]);

  if (!isOpen) return null;

  const handleAnalyze = async () => {
    if (!photoBlob) { setErrorMsg('Carregue ou fotografe o Coletor Hidrossensível (WSP) primeiro.'); return; }
    setIsRunning(true);
    setErrorMsg(null);
    try {
      const corners: CollectorQuadCorners = {
        topLeft: { x: inset, y: inset }, topRight: { x: 1 - inset, y: inset },
        bottomRight: { x: 1 - inset, y: 1 - inset }, bottomLeft: { x: inset, y: 1 - inset }
      };
      const analyzed = await analyzeCollectorBlob(photoBlob, {
        cardPreset,
        customCardMm: cardPreset === 'custom' ? { widthMm: Number(customW) || 76, heightMm: Number(customH) || 26 } : undefined,
        corners, testedLiquid, nozzlePrior, humidadeRelativaPct
      });
      setResult(analyzed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro na Análise Ótica DATERRA Smart.');
    } finally { setIsRunning(false); }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in" role="dialog" aria-modal="true">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="p-5 bg-[#114037] text-white flex items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200 block">Análise Ótica DATERRA Smart · 100% Offline</span>
            <h3 className="text-base font-black leading-tight mt-0.5 flex items-center gap-2"><ScanLine className="w-4 h-4 text-[#3CA64C]" />{collectorLabel}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <SearchableRoundedDropdown label="Dimensões do Coletor (margem 1,0 mm)" value={PRESET_OPTS.find((o) => o.id === cardPreset)?.label ?? ''} selectedId={cardPreset} options={PRESET_OPTS} usePortal onSelectOption={(o) => setCardPreset(o.id as CollectorCardPresetId)} />
            <label className="min-h-[48px] px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-[#114037] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer touch-target">
              <Camera className="w-4 h-4 text-[#1D734B]" /><span>{photoBlob ? 'Alterar Foto do Coletor' : 'Fotografar / Carregar Foto'}</span>
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { setPhotoBlob(e.target.files?.[0] ?? null); setResult(null); }} />
            </label>
          </div>

          {cardPreset === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-[#114037] block">Largura (mm)<input type="number" min="10" max="200" value={customW} onChange={(e) => setCustomW(e.target.value)} className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white font-mono text-xs" /></label>
              <label className="text-xs font-bold text-[#114037] block">Altura (mm)<input type="number" min="10" max="200" value={customH} onChange={(e) => setCustomH(e.target.value)} className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white font-mono text-xs" /></label>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-700">Recorte de Cantos (enquadramento do cartão):</span>
            <div className="flex gap-1.5">
              {CROP_INSET_OPTS.map((v) => (
                <button key={v} type="button" onClick={() => setInset(v)} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border cursor-pointer ${inset === v ? 'bg-[#114037] text-white border-[#114037]' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                  {Math.round(v * 100)}%
                </button>
              ))}
            </div>
          </div>

          <button type="button" disabled={!photoBlob || isRunning} onClick={handleAnalyze} className="w-full min-h-[48px] rounded-2xl bg-[#114037] hover:bg-[#1D734B] text-white font-black text-xs inline-flex items-center justify-center gap-2 cursor-pointer touch-target disabled:opacity-45">
            <Sparkles className="w-4 h-4 text-[#3CA64C]" /><span>{isRunning ? 'A segmentar gotas (CIELAB + Watershed)…' : 'Executar Análise Ótica DATERRA Smart'}</span>
          </button>

          {errorMsg && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">{errorMsg}</div>}

          {result && (
            <div className="space-y-3">
              {result.lowResolutionWarning && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-950 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>Resolução detetada: {result.pxPerMm.toFixed(1).replace('.', ',')} px/mm (&lt; 14 px/mm). Aproxime a câmara do coletor.</span>
                </div>
              )}
              {result.overlayDataUrl && (
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100">
                  <img src={result.overlayDataUrl} alt="Sobreposição de Análise Ótica DATERRA Smart" className="w-full max-h-48 object-contain mx-auto" />
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200"><span className="text-[10px] font-bold text-slate-500 block">Cobertura (%)</span><strong className="font-mono text-[#114037]">{result.coberturaPct.toFixed(2).replace('.', ',')}%</strong></div>
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200"><span className="text-[10px] font-bold text-slate-500 block">Densidade (imp/cm²)</span><strong className="font-mono text-[#114037]">{result.densidadeGotasCm2.toFixed(1).replace('.', ',')} imp/cm²</strong></div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200"><span className="text-[10px] font-bold text-slate-500 block">Dv50 / DMV (µm)</span><strong className="font-mono text-[#114037]">{result.dmvUm ? `${Math.round(result.dmvUm)} µm (${result.dropletClassPt ?? '—'})` : '—'}</strong></div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200"><span className="text-[10px] font-bold text-slate-500 block">Amplitude Relativa</span><strong className="font-mono text-[#114037]">{result.amplitudeRelativa != null ? result.amplitudeRelativa.toFixed(2).replace('.', ',') : '—'}</strong></div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200"><span className="text-[10px] font-bold text-slate-500 block">Fração Deriva (V&lt;100µm)</span><strong className="font-mono text-[#114037]">{result.riscoDerivaPct != null ? `${result.riscoDerivaPct.toFixed(1).replace('.', ',')}%` : '—'}</strong></div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200"><span className="text-[10px] font-bold text-slate-500 block">Artefactos Filtrados</span><strong className="font-mono text-[#114037]">{result.filteredArtifactsCount}</strong></div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer">Cancelar</button>
          <button type="button" disabled={!result} onClick={() => { if (result) { onApplyResult(result, photoBlob); onClose(); } }} className="min-h-[44px] px-4 rounded-xl bg-[#3CA64C] hover:bg-[#329040] text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45">
            <CheckCircle2 className="w-4 h-4" /><span>Aplicar ao Coletor</span>
          </button>
        </div>
      </div>
    </div>
  );
};
