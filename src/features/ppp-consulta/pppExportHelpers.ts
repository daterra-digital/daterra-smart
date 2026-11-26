import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { resolveUserCoBranding } from '../../lib/pdf/coBrandingConfigReader.ts';
import {
  drawAuditPdfFooter,
  drawAuditPdfHeader,
  PDF_CONTENT_W,
  PDF_MARGIN_X,
  safeWinAnsi,
} from '../../lib/pdf/pdfHeaderAndFooter.ts';

export interface PppExportLine {
  readonly label: string;
  readonly value: string;
}

export interface PppExportPayload {
  readonly titulo: string;
  readonly subtitulo: string;
  readonly modo: 'TERRESTRE' | 'DRONE_UAV';
  readonly produtoNome: string;
  readonly apvAcm: string;
  readonly culturaEppo: string;
  readonly estadoMembro: string;
  readonly linhas: readonly PppExportLine[];
  readonly alertas: readonly string[];
  readonly userId?: string | null;
}

function triggerPdfDownload(bytes: Uint8Array, fileName: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function computeSha256(text: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle === 'undefined') {
    return '0'.repeat(64);
  }
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function exportarPrescricaoWhatsApp(payload: PppExportPayload): void {
  const header = `*DATERRA Smart — ${payload.titulo}*`;
  const meta = `${payload.produtoNome} (${payload.apvAcm}) · ${payload.culturaEppo} · ${payload.estadoMembro}`;
  const body = payload.linhas.map((l) => `• ${l.label}: ${l.value}`).join('\n');
  const alertsText = payload.alertas.length
    ? `\n*Alertas:*\n${payload.alertas.map((a) => `! ${a}`).join('\n')}`
    : '';
  const disclaimer =
    '\n_Ferramenta auxiliar DATERRA Smart. Consultar sempre o Rótulo Autorizado do produto fitofarmacêutico._';

  const fullText = `${header}\n${meta}\n\n${body}${alertsText}${disclaimer}`;
  if (typeof window !== 'undefined') {
    window.open(`https://wa.me/?text=${encodeURIComponent(fullText)}`, '_blank', 'noopener,noreferrer');
  }
}

export async function exportarPrescricaoPdf(payload: PppExportPayload): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const coBranding = await resolveUserCoBranding(payload.userId ?? null);

  let y = await drawAuditPdfHeader({
    pdfDoc,
    page,
    font,
    boldFont,
    coBranding,
    reportTitle: payload.titulo,
    normativeSubtitle: `${payload.subtitulo} · ${payload.estadoMembro}`,
  });

  const drawRow = (label: string, val: string, isBold = false) => {
    if (y < 115) return;
    page.drawText(safeWinAnsi(`${label}:`), { x: PDF_MARGIN_X, y, size: 9, font: boldFont, color: rgb(0.07, 0.25, 0.22) });
    page.drawText(safeWinAnsi(val).slice(0, 82), { x: PDF_MARGIN_X + 165, y, size: 9, font: isBold ? boldFont : font, color: rgb(0.12, 0.16, 0.23) });
    y -= 16;
  };

  drawRow('Produto / Autorização', `${payload.produtoNome} (${payload.apvAcm})`, true);
  drawRow('Cultura / País', `${payload.culturaEppo} · Estado-Membro ${payload.estadoMembro}`);
  y -= 6;
  page.drawLine({ start: { x: PDF_MARGIN_X, y }, end: { x: PDF_MARGIN_X + PDF_CONTENT_W, y }, thickness: 0.7, color: rgb(0.85, 0.88, 0.91) });
  y -= 16;

  for (const line of payload.linhas) {
    drawRow(line.label, line.value);
  }

  if (payload.alertas.length > 0 && y > 135) {
    y -= 8;
    page.drawText('ALERTAS E SALVAGUARDAS', { x: PDF_MARGIN_X, y, size: 8.5, font: boldFont, color: rgb(0.65, 0.12, 0.12) });
    y -= 14;
    for (const a of payload.alertas.slice(0, 5)) {
      if (y < 110) break;
      page.drawText(safeWinAnsi(`- ${a}`).slice(0, 96), { x: PDF_MARGIN_X, y, size: 8, font, color: rgb(0.25, 0.12, 0.12) });
      y -= 13;
    }
  }

  const nowIso = new Date().toISOString();
  const sha = await computeSha256(JSON.stringify({ payload, nowIso }));
  drawAuditPdfFooter({
    page,
    font,
    boldFont,
    sha256Seal: sha,
    generatedAtIso: nowIso,
    signerRoleLabel: payload.modo === 'DRONE_UAV' ? 'Piloto UAV / Técnico' : 'Aplicador / Técnico',
  });

  const bytes = await pdfDoc.save();
  const safeApv = payload.apvAcm.replace(/[^a-zA-Z0-9]+/g, '_');
  triggerPdfDownload(bytes, `prescricao_${payload.modo.toLowerCase()}_${safeApv}.pdf`);
}
