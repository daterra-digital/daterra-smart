// src/features/field-inspections/FieldMapFeaturesList.tsx
// Lista de Vistorias, Pins e Áreas com associação retroativa a Parcela e ligação direta a Diagnóstico (<= 175 LOC)

import React from 'react';
import { ClipboardList, Link2, MapPin, Pentagon, Trash2 } from 'lucide-react';
import { FIELD_INSPECTION_CATEGORY_META, type FieldInspectionRecord, type FieldMapFeatureRecord } from './field-inspection.types.ts';
import { formatKmlDateTimePt, formatPtDecimalKml } from './field-inspection-kml.service.ts';
import { formatAreaPt } from './field-inspection-geo.helper.ts';

export interface FieldInspectionsRecordsListProps {
  readonly records: readonly FieldInspectionRecord[];
  readonly thumbUrls: Readonly<Record<number, string>>;
  readonly canAssociateToActiveParcel?: boolean;
  readonly activeParcelName?: string;
  readonly onAssociateToParcel?: (id?: number) => Promise<void>;
  readonly onConvertToDiagnosis?: (record: FieldInspectionRecord) => void;
  readonly onDeleteRecord: (id?: number) => Promise<void>;
}

export const FieldInspectionsRecordsList: React.FC<FieldInspectionsRecordsListProps> = ({
  records, thumbUrls, canAssociateToActiveParcel, activeParcelName, onAssociateToParcel, onConvertToDiagnosis, onDeleteRecord
}) => {
  if (records.length === 0) {
    return (
      <div className="py-8 text-center space-y-2">
        <MapPin className="w-8 h-8 text-[#3CA64C] mx-auto" />
        <p className="text-sm font-extrabold text-[#114037]">Ainda sem vistorias fotográficas registadas</p>
        <p className="text-xs text-slate-500">Toque em <strong>Nova Vistoria</strong> ou use o <strong>Mapa</strong> para guardar pins e delimitar focos.</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {records.map((rec) => {
        const meta = FIELD_INSPECTION_CATEGORY_META[rec.category];
        const thumb = rec.id != null ? thumbUrls[rec.id] : undefined;
        const isUnlinked = !rec.cropId && !rec.cropProfileId;
        return (
          <article key={rec.id} className="bg-slate-50/70 rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
            {thumb && <img src={thumb} alt={rec.title} className="w-full h-44 object-cover bg-slate-100" />}
            <div className="p-4 space-y-2 flex-1 flex flex-col justify-between bg-white">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${meta.badgeClass}`}>{meta.label}</span>
                    {rec.campaignYear && <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">{rec.campaignYear}</span>}
                    {rec.bbchStage && <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#114037] font-mono text-[10px] font-bold">{rec.bbchStage}</span>}
                  </div>
                  <span className="text-[11px] font-mono-numbers text-slate-500">{formatKmlDateTimePt(rec.capturedAt)}</span>
                </div>
                <h3 className="text-sm font-black text-[#114037]">{rec.title}</h3>
                <p className="text-xs text-slate-600">{rec.cropName}{rec.targetEnemyName ? ` · ${rec.targetEnemyName}` : ''}{rec.severityLevel ? ` · Sev. ${rec.severityLevel}` : ''}</p>
                {rec.notes && <p className="text-xs text-slate-700 bg-slate-50 rounded-xl p-2.5 border border-slate-100">{rec.notes}</p>}
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono-numbers text-slate-500">
                <span>{formatPtDecimalKml(rec.latitude, 5)} N, {formatPtDecimalKml(rec.longitude, 5)} E</span>
                <div className="flex items-center gap-1">
                  {isUnlinked && canAssociateToActiveParcel && onAssociateToParcel && (
                    <button type="button" onClick={() => { void onAssociateToParcel(rec.id); }} className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#114037] font-sans text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer" title={`Associar a ${activeParcelName ?? 'parcela'}`}>
                      <Link2 className="w-3 h-3" />Associar a Parcela
                    </button>
                  )}
                  {onConvertToDiagnosis && (
                    <button type="button" onClick={() => onConvertToDiagnosis(rec)} className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 border border-slate-200 text-[#114037] font-sans text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
                      <ClipboardList className="w-3 h-3" />Diagnóstico
                    </button>
                  )}
                  <button type="button" onClick={() => { void onDeleteRecord(rec.id); }} aria-label="Eliminar vistoria" className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};

export interface FieldMapFeaturesListProps {
  readonly features: readonly FieldMapFeatureRecord[];
  readonly canAssociateToActiveParcel?: boolean;
  readonly onAssociateFeature?: (id?: number) => Promise<void>;
  readonly onDeleteFeature: (id?: number) => Promise<void>;
}

export const FieldMapFeaturesList: React.FC<FieldMapFeaturesListProps> = ({
  features, canAssociateToActiveParcel, onAssociateFeature, onDeleteFeature
}) => {
  if (features.length === 0) return null;

  return (
    <div className="pt-4 border-t border-slate-100 space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#114037]">Pins &amp; Áreas Guardadas ({features.length})</h3>
        <span className="text-[11px] text-slate-500">Disponíveis em KML e Relatórios &amp; Conformidade</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {features.map((feat) => {
          const isArea = feat.type === 'area';
          const isUnlinked = !feat.cropId && !feat.cropProfileId;
          return (
            <div key={feat.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${isArea ? 'bg-emerald-100 text-[#114037]' : 'bg-amber-100 text-amber-800'}`}>
                  {isArea ? <Pentagon className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-black text-[#114037] truncate">{feat.name}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${isArea ? 'bg-emerald-50 text-[#114037] border-emerald-200' : 'bg-amber-50 text-amber-900 border-amber-200'}`}>{isArea ? 'Área' : 'Pin'}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 truncate">{feat.cropName}</p>
                  <p className="text-[11px] font-mono-numbers text-slate-500">
                    {isArea ? `${formatAreaPt(feat.areaHectares ?? 0)} · ${feat.coordinates?.length ?? 0} vértices` : `${formatPtDecimalKml(feat.latitude, 5)} N, ${formatPtDecimalKml(feat.longitude, 5)} E`}
                    {' · '}{formatKmlDateTimePt(feat.createdAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {isUnlinked && canAssociateToActiveParcel && onAssociateFeature && (
                  <button type="button" onClick={() => { void onAssociateFeature(feat.id); }} className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#114037] text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
                    <Link2 className="w-3 h-3" />Associar
                  </button>
                )}
                <button type="button" onClick={() => { void onDeleteFeature(feat.id); }} aria-label={`Eliminar ${isArea ? 'área' : 'pin'} ${feat.name}`} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
