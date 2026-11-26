// src/features/application-efficiency/optical/optical-collector-calibration.helper.ts
// Calibração geométrica de coletores (76x26 mm, 52x76 mm, Personalizado), margem 1,0 mm e recorte 4 cantos (<= 135 LOC)

export type CollectorCardPresetId = '76x26' | '52x76' | 'custom';

export const COLLECTOR_EDGE_EXCLUSION_MM = 1.0;

export const COLLECTOR_CARD_PRESETS: Readonly<Record<Exclude<CollectorCardPresetId, 'custom'>, { label: string; widthMm: number; heightMm: number }>> = {
  '76x26': { label: '76 x 26 mm (Padrão estreito)', widthMm: 76, heightMm: 26 },
  '52x76': { label: '52 x 76 mm (Padrão largo)', widthMm: 52, heightMm: 76 }
};

export interface NormalizedPoint {
  x: number; // 0..1
  y: number; // 0..1
}

/** 4 cantos normalizados (0..1) para recorte/correção de perspetiva do cartão coletor. */
export interface CollectorQuadCorners {
  topLeft: NormalizedPoint;
  topRight: NormalizedPoint;
  bottomRight: NormalizedPoint;
  bottomLeft: NormalizedPoint;
}

export const DEFAULT_COLLECTOR_CORNERS: CollectorQuadCorners = {
  topLeft: { x: 0, y: 0 },
  topRight: { x: 1, y: 0 },
  bottomRight: { x: 1, y: 1 },
  bottomLeft: { x: 0, y: 1 }
};

export interface CollectorCalibrationResult {
  preset: CollectorCardPresetId;
  cardWidthMm: number;
  cardHeightMm: number;
  edgeExclusionMm: number;
  effectiveWidthMm: number;
  effectiveHeightMm: number;
  effectiveAreaCm2: number;
  roiWidthPx: number;
  roiHeightPx: number;
  marginLeftPx: number;
  marginTopPx: number;
  umPerPxX: number;
  umPerPxY: number;
  umPerPxAvg: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

export function computeCollectorCalibration(
  preset: CollectorCardPresetId,
  imageWidthPx: number,
  imageHeightPx: number,
  customMm?: { widthMm: number; heightMm: number },
  corners: CollectorQuadCorners = DEFAULT_COLLECTOR_CORNERS
): CollectorCalibrationResult {
  const baseDims =
    preset === 'custom'
      ? {
          widthMm: Math.max(10, customMm?.widthMm ?? 76),
          heightMm: Math.max(10, customMm?.heightMm ?? 26)
        }
      : COLLECTOR_CARD_PRESETS[preset];

  // Ajusta orientação física à razão de aspeto do recorte da imagem
  const minX = Math.min(clamp01(corners.topLeft.x), clamp01(corners.bottomLeft.x));
  const maxX = Math.max(clamp01(corners.topRight.x), clamp01(corners.bottomRight.x));
  const minY = Math.min(clamp01(corners.topLeft.y), clamp01(corners.topRight.y));
  const maxY = Math.max(clamp01(corners.bottomLeft.y), clamp01(corners.bottomRight.y));

  const cropW = Math.max(10, Math.round((maxX - minX) * imageWidthPx));
  const cropH = Math.max(10, Math.round((maxY - minY) * imageHeightPx));

  const imgLandscape = cropW >= cropH;
  const cardLandscape = baseDims.widthMm >= baseDims.heightMm;
  const cardWidthMm = imgLandscape === cardLandscape ? baseDims.widthMm : baseDims.heightMm;
  const cardHeightMm = imgLandscape === cardLandscape ? baseDims.heightMm : baseDims.widthMm;

  const effectiveWidthMm = Math.max(2, cardWidthMm - 2 * COLLECTOR_EDGE_EXCLUSION_MM);
  const effectiveHeightMm = Math.max(2, cardHeightMm - 2 * COLLECTOR_EDGE_EXCLUSION_MM);
  const effectiveAreaCm2 = Math.round(((effectiveWidthMm * effectiveHeightMm) / 100) * 1000) / 1000;

  const fullUmPerPxX = (cardWidthMm * 1000) / cropW;
  const fullUmPerPxY = (cardHeightMm * 1000) / cropH;
  const marginLeftPx = Math.floor((COLLECTOR_EDGE_EXCLUSION_MM / cardWidthMm) * cropW);
  const marginTopPx = Math.floor((COLLECTOR_EDGE_EXCLUSION_MM / cardHeightMm) * cropH);
  const roiWidthPx = Math.max(4, cropW - 2 * marginLeftPx);
  const roiHeightPx = Math.max(4, cropH - 2 * marginTopPx);

  return {
    preset,
    cardWidthMm,
    cardHeightMm,
    edgeExclusionMm: COLLECTOR_EDGE_EXCLUSION_MM,
    effectiveWidthMm,
    effectiveHeightMm,
    effectiveAreaCm2,
    roiWidthPx,
    roiHeightPx,
    marginLeftPx,
    marginTopPx,
    umPerPxX: Math.round(fullUmPerPxX * 100) / 100,
    umPerPxY: Math.round(fullUmPerPxY * 100) / 100,
    umPerPxAvg: Math.round(((fullUmPerPxX + fullUmPerPxY) / 2) * 100) / 100
  };
}

/**
 * Reamostra bilinearmente o quadrilátero definido pelos 4 cantos (correção homográfica/perspetiva)
 * já aplicando a margem de exclusão de 1,0 mm nas bordas.
 */
export function warpCollectorRoiRgba(
  srcRgba: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  corners: CollectorQuadCorners,
  cal: CollectorCalibrationResult
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(cal.roiWidthPx * cal.roiHeightPx * 4);
  const uPad = cal.edgeExclusionMm / cal.cardWidthMm;
  const vPad = cal.edgeExclusionMm / cal.cardHeightMm;
  const uSpan = Math.max(0.05, 1 - 2 * uPad);
  const vSpan = Math.max(0.05, 1 - 2 * vPad);

  const tl = corners.topLeft, tr = corners.topRight, br = corners.bottomRight, bl = corners.bottomLeft;
  for (let y = 0; y < cal.roiHeightPx; y += 1) {
    const v = vPad + ((y + 0.5) / cal.roiHeightPx) * vSpan;
    for (let x = 0; x < cal.roiWidthPx; x += 1) {
      const u = uPad + ((x + 0.5) / cal.roiWidthPx) * uSpan;
      const sx = Math.min(srcW - 1, Math.max(0, Math.round(((1 - u) * (1 - v) * tl.x + u * (1 - v) * tr.x + u * v * br.x + (1 - u) * v * bl.x) * (srcW - 1))));
      const sy = Math.min(srcH - 1, Math.max(0, Math.round(((1 - u) * (1 - v) * tl.y + u * (1 - v) * tr.y + u * v * br.y + (1 - u) * v * bl.y) * (srcH - 1))));
      const sIdx = (sy * srcW + sx) * 4;
      const dIdx = (y * cal.roiWidthPx + x) * 4;
      out[dIdx] = srcRgba[sIdx];
      out[dIdx + 1] = srcRgba[sIdx + 1];
      out[dIdx + 2] = srcRgba[sIdx + 2];
      out[dIdx + 3] = 255;
    }
  }
  return out;
}
