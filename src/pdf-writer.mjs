// Zero-dependency pure JS %PDF-1.4 vector generator for NUCC CMS-1500 (02/12) & alignment calibration sheets.

import {
  PAGE_WIDTH_PT,
  PAGE_HEIGHT_PT,
  PT_PER_MM,
  paginateClaim,
  buildPageDataItems
} from './cms1500-layout.mjs';
import { FORM_LINES, FORM_LABELS, DX_SLOT_LABELS } from './cms1500-form-grid.mjs';

function pdfEsc(str) {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function fmt(n) {
  return Number(n).toFixed(2);
}

function yPdf(yTop, dyPt) {
  return PAGE_HEIGHT_PT - yTop + dyPt;
}

function drawLineCmd(x1, y1Top, x2, y2Top, dxPt, dyPt) {
  return `${fmt(x1 + dxPt)} ${fmt(yPdf(y1Top, dyPt))} m ${fmt(x2 + dxPt)} ${fmt(yPdf(y2Top, dyPt))} l S`;
}

function drawTextCmd(fontRef, size, x, yTop, text, dxPt, dyPt) {
  return `BT /${fontRef} ${fmt(size)} Tf 1 0 0 1 ${fmt(x + dxPt)} ${fmt(yPdf(yTop, dyPt))} Tm (${pdfEsc(text)}) Tj ET`;
}

function assemblePdf(pageStreams) {
  const objects = [];
  const addObj = (body) => { objects.push(body); return objects.length; };

  const fCour = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');
  const fCourB = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>');
  const fHelv = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fHelvB = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const fontRes = `<< /F1 ${fCour} 0 R /F2 ${fCourB} 0 R /F3 ${fHelv} 0 R /F4 ${fHelvB} 0 R >>`;

  const pagesObjNum = objects.length + 1;
  objects.push(''); // placeholder for /Pages

  const pageIds = [];
  for (const stream of pageStreams) {
    const byteLen = new TextEncoder().encode(stream).length;
    const contentId = addObj(`<< /Length ${byteLen} >>\nstream\n${stream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesObjNum} 0 R /MediaBox [0 0 ${PAGE_WIDTH_PT} ${PAGE_HEIGHT_PT}] /Resources << /Font ${fontRes} >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[pagesObjNum - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesObjNum} 0 R >>`);

  const enc = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const pushStr = (s) => {
    const bytes = enc.encode(s);
    chunks.push(bytes);
    offset += bytes.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const xrefOffsets = [0];
  for (let i = 0; i < objects.length; i += 1) {
    xrefOffsets.push(offset);
    pushStr(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
  }

  const xrefStart = offset;
  pushStr(`xref\n0 ${objects.length + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < xrefOffsets.length; i += 1) {
    pushStr(`${String(xrefOffsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const out = new Uint8Array(offset);
  let cursor = 0;
  for (const ch of chunks) { out.set(ch, cursor); cursor += ch.length; }
  return out;
}

export function buildClaimsPdf(claims, { mode = 'full', offsetXmm = 0, offsetYmm = 0 } = {}) {
  const dxPt = offsetXmm * PT_PER_MM;
  // Positive offsetYmm shifts printed ink downward on paper (negative PDF Y).
  const dyPt = -offsetYmm * PT_PER_MM;
  const streams = [];

  for (const claim of claims) {
    for (const page of paginateClaim(claim)) {
      const cmds = [];
      if (mode === 'full') {
        cmds.push('0.78 0.16 0.16 RG 0.78 0.16 0.16 rg 0.6 w');
        for (const [x1, y1, x2, y2] of FORM_LINES) cmds.push(drawLineCmd(x1, y1, x2, y2, dxPt, dyPt));
        for (const lbl of FORM_LABELS) cmds.push(drawTextCmd(lbl.bold ? 'F4' : 'F3', lbl.size, lbl.x, lbl.y, lbl.text, dxPt, dyPt));
        for (const slot of DX_SLOT_LABELS) cmds.push(drawTextCmd('F4', 6.5, slot.x, slot.y, slot.t, dxPt, dyPt));
      }
      cmds.push('0 0 0 rg');
      for (const item of buildPageDataItems(page)) {
        cmds.push(drawTextCmd(item.bold ? 'F2' : 'F1', item.size, item.x, item.y, item.text, dxPt, dyPt));
      }
      streams.push(cmds.join('\n'));
    }
  }

  return assemblePdf(streams.length ? streams : ['0 0 0 rg']);
}

export function buildCalibrationPdf({ offsetXmm = 0, offsetYmm = 0 } = {}) {
  const dxPt = offsetXmm * PT_PER_MM;
  const dyPt = -offsetYmm * PT_PER_MM;
  const cmds = ['0 0 0 RG 0 0 0 rg 0.75 w'];

  cmds.push(drawTextCmd('F4', 13, 36, 44, 'CLAIM1500 — CMS-1500 (02/12) MILLIMETER PRINTER CALIBRATION SHEET', 0, 0));
  cmds.push(drawTextCmd('F3', 9, 36, 60, `Active Offset: X = ${offsetXmm >= 0 ? '+' : ''}${offsetXmm.toFixed(1)} mm, Y = ${offsetYmm >= 0 ? '+' : ''}${offsetYmm.toFixed(1)} mm | Paper: US Letter 8.5 x 11 in (612 x 792 pt)`, 0, 0));
  cmds.push(drawTextCmd('F3', 8.5, 36, 74, 'PRINT AT 100% / ACTUAL SIZE ONLY (Disable Fit to Page). Hold over blank red CMS-1500 paper to verify box alignment.', 0, 0));

  // Corner 10mm crosshairs (shifted by active offset)
  const arm = 5 * PT_PER_MM;
  const corners = [[54, 114], [558, 114], [54, 738], [558, 738]];
  for (const [cx, cy] of corners) {
    cmds.push(drawLineCmd(cx - arm, cy, cx + arm, cy, dxPt, dyPt));
    cmds.push(drawLineCmd(cx, cy - arm, cx, cy + arm, dxPt, dyPt));
  }

  // Center +-5mm horizontal & vertical millimeter ruler
  const midX = 306;
  const midY = 396;
  const span = 25 * PT_PER_MM;
  cmds.push(drawLineCmd(midX - span, midY, midX + span, midY, dxPt, dyPt));
  cmds.push(drawLineCmd(midX, midY - span, midX, midY + span, dxPt, dyPt));
  for (let mm = -20; mm <= 20; mm += 5) {
    const t = mm % 10 === 0 ? 7 : 4;
    const d = mm * PT_PER_MM;
    cmds.push(drawLineCmd(midX + d, midY - t, midX + d, midY + t, dxPt, dyPt));
    cmds.push(drawLineCmd(midX - t, midY + d, midX + t, midY + d, dxPt, dyPt));
  }
  cmds.push(drawTextCmd('F2', 8, midX + 8, midY - 10, 'CENTER CROSSHAIR (5mm / 10mm TICKS)', dxPt, dyPt));

  // Anchor boxes matching real CMS-1500 Box 1a, Box 24A row 1, and Box 33a NPI
  const anchors = [
    [376, 114, 'BOX 1a ANCHOR [ID-123456789]'],
    [22, 534, 'BOX 24A ROW 1 [12 25 26]'],
    [186, 534, '24D CPT [99214]'],
    [384, 758, 'BOX 33a NPI [1234567893]']
  ];
  for (const [ax, ay, label] of anchors) {
    cmds.push(drawTextCmd('F2', 8.5, ax, ay, label, dxPt, dyPt));
  }

  return assemblePdf([cmds.join('\n')]);
}
