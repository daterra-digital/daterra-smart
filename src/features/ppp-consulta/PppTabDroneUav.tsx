import React, { useEffect, useState } from 'react';
import { CloudSun, Plane, Scale, Wind } from 'lucide-react';
import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import { assessWeatherDriftReading } from '../weather/utils/weatherDriftEvaluator';
import { fetchWeatherData, getSavedWeatherLocation } from '../weather/weatherService';
import type { GuiaTopicId } from './ppp-guia-topics';
import { PppInfoCardWrapper } from './PppInfoCardWrapper';
import { formatPtNumber } from './usePppCatalogo';

interface PppTabDroneUavProps {
  readonly produto: DimensaoIdentidadeProduto;
  readonly estadoMembro: string;
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
}

interface UavLiveMeteoState {
  readonly locationName: string;
  readonly windKmh: number | null;
  readonly gustsKmh: number | null;
  readonly deltaT: number | null;
  readonly irdPct: number | null;
  readonly offlineFallback: boolean;
}

export const PppTabDroneUav: React.FC<PppTabDroneUavProps> = ({
  produto,
  estadoMembro,
  onOpenGuia,
}) => {
  const [meteo, setMeteo] = useState<UavLiveMeteoState>({
    locationName: 'Localização guardada',
    windKmh: null,
    gustsKmh: null,
    deltaT: null,
    irdPct: null,
    offlineFallback: false,
  });

  useEffect(() => {
    let active = true;
    const loc = getSavedWeatherLocation();
    fetchWeatherData({ latitude: loc.latitude, longitude: loc.longitude, locationName: loc.name })
      .then((data) => {
        if (!active) return;
        const evalDrift = assessWeatherDriftReading(data.current);
        const wind = data.current.windSpeedKmh;
        const gusts = data.current.windGustsKmh;
        const estIrd = Math.min(200, Math.round((wind / 15) * 85 + (gusts > 18 ? 35 : 0)));
        setMeteo({
          locationName: loc.name,
          windKmh: wind,
          gustsKmh: gusts,
          deltaT: evalDrift.deltaTC,
          irdPct: estIrd,
          offlineFallback: data.current.isCached === true,
        });
      })
      .catch(() => {
        if (!active) return;
        setMeteo((prev) => ({ ...prev, locationName: loc.name, offlineFallback: true }));
      });
    return () => { active = false; };
  }, []);

  const autorizadoUav = produto.autorizado_drone_uav === true;
  const ventoExcedeLimite = meteo.windKmh !== null && meteo.windKmh > 15.0;
  const veredictoApto = autorizadoUav && !ventoExcedeLimite && meteo.windKmh !== null;

  return (
    <div className="space-y-4">
      <PppInfoCardWrapper
        title={`Veredicto Operacional Drone UAV (${estadoMembro})`}
        summary="Homologação UAV e meteorologia ativa."
        topicId="DRONE_UAV"
        onOpenGuia={onOpenGuia}
        icon={<Plane className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}
        badge={
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${autorizadoUav ? 'bg-emerald-100 text-[#114037]' : 'bg-red-100 text-red-800'}`}>
            {autorizadoUav ? 'Homologado UAV' : 'Não Homologado para utilização UAV'}
          </span>
        }
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Wind className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> Vento / Rajadas
            </p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
              {meteo.windKmh !== null ? `${formatPtNumber(meteo.windKmh, 1)} / ${formatPtNumber(meteo.gustsKmh ?? meteo.windKmh, 1)} km/h` : 'Offline (N/D)'}
            </p>
            <p className="mt-1 text-xs text-slate-600">Leitura da estação ativa para controlo imediato de deriva.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <CloudSun className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> ΔT / IRD Estimado
            </p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
              {meteo.deltaT !== null ? `${formatPtNumber(meteo.deltaT, 1)} °C · ${meteo.irdPct}%` : 'Offline (N/D)'}
            </p>
            <p className="mt-1 text-xs text-slate-600">Mede evaporação da gota (ΔT) e risco relativo de deriva (0–200%).</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold text-slate-500">Limite Vento UAV</p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">15,0 km/h (4,17 m/s)</p>
            <p className="mt-1 text-xs text-slate-600">Teto de segurança operacional para voo agrícola com UAV.</p>
          </div>
          <div className={`rounded-xl border p-3 ${veredictoApto ? 'border-emerald-300 bg-emerald-50 text-[#114037]' : 'border-red-300 bg-red-50 text-red-900'}`}>
            <p className="text-[11px] font-semibold">Estado Operacional</p>
            <p className="mt-1 text-sm font-extrabold">
              {!autorizadoUav ? 'Não Homologado para utilização UAV' : ventoExcedeLimite ? 'Suspender (Vento > 15 km/h)' : meteo.windKmh === null ? 'Validar Vento em Campo' : 'Apto para Voo'}
            </p>
            <p className="mt-1 text-xs opacity-90">Cruza homologação do rótulo com o vento atual da parcela.</p>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Estação: {meteo.locationName} {meteo.offlineFallback ? '(Modo Offline / Cache)' : '(Meteorologia Ativa)'} · Volume mín. referência: 15,0 L/ha.
        </p>
      </PppInfoCardWrapper>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-700">
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#114037]">
            <Scale className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />
            Enquadramento Regulamentar Vigente (UE &amp; Portugal)
          </h4>
          <p className="mt-2">
            A <strong>Diretiva 2009/128/CE</strong> estabelece a interdição geral da pulverização aérea na UE, transposta em Portugal pelo <strong>DL n.º 91/2016</strong>. A aplicação por Drone UAV exige derrogação expressa da autoridade nacional (DGAV) e menção explícita de autorização no rótulo do produto.
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs leading-relaxed text-slate-800">
          <h4 className="text-sm font-bold text-[#114037]">
            Revisão Legislativa em Curso · Pacote Omnibus X
          </h4>
          <p className="mt-2">
            A proposta <strong>COM(2025) 1021</strong> e a <strong>Posição do Conselho da UE de 27/05/2026</strong> enquadram regras harmonizadas para pulverização de precisão por aeronaves não tripuladas (UAV) de baixo risco e menor deriva, sujeitas à adoção final nos Estados-Membros.
          </p>
        </div>
      </div>
    </div>
  );
};
