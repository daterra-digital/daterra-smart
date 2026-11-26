// src/features/perfis/components/CultureParcelBoundaryCard.tsx
// Delimitação geográfica EPSG:3763 da Parcela no Perfil Cultura (Mapa, GPS, KML/GeoJSON + Sub-blocos MOD) (<= 175 LOC)

import React, { useRef, useState } from 'react';
import { Crosshair, Layers, Loader2, Map as MapIcon, Plus, Trash2, Undo2, Upload } from 'lucide-react';
import type { CultureSubBlock } from '../../../db/types.ts';
import { captureCurrentPosition } from '../../field-inspections/field-inspection-capture.service.ts';
import { FieldCoordinatePickerMap } from '../../field-inspections/FieldCoordinatePickerMap.tsx';
import { resolveFieldMapInitialCenter } from '../../field-inspections/field-inspection-region.helper.ts';
import {
  computeParcelAreaHaEpsg3763, computeRingCentroidLatLon, parseKmlOrGeoJsonBoundary,
  parseParcelBoundaryRing, serializeLonLatRingToGeoJson
} from '../services/parcel-boundary.helper.ts';

export interface CultureParcelBoundaryCardProps {
  parcelName: string;
  municipality?: string;
  adminRegion?: string;
  boundaryGeoJson: string;
  subBlocks: CultureSubBlock[];
  onChangeBoundary: (geoJson: string, computedAreaHa?: number, centroid?: { latitude: number; longitude: number } | null) => void;
  onChangeSubBlocks: (subBlocks: CultureSubBlock[]) => void;
}

