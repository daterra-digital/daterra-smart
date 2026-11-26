// src/features/application-efficiency/optical/optical-cielab-overlay.helper.ts
// Conversão CIELAB + Normalização Local Top-Hat (Imagem Integral) para cartões densos HD e overlay (<= 115 LOC)

import type { CollectorCalibrationResult } from './optical-collector-calibration.helper.ts';

export interface OpticalDropletBlob {
  cx: number;
  cy: number;
  radiusPx: number;
  stainDiameterUm: number;
  dropletDiameterUm: number;
}

export function rgbToCielab(r: number, g: number, b: number): { L: number; a: number; b: number } {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const rl = lin(r), gl = lin(g), bl = lin(b);
  const x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) / 0.95047;
  const y = rl * 0.2126 + gl * 0.7152 + bl * 0.0722;
  const z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

/** Constrói imagem integral (Summed-Area Table) para filtragem Top-Hat O(1) por pixel. */
function buildIntegralImage(vals: Float32Array, w: number, h: number): Float64Array {
  const stride = w + 1;
  const sat = new Float64Array(stride * (h + 1));
  for (let y = 1; y <= h; y += 1) {
    let rowSum = 0;
    const srcRow = (y - 1) * w;
    const dstRow = y * stride;
    const prevRow = (y - 1) * stride;
    for (let x = 1; x <= w; x += 1) {
      rowSum += vals[srcRow + x - 1];
      sat[dstRow + x] = sat[prevRow + x] + rowSum;
    }
  }
  return sat;
}

function queryLocalMean(sat: Float64Array, w: number, h: number, x: number, y: number, r: number): number {
  const stride = w + 1;
  const x0 = Math.max(0, x - r);
  const y0 = Math.max(0, y - r);
  const x1 = Math.min(w, x + r + 1);
  const y1 = Math.min(h, y + r + 1);
  const sum = sat[y1 * stride + x1] - sat[y0 * stride + x1] - sat[y1 * stride + x0] + sat[y0 * stride + x0];
  return sum / Math.max(1, (x1 - x0) * (y1 - y0));
}

export function buildCielabStainMask(rgba: Uint8ClampedArray, w: number, h: number): { mask: Uint8Array; stainPixels: number } {
  const n = w * h;
  const bVals = new Float32Array(n);
  const lVals = new Float32Array(n);
  const sampleB: number[] = [];
  const step = Math.max(1, Math.floor(n / 2000));

  for (let i = 0; i < n; i += 1) {
    const lab = rgbToCielab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    bVals[i] = lab.b;
    lVals[i] = lab.L;
    if (i % step === 0) sampleB.push(lab.b);
  }
  sampleB.sort((a, b) => a - b);
  const globalBgB = sampleB[Math.floor(sampleB.length * 0.78)] ?? 45;
  const satB = buildIntegralImage(bVals, w, h);
  const radius = Math.max(9, Math.min(48, Math.round(Math.min(w, h) * 0.08)));

  const mask = new Uint8Array(n);
  let stainPixels = 0;
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    for (let x = 0; x < w; x += 1) {
      const i = row + x;
      const localMeanB = queryLocalMean(satB, w, h, x, y, radius);
      // Normalização local Top-Hat: anula gradientes de sombra sem perder contraste em zonas densas (300-650 imp/cm²)
      const localBgB = Math.max(localMeanB, globalBgB * 0.45);
      const localDelta = localBgB - bVals[i];
      if ((localDelta > 16 && lVals[i] < 84) || (bVals[i] < 4 && lVals[i] < 72)) {
        mask[i] = 1;
        stainPixels += 1;
      }
    }
  }
  return { mask, stainPixels };
}

export function renderOpticalOverlayDataUrl(
  roiRgba: Uint8ClampedArray,
  cal: CollectorCalibrationResult,
  blobs: readonly OpticalDropletBlob[]
): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = cal.roiWidthPx;
  canvas.height = cal.roiHeightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const imgData = ctx.createImageData(cal.roiWidthPx, cal.roiHeightPx);
  imgData.data.set(roiRgba);
  ctx.putImageData(imgData, 0, 0);

  ctx.strokeStyle = 'rgba(60, 166, 76, 0.35)';
  ctx.lineWidth = 1;
  const stepX = Math.max(20, Math.round(cal.roiWidthPx / 6));
  const stepY = Math.max(20, Math.round(cal.roiHeightPx / 4));
  for (let x = stepX; x < cal.roiWidthPx; x += stepX) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, cal.roiHeightPx); ctx.stroke(); }
  for (let y = stepY; y < cal.roiHeightPx; y += stepY) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cal.roiWidthPx, y); ctx.stroke(); }

  ctx.strokeStyle = '#3CA64C';
  ctx.lineWidth = 1.2;
  for (const b of blobs.slice(0, 2500)) { ctx.beginPath(); ctx.arc(b.cx, b.cy, Math.max(1.5, b.radiusPx), 0, Math.PI * 2); ctx.stroke(); }
  return canvas.toDataURL('image/png');
}
