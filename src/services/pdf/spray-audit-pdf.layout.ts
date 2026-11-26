// src/services/pdf/spray-audit-pdf.layout.ts
// Motor de paginação A4 multi-página, cabeçalho com branding gated, tabelas e rodapé DATERRA

import type { PDFDocument, PDFFont, PDFPage, RGB } from 'pdf-lib';

export const PAGE_W = 595.28;
export const PAGE_H = 841.89;
export const MARGIN_X = 38;
export const CONTENT_W = PAGE_W - MARGIN_X * 2;
export const FOOTER_SAFE_Y = 56;

export interface PdfPalette {
  primary: RGB; accent: RGB; text: RGB; muted: RGB; footerGray: RGB; border: RGB; lightBg: RGB; zebraBg: RGB;
  alertBg: RGB; alertText: RGB; warnBg: RGB; warnText: RGB; okBg: RGB; okText: RGB; white: RGB; brandBoxBg: RGB;
}

export interface TableColumn { label: string; width: number; }
export interface HeaderBranding { enabled: boolean; entityName: string; subtitle: string; }

export function sanitizeWinAnsi(input: string): string {
  const replaced = input
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-').replace(/\u00A0/g, ' ')
    .replace(/\u0394/g, 'Delta ').replace(/\u00B5|\u03BC/g, 'u')
    .replace(/\u2264/g, '<=').replace(/\u2265/g, '>=')
    .replace(/\u2192/g, '->').replace(/\u2022/g, '*').replace(/\u00D7/g, 'x');
  let safe = '';
  for (let i = 0; i < replaced.length; i += 1) {
    const c = replaced.charCodeAt(i);
    if ((c >= 32 && c <= 126) || (c >= 160 && c <= 255)) safe += replaced[i];
    else if (c === 10 || c === 13 || c === 9) safe += ' ';
  }
  return safe.replace(/\s+/g, ' ').trim();
}

