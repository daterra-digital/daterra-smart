// src/features/field-inspections/field-inspection-capture.service.ts
// Captura GNSS de alta precisão e compressão/carimbo visual client-side de fotos de campo (100% offline)

const MAX_PHOTO_EDGE_PX = 1280;
const JPEG_QUALITY = 0.75;
const GPS_TIMEOUT_MS = 12000;

export interface CapturedGeoPosition {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  capturedAtIso: string;
}

export interface GeoCaptureResult {
  position: CapturedGeoPosition | null;
  errorMessage: string | null;
}

export interface PhotoStampOptions {
  enableVisualStamp: boolean;
  capturedAtIso: string;
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  cropName: string;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function formatStampDatePt(iso: string): string {
  const d = new Date(iso);
  const safe = Number.isFinite(d.getTime()) ? d : new Date();
  return `${pad2(safe.getDate())}/${pad2(safe.getMonth() + 1)}/${safe.getFullYear()} ${pad2(safe.getHours())}:${pad2(safe.getMinutes())}`;
}

function formatPtNum(val: number, decimals: number): string {
  return val.toFixed(decimals).replace('.', ',');
}

/**
 * Obtém coordenadas GNSS com fallback gracioso e mensagens claras em PT-PT.
 */
export function captureCurrentPosition(): Promise<GeoCaptureResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({
      position: null,
      errorMessage: 'Geolocalização não suportada neste dispositivo. Introduza as coordenadas manualmente ou selecione uma parcela com GPS.'
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          position: {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracyMeters: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
            capturedAtIso: new Date(pos.timestamp || Date.now()).toISOString()
          },
          errorMessage: null
        });
      },
      (err) => {
        const msg =
          err.code === err.PERMISSION_DENIED
            ? 'Permissão de localização recusada. Ative o GPS nas definições do navegador ou introduza as coordenadas manualmente.'
            : err.code === err.TIMEOUT
              ? 'Tempo limite excedido ao obter sinal GNSS. Tente novamente em espaço aberto.'
              : 'Sinal GNSS temporariamente indisponível. Pode tentar novamente ou indicar as coordenadas manualmente.';
        resolve({ position: null, errorMessage: msg });
      },
      { enableHighAccuracy: true, timeout: GPS_TIMEOUT_MS, maximumAge: 10000 }
    );
  });
}

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível ler a imagem selecionada.'));
    };
    img.src = url;
  });
}

/**
 * Comprime uma imagem client-side via <canvas> para JPEG (<= 1280px, qualidade 0.75)
 * e aplica opcionalmente o carimbo visual discreto na base da foto.
 */
export async function compressAndStampPhoto(file: Blob, options: PhotoStampOptions): Promise<Blob> {
  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const scale = Math.min(1, MAX_PHOTO_EDGE_PX / Math.max(srcW, srcH, 1));
  const dstW = Math.max(1, Math.round(srcW * scale));
  const dstH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = dstW;
  canvas.height = dstH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Contexto gráfico 2D indisponível neste dispositivo.');

  ctx.drawImage(img, 0, 0, dstW, dstH);

  if (options.enableVisualStamp) {
    const barH = Math.max(38, Math.round(dstH * 0.075));
    const fontSize = Math.max(12, Math.round(barH * 0.34));
    ctx.fillStyle = 'rgba(17, 64, 55, 0.84)';
    ctx.fillRect(0, dstH - barH, dstW, barH);

    const dtText = formatStampDatePt(options.capturedAtIso);
    const coordsText =
      options.latitude !== null && options.longitude !== null
        ? `${formatPtNum(options.latitude, 5)} N, ${formatPtNum(options.longitude, 5)} E`
        : 'Sem GNSS';
    const accText = options.accuracyMeters !== null ? ` (±${formatPtNum(options.accuracyMeters, 1)} m)` : '';
    const line1 = `${dtText}  |  ${coordsText}${accText}`;
    const line2 = `DATERRA Smart · Parcela: ${options.cropName || 'Sem parcela'}`;

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(line1, 14, dstH - barH + barH * 0.33, dstW - 28);
    ctx.fillStyle = '#D1FAE5';
    ctx.font = `500 ${Math.max(11, fontSize - 1)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(line2, 14, dstH - barH + barH * 0.72, dstW - 28);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Falha ao comprimir fotografia para JPEG.'))),
      'image/jpeg',
      JPEG_QUALITY
    );
  });
}
