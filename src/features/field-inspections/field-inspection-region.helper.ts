// src/features/field-inspections/field-inspection-region.helper.ts
// Resolução determinística 100% offline da região geográfica do perfil/parcela (Portugal)

import { PORTUGAL_MUNICIPALITIES_DATA } from '../weather/data/portugalMunicipalitiesData.ts';

export interface RegionLookupInput {
  distrito?: string | null;
  concelho?: string | null;
  city?: string | null;
  address?: string | null;
  parcelLatitude?: number | null;
  parcelLongitude?: number | null;
  parcelMunicipality?: string | null;
  parcelRegion?: string | null;
}

export interface ResolvedMapCenter {
  latitude: number;
  longitude: number;
  zoom: number;
  label: string;
  source: 'parcel_gps' | 'municipality' | 'district' | 'portugal_default';
}

export const PORTUGAL_DEFAULT_CENTER: ResolvedMapCenter = {
  latitude: 39.6,
  longitude: -8.2,
  zoom: 7,
  label: 'Portugal Continental',
  source: 'portugal_default'
};

function normalizeGeoText(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b\d{4}-\d{3}\b/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchMunicipality(candidateRaw: string | null | undefined, districtNorm: string) {
  const cand = normalizeGeoText(candidateRaw);
  if (!cand) return null;

  // 1. Correspondência exata de concelho (com preferência pelo distrito se fornecido)
  const exactMatches = PORTUGAL_MUNICIPALITIES_DATA.filter((m) => normalizeGeoText(m.name) === cand);
  if (exactMatches.length > 0) {
    if (districtNorm) {
      const byDist = exactMatches.find((m) => normalizeGeoText(m.distrito) === districtNorm);
      if (byDist) return byDist;
    }
    return exactMatches[0];
  }

  // 2. Correspondência contida (ex.: "Caldas da Rainha, Leiria" ou freguesia dentro do texto)
  const contained = PORTUGAL_MUNICIPALITIES_DATA.filter((m) => {
    const mNorm = normalizeGeoText(m.name);
    return mNorm.length >= 4 && cand.includes(mNorm);
  }).sort((a, b) => b.name.length - a.name.length);

  if (contained.length > 0) {
    if (districtNorm) {
      const byDist = contained.find((m) => normalizeGeoText(m.distrito) === districtNorm);
      if (byDist) return byDist;
    }
    return contained[0];
  }

  return null;
}

function matchDistrictCenter(districtRaw: string | null | undefined) {
  const distNorm = normalizeGeoText(districtRaw);
  if (!distNorm) return null;
  const members = PORTUGAL_MUNICIPALITIES_DATA.filter((m) => normalizeGeoText(m.distrito) === distNorm);
  if (members.length === 0) return null;
  // Prefere a capital de distrito se existir com o mesmo nome
  const capital = members.find((m) => normalizeGeoText(m.name) === distNorm);
  if (capital) {
    return { latitude: capital.latitude, longitude: capital.longitude, label: capital.distrito || capital.name };
  }
  const lat = members.reduce((sum, m) => sum + m.latitude, 0) / members.length;
  const lon = members.reduce((sum, m) => sum + m.longitude, 0) / members.length;
  return { latitude: lat, longitude: lon, label: members[0].distrito || districtRaw || '' };
}

/**
 * Resolve o centro inicial do mapa OpenFreeMap de forma 100% offline:
 * 1. GPS explícito da parcela ativa (zoom 14)
 * 2. Concelho + Distrito do perfil do utilizador ou da parcela (zoom 12.5)
 * 3. Distrito do perfil ou parcela (zoom 10)
 * 4. Portugal Continental (39.60, -8.20, zoom 7)
 */
export function resolveFieldMapInitialCenter(input: RegionLookupInput): ResolvedMapCenter {
  if (
    input.parcelLatitude != null &&
    input.parcelLongitude != null &&
    Number.isFinite(input.parcelLatitude) &&
    Number.isFinite(input.parcelLongitude)
  ) {
    return {
      latitude: input.parcelLatitude,
      longitude: input.parcelLongitude,
      zoom: 14,
      label: input.parcelMunicipality || 'Parcela Selecionada',
      source: 'parcel_gps'
    };
  }

  const districtNorm = normalizeGeoText(input.distrito || input.parcelRegion);
  const candidates = [input.concelho, input.city, input.parcelMunicipality, input.address];

  for (const cand of candidates) {
    const hit = matchMunicipality(cand, districtNorm);
    if (hit) {
      return {
        latitude: hit.latitude,
        longitude: hit.longitude,
        zoom: 12.5,
        label: hit.distrito ? `${hit.name}, ${hit.distrito}` : hit.name,
        source: 'municipality'
      };
    }
  }

  const distHit = matchDistrictCenter(input.distrito || input.parcelRegion || input.city);
  if (distHit) {
    return {
      latitude: distHit.latitude,
      longitude: distHit.longitude,
      zoom: 10,
      label: distHit.label,
      source: 'district'
    };
  }

  return PORTUGAL_DEFAULT_CENTER;
}