export function wrapText(text: string, maxChars: number): string[] {
  const clean = sanitizeWinAnsi(text);
  if (clean.length <= maxChars) return [clean];
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (cand.length <= maxChars) cur = cand;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

export class PdfLayoutEngine {
  readonly doc: PDFDocument;
  readonly fontRegular: PDFFont;
  readonly fontBold: PDFFont;
  readonly palette: PdfPalette;
  readonly reportId: string;
  readonly issuedAtPt: string;
  readonly branding: HeaderBranding;
  readonly headerTitle: string;
  readonly pages: PDFPage[] = [];
  page!: PDFPage;
  y = 0;

  constructor(
    doc: PDFDocument, fontRegular: PDFFont, fontBold: PDFFont, palette: PdfPalette,
    reportId: string, issuedAtPt: string, branding: HeaderBranding,
    headerTitle = 'Relatório de Pulverização & Deriva'
  ) {
    this.doc = doc; this.fontRegular = fontRegular; this.fontBold = fontBold;
    this.palette = palette; this.reportId = reportId; this.issuedAtPt = issuedAtPt;
    this.branding = branding; this.headerTitle = headerTitle;
    this.addPage(true);
  }

  addPage(isCover = false): void {
    const p = this.doc.addPage([PAGE_W, PAGE_H]);
    this.pages.push(p);
    this.page = p;
    const { primary, accent, white, brandBoxBg } = this.palette;
    if (isCover) {
      p.drawRectangle({ x: 0, y: PAGE_H - 72, width: PAGE_W, height: 72, color: primary });
      p.drawRectangle({ x: 0, y: PAGE_H - 76, width: PAGE_W, height: 4, color: accent });
      p.drawText(sanitizeWinAnsi(this.headerTitle), { x: MARGIN_X, y: PAGE_H - 34, size: 15, font: this.fontBold, color: white });
      p.drawText(sanitizeWinAnsi(`Ref.: ${this.reportId} | Emitido em ${this.issuedAtPt}`), { x: MARGIN_X, y: PAGE_H - 54, size: 8.5, font: this.fontRegular, color: white });
      const boxW = 162, boxX = PAGE_W - MARGIN_X - boxW;
      if (this.branding.enabled) {
        p.drawRectangle({ x: boxX, y: PAGE_H - 60, width: boxW, height: 44, color: brandBoxBg, borderColor: accent, borderWidth: 0.9 });
        p.drawText(sanitizeWinAnsi(this.branding.entityName).slice(0, 26), { x: boxX + 8, y: PAGE_H - 33, size: 9, font: this.fontBold, color: white });
        if (this.branding.subtitle) p.drawText(sanitizeWinAnsi(this.branding.subtitle).slice(0, 30), { x: boxX + 8, y: PAGE_H - 48, size: 7.5, font: this.fontRegular, color: white });
      } else {
        p.drawText(sanitizeWinAnsi('DATERRA Smart'), { x: PAGE_W - MARGIN_X - 78, y: PAGE_H - 40, size: 9.5, font: this.fontBold, color: white });
      }
      this.y = PAGE_H - 94;
    } else {
      p.drawRectangle({ x: 0, y: PAGE_H - 32, width: PAGE_W, height: 32, color: primary });
      p.drawRectangle({ x: 0, y: PAGE_H - 34, width: PAGE_W, height: 2, color: accent });
      p.drawText(sanitizeWinAnsi(this.headerTitle), { x: MARGIN_X, y: PAGE_H - 20, size: 9, font: this.fontBold, color: white });
      const rightTag = this.branding.enabled ? this.branding.entityName : 'DATERRA Smart';
      p.drawText(sanitizeWinAnsi(rightTag).slice(0, 28), { x: PAGE_W - MARGIN_X - 130, y: PAGE_H - 20, size: 8, font: this.fontRegular, color: white });
      this.y = PAGE_H - 52;
    }
  }

  ensureSpace(neededHeight: number): void {
    if (this.y - neededHeight < FOOTER_SAFE_Y) this.addPage(false);
  }

  drawSectionTitle(title: string): void {
    this.ensureSpace(34);
    this.page.drawRectangle({ x: MARGIN_X, y: this.y - 4, width: CONTENT_W, height: 17, color: this.palette.lightBg });
    this.page.drawRectangle({ x: MARGIN_X, y: this.y - 4, width: 3.5, height: 17, color: this.palette.primary });
    this.page.drawText(sanitizeWinAnsi(title), { x: MARGIN_X + 9, y: this.y + 1, size: 9.5, font: this.fontBold, color: this.palette.primary });
    this.y -= 21;
  }

  drawSubTitle(title: string): void {
    this.ensureSpace(22);
    this.page.drawText(sanitizeWinAnsi(title), { x: MARGIN_X, y: this.y, size: 8.5, font: this.fontBold, color: this.palette.primary });
    this.y -= 13;
  }

  drawTwoColRow(lLabel: string, lVal: string, rLabel: string, rVal: string): void {
    this.ensureSpace(15);
    const half = CONTENT_W / 2 - 3;
    this.page.drawText(sanitizeWinAnsi(`${lLabel}:`), { x: MARGIN_X, y: this.y, size: 7.8, font: this.fontBold, color: this.palette.muted });
    this.page.drawText(sanitizeWinAnsi(lVal).slice(0, 38), { x: MARGIN_X + 108, y: this.y, size: 7.8, font: this.fontRegular, color: this.palette.text });
    this.page.drawText(sanitizeWinAnsi(`${rLabel}:`), { x: MARGIN_X + half + 6, y: this.y, size: 7.8, font: this.fontBold, color: this.palette.muted });
    this.page.drawText(sanitizeWinAnsi(rVal).slice(0, 38), { x: MARGIN_X + half + 114, y: this.y, size: 7.8, font: this.fontRegular, color: this.palette.text });
    this.y -= 13;
  }

  drawFullRow(label: string, val: string): void {
    const lines = wrapText(val, 82);
    this.ensureSpace(lines.length * 10.5 + 5);
    this.page.drawText(sanitizeWinAnsi(`${label}:`), { x: MARGIN_X, y: this.y, size: 7.8, font: this.fontBold, color: this.palette.muted });
    lines.forEach((line, i) => {
      this.page.drawText(line, { x: MARGIN_X + 108, y: this.y - i * 10.5, size: 7.8, font: this.fontRegular, color: this.palette.text });
    });
    this.y -= lines.length * 10.5 + 3;
  }

  drawBanner(text: string, variant: 'critical' | 'warning' | 'ok'): void {
    const lines = wrapText(text, 94);
    const boxH = lines.length * 10.5 + 8;
    this.ensureSpace(boxH + 4);
    const bg = variant === 'critical' ? this.palette.alertBg : variant === 'warning' ? this.palette.warnBg : this.palette.okBg;
    const fg = variant === 'critical' ? this.palette.alertText : variant === 'warning' ? this.palette.warnText : this.palette.okText;
    this.page.drawRectangle({ x: MARGIN_X, y: this.y - boxH + 10, width: CONTENT_W, height: boxH, color: bg, borderColor: fg, borderWidth: 0.7 });
    lines.forEach((line, i) => {
      this.page.drawText(line, { x: MARGIN_X + 7, y: this.y - 1 - i * 10.5, size: 7.8, font: this.fontBold, color: fg });
    });
    this.y -= boxH + 4;
  }

  drawZebraTable(columns: TableColumn[], rows: Array<{ cells: string[]; highlight?: boolean }>): void {
    const drawHeader = () => {
      this.ensureSpace(26);
      this.page.drawRectangle({ x: MARGIN_X, y: this.y - 4, width: CONTENT_W, height: 15, color: this.palette.primary });
      let x = MARGIN_X + 4;
      for (const col of columns) {
        this.page.drawText(sanitizeWinAnsi(col.label), { x, y: this.y, size: 7.3, font: this.fontBold, color: this.palette.white });
        x += col.width;
      }
      this.y -= 15.5;
    };
    drawHeader();
    rows.forEach((row, idx) => {
      if (this.y - 13.5 < FOOTER_SAFE_Y) { this.addPage(false); drawHeader(); }
      const bg = row.highlight ? this.palette.alertBg : idx % 2 === 1 ? this.palette.zebraBg : null;
      if (bg) this.page.drawRectangle({ x: MARGIN_X, y: this.y - 3, width: CONTENT_W, height: 13, color: bg });
      let x = MARGIN_X + 4;
      columns.forEach((col, ci) => {
        const val = sanitizeWinAnsi(row.cells[ci] ?? '-').slice(0, Math.max(8, Math.floor(col.width / 4.2)));
        this.page.drawText(val, { x, y: this.y, size: 7.3, font: row.highlight ? this.fontBold : this.fontRegular, color: row.highlight ? this.palette.alertText : this.palette.text });
        x += col.width;
      });
      this.y -= 13;
    });
    this.y -= 4;
  }

  applyFooters(): void {
    const total = this.pages.length;
    const gray = this.palette.footerGray;
    this.pages.forEach((p, idx) => {
      p.drawLine({ start: { x: MARGIN_X, y: 36 }, end: { x: PAGE_W - MARGIN_X, y: 36 }, thickness: 0.5, color: this.palette.border });
      p.drawText(sanitizeWinAnsi('DATERRA Smart (https://smart.daterra.com.pt) | DATERRA (https://daterra.com.pt)'), {
        x: MARGIN_X, y: 23, size: 7.2, font: this.fontRegular, color: gray
      });
      p.drawText(sanitizeWinAnsi(`Ref.: ${this.reportId} | Página ${idx + 1} de ${total}`), {
        x: PAGE_W - MARGIN_X - 165, y: 23, size: 7.2, font: this.fontRegular, color: gray
      });
    });
  }
}