export const CultureParcelBoundaryCard: React.FC<CultureParcelBoundaryCardProps> = ({
  parcelName, municipality, adminRegion, boundaryGeoJson, subBlocks, onChangeBoundary, onChangeSubBlocks
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [vertices, setVertices] = useState<Array<[number, number]>>(() => parseParcelBoundaryRing(boundaryGeoJson));
  const [showMap, setShowMap] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [newModLabel, setNewModLabel] = useState('');
  const [newModArea, setNewModArea] = useState('');

  const areaHa = vertices.length >= 3 ? computeParcelAreaHaEpsg3763(vertices) : 0;
  const centroid = computeRingCentroidLatLon(vertices);
  const initialCenter = resolveFieldMapInitialCenter({
    parcelLatitude: centroid?.latitude ?? null, parcelLongitude: centroid?.longitude ?? null,
    parcelMunicipality: municipality ?? null, parcelRegion: adminRegion ?? null
  });

  const commitRing = (next: Array<[number, number]>) => {
    setVertices(next);
    if (next.length >= 3) {
      const ha = computeParcelAreaHaEpsg3763(next);
      onChangeBoundary(serializeLonLatRingToGeoJson(next, parcelName || 'Parcela'), ha, computeRingCentroidLatLon(next));
    } else {
      onChangeBoundary('', undefined, null);
    }
  };

  const handleCaptureGpsVertex = async () => {
    setGpsBusy(true); setErrorMsg(null);
    const res = await captureCurrentPosition();
    setGpsBusy(false);
    if (!res.position) { setErrorMsg(res.errorMessage || 'GPS indisponível.'); return; }
    commitRing([...vertices, [res.position.longitude, res.position.latitude]]);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setErrorMsg(null);
    try {
      const parsed = parseKmlOrGeoJsonBoundary(await f.text(), f.name);
      if (!parsed) { setErrorMsg('Ficheiro sem polígono KML ou GeoJSON válido.'); return; }
      setVertices(parsed.coordinates);
      onChangeBoundary(parsed.geoJson, parsed.areaHa, computeRingCentroidLatLon(parsed.coordinates));
    } finally { e.target.value = ''; }
  };

  const handleAddSubBlock = () => {
    const idx = subBlocks.length + 1;
    const code = `MOD ${idx}`;
    const label = newModLabel.trim() || `Modalidade ${idx}`;
    const areaVal = Math.max(0, Number(newModArea.replace(',', '.')) || 0);
    onChangeSubBlocks([...subBlocks, { id: crypto.randomUUID(), code, label, areaHa: areaVal }]);
    setNewModLabel(''); setNewModArea('');
  };

  return (
    <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-[#114037] block">Delimitação Geográfica da Parcela (EPSG:3763)</span>
          <span className="text-[11px] text-slate-600">Desenhe no mapa, capture vértices GPS ou importe KML/GeoJSON — área preenchida automaticamente.</span>
        </div>
        {vertices.length >= 3 && (
          <span className="px-2.5 py-1 rounded-full bg-[#114037] text-white text-[11px] font-mono font-black">
            {areaHa.toFixed(2).replace('.', ',')} ha · {vertices.length} vértices
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setShowMap((v) => !v)} className={`min-h-[42px] px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${showMap ? 'bg-[#114037] text-white border-[#114037]' : 'bg-white text-[#114037] border-emerald-300 hover:bg-emerald-50'}`}>
          <MapIcon className="w-4 h-4" /><span>{showMap ? 'Fechar Mapa' : 'Desenhar no Mapa'}</span>
        </button>
        <button type="button" disabled={gpsBusy} onClick={handleCaptureGpsVertex} className="min-h-[42px] px-3 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-300 text-[#114037] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
          {gpsBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crosshair className="w-4 h-4 text-[#1D734B]" />}<span>Capturar Vértice GPS</span>
        </button>
        <input ref={fileRef} type="file" accept=".kml,.geojson,.json,application/vnd.google-earth.kml+xml,application/geo+json" className="hidden" onChange={handleImportFile} />
        <button type="button" onClick={() => fileRef.current?.click()} className="min-h-[42px] px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
          <Upload className="w-4 h-4 text-[#114037]" /><span>Importar KML / GeoJSON</span>
        </button>
        {vertices.length > 0 && (
          <>
            <button type="button" onClick={() => commitRing(vertices.slice(0, -1))} className="min-h-[42px] px-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"><Undo2 className="w-3.5 h-3.5" />Desfazer</button>
            <button type="button" onClick={() => commitRing([])} className="min-h-[42px] px-2.5 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"><Trash2 className="w-3.5 h-3.5" />Limpar</button>
          </>
        )}
      </div>

      {showMap && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-[#114037]">Clique no mapa para adicionar vértices do polígono ({vertices.length} marcados; mínimo 3).</p>
          <FieldCoordinatePickerMap
            initialCenter={initialCenter}
            selectedLat={vertices.length ? vertices[vertices.length - 1][1] : null}
            selectedLon={vertices.length ? vertices[vertices.length - 1][0] : null}
            onPick={(lat, lon) => commitRing([...vertices, [lon, lat]])}
          />
        </div>
      )}

      {errorMsg && <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{errorMsg}</p>}

      <div className="pt-2 border-t border-emerald-200/80 space-y-2">
        <span className="text-[11px] font-black text-[#114037] inline-flex items-center gap-1.5"><Layers className="w-3.5 h-3.5 text-[#1D734B]" />Sub-blocos / Modalidades (opcional — ex.: MOD 1, MOD 2)</span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input type="text" value={newModLabel} onChange={(e) => setNewModLabel(e.target.value)} placeholder="Descrição (ex.: MOD 1 Testemunha)" className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900" />
          <input type="number" step="0.01" min="0" value={newModArea} onChange={(e) => setNewModArea(e.target.value)} placeholder="Área (ha)" className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-900" />
          <button type="button" onClick={handleAddSubBlock} className="min-h-[38px] px-3 rounded-xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"><Plus className="w-3.5 h-3.5" />Adicionar MOD</button>
        </div>
        {subBlocks.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {subBlocks.map((sb) => (
              <span key={sb.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-[11px] font-bold text-[#114037]">
                <span>{sb.code}: {sb.label} ({sb.areaHa.toFixed(2).replace('.', ',')} ha)</span>
                <button type="button" onClick={() => onChangeSubBlocks(subBlocks.filter((x) => x.id !== sb.id))} aria-label={`Remover ${sb.code}`} className="text-rose-600 hover:text-rose-800 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
