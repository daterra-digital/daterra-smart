// src/features/application-efficiency/optical/optical-image-decode.helper.ts
// Descodificação offline de Blob/File para RGBA + pipeline de análise ótica em lote ou individual (<= 65 LOC)

import type { TestedLiquidType } from '../application-efficiency.types.ts';
import type { NozzleHydraulicPrior } from '../nozzle-hydraulic-priors.helper.ts';
import {
  DEFAULT_COLLECTOR_CORNERS,
  type CollectorCardPresetId,
  type CollectorQuadCorners
} from './optical-collector-calibration.helper.ts';
import { runDaterraOpticalAnalysis } from './onnx-model-adapter.service.ts';
import type { OpticalAnalysisResult } from './optical-droplet-segmentation.engine.ts';

export const OPTICAL_HD_MAX_EDGE_PX = 1800;

export async function decodeBlobToRgba(
  blob: Blob,
  maxEdge = OPTICAL_HD_MAX_EDGE_PX
): Promise<{ rgba: Uint8ClampedArray; width: number; height: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler a imagem do coletor.'));
      el.src = url;
    });
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(24, Math.round(img.naturalWidth * scale));
    const height = Math.max(24, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Contexto gráfico indisponível.');
    ctx.drawImage(img, 0, 0, width, height);
    return { rgba: ctx.getImageData(0, 0, width, height).data, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface AnalyzeCollectorBlobOptions {
  cardPreset?: CollectorCardPresetId;
  customCardMm?: { widthMm: number; heightMm: number };
  corners?: CollectorQuadCorners;
  testedLiquid: TestedLiquidType;
  nozzlePrior?: NozzleHydraulicPrior | null;
  humidadeRelativaPct?: number | null;
}

export async function analyzeCollectorBlob(
  blob: Blob,
  options: AnalyzeCollectorBlobOptions
): Promise<OpticalAnalysisResult> {
  const { rgba, width, height } = await decodeBlobToRgba(blob);
  return runDaterraOpticalAnalysis({
    rgba,
    widthPx: width,
    heightPx: height,
    cardPreset: options.cardPreset ?? '76x26',
    customCardMm: options.customCardMm,
    corners: options.corners ?? DEFAULT_COLLECTOR_CORNERS,
    testedLiquid: options.testedLiquid,
    nozzlePrior: options.nozzlePrior,
    humidadeRelativaPct: options.humidadeRelativaPct
  });
}
