// Live responsive SVG preview of NUCC CMS-1500 (02/12) sharing exact 612x792 pt coordinates with pdf-writer.mjs.

import { PAGE_WIDTH_PT, PAGE_HEIGHT_PT, PT_PER_MM, buildPageDataItems } from './cms1500-layout.mjs';
import { FORM_LINES, FORM_LABELS, DX_SLOT_LABELS } from './cms1500-form-grid.mjs';

function escSvg(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderCms1500Svg(page, { mode = 'full', offsetXmm = 0, offsetYmm = 0 } = {}) {
  const dx = offsetXmm * PT_PER_MM;
  const dy = offsetYmm * PT_PER_MM;
  const parts = [];
  parts.push(
    `<svg class="cms-svg" viewBox="0 0 ${PAGE_WIDTH_PT} ${PAGE_HEIGHT_PT}" role="img" aria-label="CMS-1500 Page ${page.pageNumber} of ${page.totalPages} Preview">`
  );
  parts.push(`<rect x="0" y="0" width="${PAGE_WIDTH_PT}" height="${PAGE_HEIGHT_PT}" fill="#ffffff"/>`);

  // In Overlay mode, render subtle dashed guide lines on screen (never printed to PDF) so billers see alignment.
  const strokeColor = mode === 'full' ? '#c62828' : '#f1b5b5';
  const strokeDash = mode === 'full' ? '' : ' stroke-dasharray="3 3"';
  const labelOpacity = mode === 'full' ? '1' : '0.35';

  parts.push(`<g stroke="${strokeColor}" stroke-width="0.7"${strokeDash}>`);
  for (const [x1, y1, x2, y2] of FORM_LINES) {
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
  }
  parts.push('</g>');

  parts.push(`<g fill="${strokeColor}" opacity="${labelOpacity}" font-family="Helvetica, Arial, sans-serif">`);
  for (const lbl of FORM_LABELS) {
    const wt = lbl.bold ? ' font-weight="700"' : '';
    parts.push(`<text x="${lbl.x}" y="${lbl.y}" font-size="${lbl.size}"${wt}>${escSvg(lbl.text)}</text>`);
  }
  for (const slot of DX_SLOT_LABELS) {
    parts.push(`<text x="${slot.x}" y="${slot.y}" font-size="6.5" font-weight="700">${escSvg(slot.t)}</text>`);
  }
  parts.push('</g>');

  // Printed pure-black data layer translated by exact millimeter offset
  parts.push(`<g transform="translate(${dx.toFixed(2)}, ${dy.toFixed(2)})" fill="#0f172a" font-family="ui-monospace, Consolas, Courier, monospace">`);
  for (const item of buildPageDataItems(page)) {
    const wt = item.bold ? ' font-weight="700"' : '';
    parts.push(`<text x="${item.x}" y="${item.y}" font-size="${item.size}"${wt} xml:space="preserve">${escSvg(item.text)}</text>`);
  }
  parts.push('</g>');

  parts.push('</svg>');
  return parts.join('');
}
