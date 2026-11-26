// src/features/application-efficiency/optical/onnx-model-adapter.service.ts
// Adaptador opcional em lazy-load para futuros pesos locais .onnx com fallback instantâneo para CIELAB/Watershed (<= 95 LOC)

import {
  segmentDropletsFromRgba,
  type OpticalAnalysisResult,
  type SegmentDropletsInput
} from './optical-droplet-segmentation.engine.ts';

export interface LocalOnnxInferenceProvider {
  readonly modelName: string;
  infer: (input: SegmentDropletsInput) => Promise<OpticalAnalysisResult | null>;
}

let registeredLocalProvider: LocalOnnxInferenceProvider | null = null;

/**
 * Permite registar futuramente um runtime local `.onnx` (WebGPU/WASM offline, zero APIs externas).
 */
export function registerLocalOnnxProvider(provider: LocalOnnxInferenceProvider | null): void {
  registeredLocalProvider = provider;
}

export function getRegisteredLocalOnnxProvider(): LocalOnnxInferenceProvider | null {
  return registeredLocalProvider;
}

/**
 * Pipeline unificado da Análise Ótica DATERRA Smart:
 * 1. Tenta inferência local `.onnx` se um fornecedor local estiver carregado.
 * 2. Executa fallback transparente e determinístico para o motor CIELAB + Watershed.
 */
export async function runDaterraOpticalAnalysis(
  input: SegmentDropletsInput
): Promise<OpticalAnalysisResult> {
  if (registeredLocalProvider) {
    try {
      const modelResult = await registeredLocalProvider.infer(input);
      if (modelResult) {
        return { ...modelResult, engineUsed: 'daterra_optical_onnx' };
      }
    } catch {
      // Fallback transparente e seguro para o motor determinístico local
    }
  }
  return segmentDropletsFromRgba(input);
}
