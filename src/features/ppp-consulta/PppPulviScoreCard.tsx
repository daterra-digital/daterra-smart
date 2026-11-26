import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Info, ShieldCheck } from 'lucide-react';
import type { ResultadoCompatibilidadeCalda } from '../../lib/database/ppp-compatibility.engine.ts';
import { calcularPulviScore, type PulviScoreClassificacao } from '../../lib/database/pulviscore.engine.ts';
import { assessWeatherDriftReading } from '../weather/utils/weatherDriftEvaluator';
import { fetchWeatherData, getSavedWeatherLocation } from '../weather/weatherService';
import type { GuiaTopicId } from './ppp-guia-topics';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import { PulviScoreIcon } from './PulviScoreIcon';

interface PppPulviScoreCardProps {
  readonly phAgua: number;
  readonly mistura: ResultadoCompatibilidadeCalda | null;
  readonly bicoSdrtPct: 0 | 50 | 75 | 90;
  readonly distanciaAguaMetros: number;
  readonly temBloqueioRegulamentar: boolean;
  readonly prescricao: PrescricaoFitofarmaceuticaSeed | null;
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
}

const BADGE_STYLE: Record<PulviScoreClassificacao, string> = {
  EXCELENTE: 'bg-emerald-100 text-[#114037] border-emerald-300',
  BOA: 'bg-green-50 text-[#1D734B] border-green-300',
  MODERADA: 'bg-amber-100 text-amber-900 border-amber-300',
  DEFICIENTE: 'bg-red-100 text-red-900 border-red-300',
};

const SHORT_PILAR_LABEL: Record<string, string> = {
  CONFORMIDADE: 'Conformidade & Mistura',
  QUIMICA: 'Química da Calda & pH',
  DERIVA: 'Deriva & Meteorologia',
  AMBIENTE: 'Ambiente & Zonas Sensíveis',
  AFERICAO: 'Rigor de Medição',
};

export const PppPulviScoreCard: React.FC<PppPulviScoreCardProps> = ({
  phAgua,
  mistura,
  bicoSdrtPct,
  distanciaAguaMetros,
  temBloqueioRegulamentar,
  prescricao,
  onOpenGuia,
}) => {
  const [origemCampo, setOrigemCampo] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [ventoKmh, setVentoKmh] = useState(8.0);
  const [deltaTC, setDeltaTC] = useState<number | undefined>(5.0);

  useEffect(() => {
    let active = true;
    const loc = getSavedWeatherLocation();
    fetchWeatherData({ latitude: loc.latitude, longitude: loc.longitude, locationName: loc.name })
      .then((data) => {
        if (!active) return;
        setVentoKmh(data.current.windSpeedKmh);
        setDeltaTC(assessWeatherDriftReading(data.current).deltaTC ?? undefined);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const phMin = mistura?.ph_alvo_recomendado.min ?? 6.0;
  const phMax = mistura?.ph_alvo_recomendado.max ?? 7.5;

  const score = useMemo(
    () =>
      calcularPulviScore({
        origemDadosCampo: origemCampo,
        phAgua,
        phAlvoMin: phMin,
        phAlvoMax: phMax,
        temExcecaoCuprica: phMin >= 6.0,
        misturaCompativel: mistura?.compativel ?? true,
        temBloqueioRegulamentar,
        bicoSdrtPct,
        ventoKmh,
        distanciaAguaMetros,
        zonaTampaoSpe3Metros: prescricao?.zona_tampao_spe3_metros ?? 20,
        deltaTC,
      }),
    [origemCampo, phAgua, phMin, phMax, mistura, temBloqueioRegulamentar, bicoSdrtPct, ventoKmh, distanciaAguaMetros, prescricao, deltaTC],
  );

  return (
    <section aria-label="PulviScore Operacional" className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white">
            <PulviScoreIcon className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-black text-[#114037]">PulviScore</span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${BADGE_STYLE[score.classificacao]}`}>
                {score.classificacao}
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 border border-slate-200">
                {score.fiabilidade_dados_pct}% {origemCampo ? 'Medido no Campo' : 'Estimativa'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Aferição relativa; validar medições reais no campo.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <p className="font-mono text-2xl font-black tabular-nums text-[#114037]">
            {score.score_global}<span className="text-xs font-bold text-slate-400">/100</span>
          </p>
          <button
            type="button"
            onClick={() => onOpenGuia('PULVISCORE')}
            aria-label="Abrir explicação do PulviScore no Guia Técnico"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#114037] hover:bg-emerald-50"
          >
            <Info className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setIsExpanded((v) => !v)}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#114037] hover:bg-emerald-50/50"
      >
        <span>Ver composição do PulviScore</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} strokeWidth={1.75} />
      </button>

      {isExpanded && (
        <div className="space-y-2.5 pt-1">
          <div className="space-y-1.5">
            {score.pilares.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs border border-slate-200">
                <span className="font-semibold text-slate-700">{SHORT_PILAR_LABEL[p.id] ?? p.nome}</span>
                <span className="font-mono font-bold text-[#114037] shrink-0">{p.pontos}/{p.maximo}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
            <span className="text-xs font-semibold text-slate-700">Origem dos Dados</span>
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold">
              <button type="button" onClick={() => setOrigemCampo(false)} className={`rounded-md px-2.5 py-1 ${!origemCampo ? 'bg-white text-[#114037] shadow-xs' : 'text-slate-600'}`}>
                Estimativa
              </button>
              <button type="button" onClick={() => setOrigemCampo(true)} className={`rounded-md px-2.5 py-1 ${origemCampo ? 'bg-white text-[#114037] shadow-xs' : 'text-slate-600'}`}>
                Medido no Campo
              </button>
            </div>
          </div>

          {score.recomendacoes[0] && (
            <p className="flex items-start gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-xs text-[#114037]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D734B]" strokeWidth={1.75} />
              <span><strong>Sugestão principal:</strong> {score.recomendacoes[0]}</span>
            </p>
          )}
        </div>
      )}
    </section>
  );
};
