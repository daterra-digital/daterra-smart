// src/features/application-efficiency/optical/optical-droplet-segmentation.engine.ts
// Motor de Análise Ótica DATERRA Smart — CIELAB + Anti-Artefactos (Circularidade) + Watershed + Priors (<= 195 LOC)

import type { TestedLiquidType } from '../application-efficiency.types.ts';
import { computeDispersionCoefficient, computeRelativeSpan } from '../application-efficiency.service.ts';
import { classifyDropletSizePt, type DropletSizeClassPt } from '../target-scheme.positions.ts';
import type { NozzleHydraulicPrior } from '../nozzle-hydraulic-priors.helper.ts';
import {
  DEFAULT_COLLECTOR_CORNERS, computeCollectorCalibration, warpCollectorRoiRgba,
  type CollectorCalibrationResult, type CollectorCardPresetId, type CollectorQuadCorners
} from './optical-collector-calibration.helper.ts';
import { buildCielabStainMask, renderOpticalOverlayDataUrl, type OpticalDropletBlob } from './optical-cielab-overlay.helper.ts';

export type { OpticalDropletBlob } from './optical-cielab-overlay.helper.ts';
export { rgbToCielab } from './optical-cielab-overlay.helper.ts';

export const MIN_RECOMMENDED_PX_PER_MM = 14;

export interface OpticalAnalysisResult {
  engineUsed: 'daterra_optical_cielab_watershed' | 'daterra_optical_onnx';
  calibration: CollectorCalibrationResult;
  coberturaPct: number; densidadeGotasCm2: number; dropletCount: number;
  filteredArtifactsCount: number; pxPerMm: number; lowResolutionWarning: boolean;
  dmvUm: number | null; dmnUm: number | null; dv01Um: number | null; dv09Um: number | null;
  menorGotaUm: number | null; maiorGotaUm: number | null;
  amplitudeRelativa: number | null; coeficienteDispersao: number | null;
  dropletClassPt: DropletSizeClassPt | null; volumeDepositadoLHa: number | null;
  /** Fração volumétrica suscetível a deriva (V < 100 µm %). */
  riscoDerivaPct: number | null;
  blobs: OpticalDropletBlob[]; overlayDataUrl: string | null;
}

const SPREAD_LAW: Readonly<Record<TestedLiquidType, { a: number; b: number }>> = {
  agua_limpa: { a: 0.95, b: 0.910 },
  calda_fitofarmaceutica: { a: 0.87, b: 0.905 },
  bioprotecao_nutricao: { a: 0.90, b: 0.908 }
};

function computeDistanceTransform(mask: Uint8Array, w: number, h: number): Float32Array {
  const n = w * h;
  const dist = new Float32Array(n);
  for (let i = 0; i < n; i += 1) dist[i] = mask[i] ? 1e6 : 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      if (!mask[i]) continue;
      let d = dist[i];
      if (x > 0) d = Math.min(d, dist[i - 1] + 1);
      if (y > 0) d = Math.min(d, dist[i - w] + 1);
      if (x > 0 && y > 0) d = Math.min(d, dist[i - w - 1] + 1.414);
      dist[i] = d;
    }
  }
  for (let y = h - 1; y >= 0; y -= 1) {
    for (let x = w - 1; x >= 0; x -= 1) {
      const i = y * w + x;
      if (!mask[i]) continue;
      let d = dist[i];
      if (x + 1 < w) d = Math.min(d, dist[i + 1] + 1);
      if (y + 1 < h) d = Math.min(d, dist[i + w] + 1);
      if (x + 1 < w && y + 1 < h) d = Math.min(d, dist[i + w + 1] + 1.414);
      dist[i] = d;
    }
  }
  return dist;
}

