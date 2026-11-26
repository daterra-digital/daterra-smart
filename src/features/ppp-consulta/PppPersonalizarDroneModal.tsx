import React, { useEffect, useMemo, useState } from 'react';
import { FileText, MessageCircle, Pencil, Plane, Share2, X } from 'lucide-react';
import { DaterraKeypadModal } from '../../components/keypad/DaterraKeypadModal';
import { db, type ProfileEquipment } from '../../db/db';
import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData';
import type { GuiaTopicId } from './ppp-guia-topics';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import { formatConcentracaoCalda, formatNumeroRegisto } from './ppp-terminologia-legivel.helper';
import { PppPulviScoreCard } from './PppPulviScoreCard';
import { exportarPrescricaoPdf, exportarPrescricaoWhatsApp } from './pppExportHelpers';
import { formatPtNumber } from './usePppCatalogo';

interface PppPersonalizarDroneModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly produto: DimensaoIdentidadeProduto;
  readonly prescricao: PrescricaoFitofarmaceuticaSeed | null;
  readonly estadoMembro: string;
  readonly onOpenGuiaTopic: (topicId: GuiaTopicId) => void;
  readonly bloqueiaExportacao?: boolean;
}

export const PppPersonalizarDroneModal: React.FC<PppPersonalizarDroneModalProps> = ({
  isOpen, onClose, produto, prescricao, estadoMembro, onOpenGuiaTopic, bloqueiaExportacao = false,
}) => {
  const [drones, setDrones] = useState<ProfileEquipment[]>([]);
  const [selectedDroneId, setSelectedDroneId] = useState('');
  const [depositoUavL, setDepositoUavL] = useState(40);
  const [areaHa, setAreaHa] = useState(5.0);
  const [volumeUavHa, setVolumeUavHa] = useState(20);
  const [swathM, setSwathM] = useState(6.0);
  const [activeKeypad, setActiveKeypad] = useState<'deposito' | 'area' | 'volume' | 'swath' | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    db.profiles_equipment
      .toArray()
      .then((list) => setDrones(list.filter((e) => Boolean(e.uav_details) || e.distribution_type === 'UAV_DRONE')))
      .catch(() => setDrones([]));
  }, [isOpen]);

  const droneOptions = useMemo<CatalogSelectOption[]>(
    () => drones.map((d) => ({ id: String(d.id ?? ''), label: `${d.name} (${formatPtNumber(d.tank_capacity_l, 0)} L)` })),
    [drones],
  );

  const handleSelectDrone = (id: string) => {
    setSelectedDroneId(id);
    const found = drones.find((d) => String(d.id ?? '') === id);
    if (!found) return;
    setDepositoUavL(found.tank_capacity_l || 40);
    if (found.uav_details?.swathWidthM) setSwathM(found.uav_details.swathWidthM);
  };

  if (!isOpen) return null;

  const doseMediaHa = prescricao ? (prescricao.dose_solo_ga_min + prescricao.dose_solo_ga_max) / 2 : 1.0;
  const produtoTotalKg = areaHa * doseMediaHa;
  const numVoos = Math.max(1, Math.ceil((areaHa * volumeUavHa) / depositoUavL));
  const produtoPorDeposito = produtoTotalKg / numVoos;
  const concentracaoUavPct = ((doseMediaHa * 1000) / (volumeUavHa * 1000)) * 100;
  const concRotulo = prescricao ? formatConcentracaoCalda(prescricao.concentracao_min, prescricao.concentracao_max, prescricao.unidade_concentracao) : 'N/D';
  const registoLabel = formatNumeroRegisto(produto.apv_acm, produto.tipo_autorizacao);
  const bufferUavM = Math.max(10, (prescricao?.zona_tampao_spe3_metros ?? 15) + 5);
  const isContacto = produto.mobilidade_planta === 'CONTACTO';
  const gotaRecomendada = isContacto ? 'Média / Grossa (250–320 µm VMD)' : 'Grossa Anti-Deriva (320–400 µm VMD)';
  const velMs = 4.5;
  const velKmh = velMs * 3.6;
  const alturaVooM = 2.5;
  const percursoVoo = `Faixas paralelas de ${formatPtNumber(swathM, 1)} m perpendiculares ao vento dominante, com bordadura de ${bufferUavM} m.`;

  const buildExportPayload = () => ({
    titulo: 'Plano Operacional Drone UAV',
    subtitulo: `${prescricao?.eppo_cultura ?? 'Cultura'} -> ${prescricao?.eppo_inimigo ?? 'Alvo'}`,
    modo: 'DRONE_UAV' as const,
    produtoNome: produto.nome_comercial,
    apvAcm: registoLabel,
    culturaEppo: prescricao?.eppo_cultura ?? 'VITVI',
    estadoMembro,
    linhas: [
      { label: 'Depósito UAV / N.º Voos', value: `${formatPtNumber(depositoUavL, 0)} L · ${numVoos} voo(s) (${formatPtNumber(volumeUavHa, 0)} L/ha)` },
      { label: 'Produto / Depósito UAV', value: `${formatPtNumber(produtoPorDeposito, 2)} kg/dep. (UAV ${formatPtNumber(concentracaoUavPct, 2)}% · Rótulo ${concRotulo})` },
      { label: 'Buffer Zone Dinâmica', value: `${bufferUavM} m (proteção de deriva aérea e SPe3)` },
      { label: 'Tamanho de Gota', value: gotaRecomendada },
      { label: 'Velocidade & Altura Voo', value: `${formatPtNumber(velMs, 1)} m/s (${formatPtNumber(velKmh, 1)} km/h) · ${formatPtNumber(alturaVooM, 1)} m acima da copa` },
      { label: 'Percurso Recomendado', value: percursoVoo },
    ],
    alertas: produto.autorizado_drone_uav ? ['Respeitar limite máximo de vento 15,0 km/h (4,17 m/s).'] : ['Produto sem menção de autorização Drone UAV no rótulo.'],
  });

  return (
    <div role="dialog" aria-modal="true" aria-label="Personalizar para Drone UAV" className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 text-slate-900 shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Plane className="h-5 w-5 text-[#1D734B]" strokeWidth={1.75} />
            <h2 className="text-base font-extrabold text-[#114037]">Personalizar para a Minha Parcela · Drone UAV</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar plano UAV" className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <SearchableRoundedDropdown label="Perfil Drone UAV Guardado (Opcional)" value={droneOptions.find((o) => o.id === selectedDroneId)?.label ?? ''} selectedId={selectedDroneId} options={droneOptions} emptyCatalogHint="Sem drones guardados — edite os parâmetros abaixo." onSelectOption={(o) => handleSelectDrone(o.id)} />

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <button type="button" onClick={() => setActiveKeypad('deposito')} className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-[#1D734B]">
              <span className="text-[11px] font-semibold text-slate-600">Depósito</span>
              <span className="flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#114037]">{formatPtNumber(depositoUavL, 0)} L <Pencil className="h-3 w-3 text-slate-400" strokeWidth={1.75} /></span>
            </button>
            <button type="button" onClick={() => setActiveKeypad('area')} className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-[#1D734B]">
              <span className="text-[11px] font-semibold text-slate-600">Área</span>
              <span className="flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#114037]">{formatPtNumber(areaHa, 2)} ha <Pencil className="h-3 w-3 text-slate-400" strokeWidth={1.75} /></span>
            </button>
            <button type="button" onClick={() => setActiveKeypad('volume')} className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-[#1D734B]">
              <span className="text-[11px] font-semibold text-slate-600">Vol. UAV</span>
              <span className="flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#114037]">{formatPtNumber(volumeUavHa, 0)} L/ha <Pencil className="h-3 w-3 text-slate-400" strokeWidth={1.75} /></span>
            </button>
            <button type="button" onClick={() => setActiveKeypad('swath')} className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-[#1D734B]">
              <span className="text-[11px] font-semibold text-slate-600">Faixa</span>
              <span className="flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-[#114037]">{formatPtNumber(swathM, 1)} m <Pencil className="h-3 w-3 text-slate-400" strokeWidth={1.75} /></span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#114037] p-4 text-white sm:grid-cols-3">
            <div><p className="text-[10px] uppercase text-emerald-200">Por Depósito ({numVoos} voos)</p><p className="mt-1 font-mono text-sm font-bold tabular-nums whitespace-nowrap">{formatPtNumber(produtoPorDeposito, 2)} kg · Rótulo {concRotulo}</p></div>
            <div><p className="text-[10px] uppercase text-emerald-200">Buffer Zone Dinâmica</p><p className="mt-1 font-mono text-sm font-bold tabular-nums">{bufferUavM} m</p></div>
            <div><p className="text-[10px] uppercase text-emerald-200">Velocidade &amp; Altura</p><p className="mt-1 font-mono text-sm font-bold tabular-nums">{formatPtNumber(velMs, 1)} m/s ({formatPtNumber(velKmh, 1)} km/h) · {formatPtNumber(alturaVooM, 1)} m</p></div>
          </div>

          <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <p><strong>Tamanho de Gota Recomendado:</strong> {gotaRecomendada}</p>
            <p><strong>Percurso de Voo:</strong> {percursoVoo}</p>
          </div>

          <PppPulviScoreCard
            phAgua={6.5}
            mistura={null}
            bicoSdrtPct={75}
            distanciaAguaMetros={bufferUavM}
            temBloqueioRegulamentar={!produto.autorizado_drone_uav}
            prescricao={prescricao}
            onOpenGuia={onOpenGuiaTopic}
          />

          {bloqueiaExportacao ? (
            <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-bold text-red-900">
              Exportação WhatsApp/PDF bloqueada: produto ou finalidade interdita no SIFITO/DGAV.
            </p>
          ) : !showExportMenu ? (
            <button type="button" onClick={() => setShowExportMenu(true)} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#114037] px-4 py-3 text-sm font-bold text-white hover:bg-[#1D734B]">
              <Share2 className="h-4 w-4" strokeWidth={1.75} /> Exportar
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => exportarPrescricaoWhatsApp(buildExportPayload())} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#3CA64C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1D734B]">
                <MessageCircle className="h-4 w-4" strokeWidth={1.75} /> WhatsApp
              </button>
              <button type="button" onClick={() => void exportarPrescricaoPdf(buildExportPayload())} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#114037] bg-white px-4 py-2.5 text-xs font-bold text-[#114037] hover:bg-emerald-50">
                <FileText className="h-4 w-4" strokeWidth={1.75} /> Documento PDF
              </button>
            </div>
          )}
        </div>

        <DaterraKeypadModal
          isOpen={activeKeypad !== null}
          onClose={() => setActiveKeypad(null)}
          initialValue={activeKeypad === 'deposito' ? formatPtNumber(depositoUavL, 0) : activeKeypad === 'area' ? formatPtNumber(areaHa, 2) : activeKeypad === 'volume' ? formatPtNumber(volumeUavHa, 0) : formatPtNumber(swathM, 1)}
          initialUnit={activeKeypad === 'deposito' ? 'L' : activeKeypad === 'area' ? 'ha' : activeKeypad === 'volume' ? 'L/ha' : 'm'}
          commonValues={activeKeypad === 'deposito' ? [20, 30, 40, 50] : activeKeypad === 'area' ? [1, 2.5, 5, 10] : activeKeypad === 'volume' ? [15, 20, 30, 40] : [4, 5, 6, 8]}
          label="Parâmetro Drone UAV"
          validationRules={{ required: true, min: 0.5, max: 5000, minInclusive: true, maxInclusive: true, allowDecimal: true, maxDecimals: 2 }}
          onConfirm={(v) => { if (activeKeypad === 'deposito') setDepositoUavL(v); else if (activeKeypad === 'area') setAreaHa(v); else if (activeKeypad === 'volume') setVolumeUavHa(v); else if (activeKeypad === 'swath') setSwathM(v); }}
        />
      </div>
    </div>
  );
};
