// src/features/field-inspections/field-inspection.types.ts
// Tipos e schemas Zod para Vistorias de Campo Offline (Dexie v14 + v15)

import { z } from 'zod';

export const FIELD_INSPECTION_CATEGORIES = [
  'praga',
  'doenca',
  'infestante',
  'wsp',
  'inspecao',
  'outro'
] as const;

export type FieldInspectionCategory = (typeof FIELD_INSPECTION_CATEGORIES)[number];

export interface CategoryDisplayMeta {
  label: string;
  badgeClass: string;
  pinHex: string;
}

export const FIELD_INSPECTION_CATEGORY_META: Readonly<Record<FieldInspectionCategory, CategoryDisplayMeta>> = {
  praga: { label: 'Praga', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200', pinHex: '#be123c' },
  doenca: { label: 'Doença', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200', pinHex: '#b45309' },
  infestante: { label: 'Infestante', badgeClass: 'bg-lime-50 text-lime-900 border-lime-200', pinHex: '#4d7c0f' },
  wsp: { label: 'WSP (Papel Hidrossensível)', badgeClass: 'bg-sky-50 text-sky-900 border-sky-200', pinHex: '#0369a1' },
  inspecao: { label: 'Inspeção Geral', badgeClass: 'bg-emerald-50 text-[#114037] border-emerald-200', pinHex: '#114037' },
  outro: { label: 'Outro', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200', pinHex: '#475569' }
};

export const FIELD_EVENT_SEVERITIES = ['baixa', 'media', 'alta'] as const;
export type FieldEventSeverity = (typeof FIELD_EVENT_SEVERITIES)[number];

export const FieldInspectionMetaSchema = z.object({
  uid: z.string().trim().min(1),
  cropId: z.number().int().positive().nullable().optional(),
  cropProfileId: z.number().int().positive().nullable().optional(),
  cropName: z.string().trim().min(1).max(120),
  campaignYear: z.number().int().min(2000).max(2100).nullable().optional(),
  bbchStage: z.string().trim().max(40).optional(),
  targetEnemyName: z.string().trim().max(120).optional(),
  severityLevel: z.enum(FIELD_EVENT_SEVERITIES).optional(),
  title: z.string().trim().min(1, 'O título da vistoria é obrigatório.').max(120),
  category: z.enum(FIELD_INSPECTION_CATEGORIES),
  notes: z.string().trim().max(1000).default(''),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  accuracyMeters: z.number().finite().nonnegative().nullable(),
  capturedAt: z.string().trim().min(1),
  createdAt: z.string().trim().min(1),
  syncStatus: z.literal('local').default('local')
});

export type FieldInspectionMeta = z.infer<typeof FieldInspectionMetaSchema>;

export interface FieldInspectionRecord extends FieldInspectionMeta {
  id?: number;
  photoBlob?: Blob | null;
}

export const FieldMapFeatureSchema = z.object({
  uid: z.string().trim().min(1),
  cropId: z.number().int().positive().nullable().optional(),
  cropProfileId: z.number().int().positive().nullable().optional(),
  cropName: z.string().trim().min(1).max(120),
  campaignYear: z.number().int().min(2000).max(2100).nullable().optional(),
  bbchStage: z.string().trim().max(40).optional(),
  targetEnemyName: z.string().trim().max(120).optional(),
  severityLevel: z.enum(FIELD_EVENT_SEVERITIES).optional(),
  type: z.enum(['pin', 'area']),
  name: z.string().trim().min(1).max(120),
  latitude: z.number().finite().min(-90).max(90).nullable().optional(),
  longitude: z.number().finite().min(-180).max(180).nullable().optional(),
  /** Coordenadas [lon, lat] para áreas (polígonos) */
  coordinates: z.array(z.tuple([z.number().finite(), z.number().finite()])).nullable().optional(),
  areaHectares: z.number().finite().nonnegative().nullable().optional(),
  notes: z.string().trim().max(500).default(''),
  createdAt: z.string().trim().min(1)
});

export type FieldMapFeatureMeta = z.infer<typeof FieldMapFeatureSchema>;

export interface FieldMapFeatureRecord extends FieldMapFeatureMeta {
  id?: number;
}

export interface KmlOverlayShape {
  name: string;
  kind: 'polygon' | 'polyline';
  latLngs: Array<[number, number]>;
}