function extractDropletBlobs(
  mask: Uint8Array, w: number, h: number, umPerPx: number, liquid: TestedLiquidType,
  watershedScale: number, rhPct?: number | null
): { blobs: OpticalDropletBlob[]; validStainPixels: number; filteredArtifactsCount: number } {
  const n = w * h;
  const dist = computeDistanceTransform(mask, w, h);
  const visited = new Uint8Array(n);
  const queue = new Int32Array(n);
  const blobs: OpticalDropletBlob[] = [];
  const law = SPREAD_LAW[liquid];
  // Compensação ligeira pela humidade relativa ambiente (acima de 70% aumenta ligeiramente o espalhamento no papel)
  const rhFactor = typeof rhPct === 'number' && Number.isFinite(rhPct) ? 1 - Math.max(-0.04, Math.min(0.06, (rhPct - 60) * 0.0012)) : 1.0;
  let validStainPixels = 0;
  let filteredArtifactsCount = 0;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const start = y * w + x;
      if (!mask[start] || visited[start]) continue;
      let head = 0, tail = 0, sumX = 0, sumY = 0, perim = 0;
      let minX = x, maxX = x, minY = y, maxY = y;
      queue[tail++] = start; visited[start] = 1;
      const pixels: number[] = [];

      while (head < tail) {
        const cur = queue[head++];
        pixels.push(cur);
        const cx = cur % w, cy = Math.floor(cur / w);
        sumX += cx; sumY += cy;
        if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
        const nbs = [cx > 0 ? cur - 1 : -1, cx + 1 < w ? cur + 1 : -1, cy > 0 ? cur - w : -1, cy + 1 < h ? cur + w : -1];
        for (const nb of nbs) {
          if (nb < 0 || !mask[nb]) perim += 1;
          else if (!visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
        }
      }
      if (pixels.length < (umPerPx <= 72 ? 1 : 2)) continue;

      const bw = maxX - minX + 1, bh = maxY - minY + 1;
      const aspectRatio = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));
      const circularity = (4 * Math.PI * pixels.length) / Math.max(1, perim * perim);
      // Filtro anti-artefactos: rejeita riscos lineares, fios de arame, grampos ou manchas de borda muito alongadas
      const touchesBorder = minX === 0 || minY === 0 || maxX === w - 1 || maxY === h - 1;
      if ((pixels.length >= 16 && (circularity < 0.28 || aspectRatio > 3.8)) || (touchesBorder && pixels.length > n * 0.08 && circularity < 0.45)) {
        filteredArtifactsCount += 1;
        continue;
      }

      validStainPixels += pixels.length;
      const peaks: Array<{ px: number; py: number; d: number }> = [];
      for (const p of pixels) {
        const dp = dist[p];
        if (dp < 1.4) continue;
        const px = p % w, py = Math.floor(p / w);
        let isMax = true;
        for (let dy = -1; dy <= 1 && isMax; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue;
            const nx = px + dx, ny = py + dy;
            if (nx >= 0 && nx < w && ny >= 0 && ny < h && dist[ny * w + nx] > dp) { isMax = false; break; }
          }
        }
        const minSep = Math.max(1.8, dp * 0.82 * watershedScale);
        if (isMax && !peaks.some((pk) => Math.hypot(pk.px - px, pk.py - py) < minSep)) peaks.push({ px, py, d: dp });
      }

      const parts = peaks.length > 1 ? peaks : [{ px: sumX / pixels.length, py: sumY / pixels.length, d: Math.sqrt(pixels.length / Math.PI) }];
      const radiusPx = Math.sqrt((pixels.length / parts.length) / Math.PI);
      const stainDiameterUm = Math.max(umPerPx, radiusPx * 2 * umPerPx);
      const dropletDiameterUm = Math.round(law.a * stainDiameterUm ** law.b * rhFactor * 10) / 10;
      for (const pt of parts) blobs.push({ cx: pt.px, cy: pt.py, radiusPx, stainDiameterUm, dropletDiameterUm });
    }
  }
  return { blobs, validStainPixels, filteredArtifactsCount };
}

export interface SegmentDropletsInput {
  rgba: Uint8ClampedArray; widthPx: number; heightPx: number;
  cardPreset: CollectorCardPresetId; customCardMm?: { widthMm: number; heightMm: number };
  corners?: CollectorQuadCorners; testedLiquid: TestedLiquidType;
  nozzlePrior?: NozzleHydraulicPrior | null; humidadeRelativaPct?: number | null;
}

export function segmentDropletsFromRgba(input: SegmentDropletsInput): OpticalAnalysisResult {
  const corners = input.corners ?? DEFAULT_COLLECTOR_CORNERS;
  const cal = computeCollectorCalibration(input.cardPreset, input.widthPx, input.heightPx, input.customCardMm, corners);
  const roiRgba = warpCollectorRoiRgba(input.rgba, input.widthPx, input.heightPx, corners, cal);
  const { mask } = buildCielabStainMask(roiRgba, cal.roiWidthPx, cal.roiHeightPx);
  const { blobs, validStainPixels, filteredArtifactsCount } = extractDropletBlobs(
    mask, cal.roiWidthPx, cal.roiHeightPx, cal.umPerPxAvg, input.testedLiquid,
    input.nozzlePrior?.watershedRadiusScale ?? 1.0, input.humidadeRelativaPct
  );

  const pxPerMm = Math.round((1000 / Math.max(1, cal.umPerPxAvg)) * 10) / 10;
  const lowResolutionWarning = pxPerMm < MIN_RECOMMENDED_PX_PER_MM;
  const coberturaPct = Math.round((validStainPixels / Math.max(1, cal.roiWidthPx * cal.roiHeightPx)) * 10000) / 100;
  const densidadeGotasCm2 = Math.round((blobs.length / Math.max(0.01, cal.effectiveAreaCm2)) * 10) / 10;

  if (blobs.length === 0) {
    return {
      engineUsed: 'daterra_optical_cielab_watershed', calibration: cal, coberturaPct, densidadeGotasCm2: 0, dropletCount: 0,
      filteredArtifactsCount, pxPerMm, lowResolutionWarning, dmvUm: null, dmnUm: null, dv01Um: null, dv09Um: null,
      menorGotaUm: null, maiorGotaUm: null, amplitudeRelativa: null, coeficienteDispersao: null, dropletClassPt: null,
      volumeDepositadoLHa: 0, riscoDerivaPct: 0, blobs: [], overlayDataUrl: null
    };
  }

  const diams = blobs.map((b) => b.dropletDiameterUm).sort((a, b) => a - b);
  const vols = diams.map((d) => (Math.PI / 6) * (d * 1e-4) ** 3);
  const totalVolCm3 = vols.reduce((s, v) => s + v, 0);
  const percentileVol = (target: number) => {
    let acc = 0;
    for (let i = 0; i < diams.length; i += 1) { acc += vols[i]; if (acc >= totalVolCm3 * target) return Math.round(diams[i] * 10) / 10; }
    return diams[diams.length - 1];
  };

  const dv01Um = percentileVol(0.1), dmvUm = percentileVol(0.5), dv09Um = percentileVol(0.9);
  const dmnUm = Math.round((diams.reduce((s, d) => s + d, 0) / diams.length) * 10) / 10;
  const driftVolCm3 = diams.reduce((s, d, i) => (d < 100 ? s + vols[i] : s), 0);
  return {
    engineUsed: 'daterra_optical_cielab_watershed', calibration: cal, coberturaPct, densidadeGotasCm2, dropletCount: blobs.length,
    filteredArtifactsCount, pxPerMm, lowResolutionWarning, dmvUm, dmnUm, dv01Um, dv09Um, menorGotaUm: diams[0], maiorGotaUm: diams[diams.length - 1],
    amplitudeRelativa: computeRelativeSpan(dv01Um, dmvUm, dv09Um), coeficienteDispersao: computeDispersionCoefficient(dmvUm, dmnUm),
    dropletClassPt: classifyDropletSizePt(dmvUm),
    volumeDepositadoLHa: Math.round(((totalVolCm3 / cal.effectiveAreaCm2) * 100_000) * 10) / 10,
    riscoDerivaPct: Math.round((driftVolCm3 / Math.max(1e-12, totalVolCm3)) * 1000) / 10,
    blobs, overlayDataUrl: renderOpticalOverlayDataUrl(roiRgba, cal, blobs)
  };
}
