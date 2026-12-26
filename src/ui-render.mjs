// Pure HTML renderers for Claim1500 KPIs, Claims table, SNIP scrubber queue, and live SVG preview bar.

import { formatUsd, formatIsoDate } from './cents.mjs';
import { fullName } from './x12-837p-helpers.mjs';
import { paginateClaim } from './cms1500-layout.mjs';
import { renderCms1500Svg } from './svg-preview.mjs';

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderAlertsHtml(batch) {
  return (batch.allWarnings || []).map((w) =>
    `<div class="alert-card"><strong>Parser Notice (${esc(w.code)}) — ${esc(w.fileName)}</strong>${esc(w.message)}</div>`
  ).join('');
}

export function renderSummaryHeaderHtml(batch) {
  const t = batch.totals;
  const allClean = t.claimCount > 0 && t.totalErrors === 0;
  const statusClass = allClean ? 'is-matched' : 'is-variance';
  const statusText = allClean
    ? `SNIP LEVEL 1–3 PRE-CHECK PASSED (${t.claimCount} Claim${t.claimCount > 1 ? 's' : ''}, ${t.totalPages} CMS-1500 Page${t.totalPages > 1 ? 's' : ''})`
    : `SNIP PRE-CHECK FLAGGED ${t.totalErrors} ERROR(S) ACROSS ${t.failedClaims} CLAIM(S)`;
  const formula = `Total Billed ${formatUsd(t.totalBilledCents)} · ${t.serviceLineCount} SV1 Line(s) · ${t.passedClaims}/${t.claimCount} Clean Claim(s) Ready to Split`;

  const bannerHtml = `
    <div class="reconcile-status">${esc(statusText)}</div>
    <div class="reconcile-formula">${esc(formula)}</div>`;

  const kpiHtml = `
    <div class="kpi-card">
      <div class="kpi-label">Total Billed (CLM02)</div>
      <div class="kpi-value">${esc(formatUsd(t.totalBilledCents))}</div>
      <div class="kpi-sub">${t.claimCount} claim(s) · ${t.serviceLineCount} SV1 line(s)</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">CMS-1500 Pages</div>
      <div class="kpi-value">${t.totalPages}</div>
      <div class="kpi-sub">Auto-paginated (&gt;6 lines &rarr; continuation)</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">SNIP Level 1–3 Errors</div>
      <div class="kpi-value ${t.totalErrors === 0 ? 'is-good' : 'is-warn'}">${t.totalErrors}</div>
      <div class="kpi-sub">${t.totalWarnings} warning(s) · 80840 Luhn &amp; balance</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Clean Claims</div>
      <div class="kpi-value is-good">${t.passedClaims} / ${t.claimCount}</div>
      <div class="kpi-sub">Ready for PDF &amp; split .837 export</div>
    </div>`;

  return { statusClass, bannerHtml, kpiHtml };
}

export function renderPreviewPanelHtml(batch, { selectedClaimIdx, selectedPageIdx, pdfMode, offsetXmm, offsetYmm }) {
  if (!batch.claims.length) return '<p class="empty-note">No claims loaded.</p>';
  const cIdx = Math.min(selectedClaimIdx, batch.claims.length - 1);
  const claim = batch.claims[cIdx];
  const pages = paginateClaim(claim);
  const pIdx = Math.min(selectedPageIdx, pages.length - 1);
  const page = pages[pIdx];

  const claimOptions = batch.claims.map((c, i) =>
    `<option value="${i}" ${i === cIdx ? 'selected' : ''}>${esc(c.claimControl)} — ${esc(fullName(c.patient))} (${c.services.length} lines, ${c.pageCount}p)${c.snip.pass ? '' : ' [ERR]'}</option>`
  ).join('');

  const pageBtns = pages.map((pg, i) =>
    `<button class="btn-mini ${i === pIdx ? 'is-active-page' : ''}" data-page-idx="${i}" type="button">Page ${pg.pageNumber} of ${pg.totalPages}</button>`
  ).join('');

  const svg = renderCms1500Svg(page, { mode: pdfMode, offsetXmm, offsetYmm });

  return `
    <div class="preview-toolbar">
      <div class="preview-select-group">
        <label class="field-label" for="claimSelect">Active Claim</label>
        <select id="claimSelect" class="select-input">${claimOptions}</select>
      </div>
      <div class="preview-pages-group">${pageBtns}</div>
      <div class="preview-actions-group">
        <button class="btn-mini" id="downloadSinglePdfBtn" type="button">Download This Claim PDF</button>
        <button class="btn-mini" id="downloadSingle837Btn" type="button">Split This Claim (.837)</button>
      </div>
    </div>
    <div class="preview-meta-bar">
      <span class="pill ${claim.snip.pass ? 'pill-good' : 'pill-action'}">${claim.snip.pass ? 'SNIP PASS' : `${claim.snip.errorCount} SNIP Error(s)`}</span>
      <span>Mode: <strong>${pdfMode === 'overlay' ? 'Mode A · Pre-Printed Red Dropout Overlay (Data Only)' : 'Mode B · Full Digital Form + Data'}</strong></span>
      <span>Offset: <code>X ${offsetXmm >= 0 ? '+' : ''}${offsetXmm.toFixed(1)}mm</code> / <code>Y ${offsetYmm >= 0 ? '+' : ''}${offsetYmm.toFixed(1)}mm</code></span>
    </div>
    <div class="svg-stage">${svg}</div>`;
}

export function renderSnipPanelHtml(batch) {
  const issues = batch.allIssues;
  const rows = issues.map((it) => {
    const pillCls = it.severity === 'error' ? 'pill-action' : (it.severity === 'warning' ? 'pill-amber' : 'pill-pr');
    return `
      <tr>
        <td class="cell-primary" data-label="Claim"><strong>${esc(it.claimControl || '—')}</strong><span class="sub-note">${esc(it.fileName)}</span></td>
        <td class="cell-status" data-label="Severity"><span class="pill ${pillCls}">${esc(it.severity.toUpperCase())}</span><span class="sub-note">${esc(it.snipLevel)}</span></td>
        <td class="cell-code" data-label="Rule &amp; Field"><code>${esc(it.code)}</code><span class="sub-note">${esc(it.field)}</span></td>
        <td class="cell-detail" data-label="Finding &amp; Fix"><strong>${esc(it.message)}</strong><span class="sub-note">Fix: ${esc(it.action)}</span></td>
      </tr>`;
  }).join('');

  return `
    <div class="table-scroll">
      <table class="data-table table-snip">
        <thead>
          <tr><th>Claim</th><th>Severity</th><th>Rule &amp; Field</th><th>SNIP Finding &amp; Remediation</th></tr>
        </thead>
        <tbody>${rows || '<tr class="empty-row"><td colspan="4">Zero SNIP errors or warnings — every claim passed NPI 80840 Luhn, CLM02/SV102 balance, and diagnosis pointer checks.</td></tr>'}</tbody>
      </table>
    </div>`;
}

export function renderClaimsTableHtml(batch) {
  const rows = batch.claims.map((c, idx) => {
    const cpts = c.services.map((s) => s.procedureCode).join(', ') || '—';
    const firstDos = c.services[0]?.serviceFrom ? formatIsoDate(c.services[0].serviceFrom) : '—';
    return `
      <tr>
        <td class="cell-primary" data-label="Claim Control #"><strong>${esc(c.claimControl)}</strong><span class="sub-note">${esc(c.payer.lastOrOrg)} · DOS ${esc(firstDos)}</span></td>
        <td class="cell-meta" data-label="Patient &amp; Billing NPI">${esc(fullName(c.patient))}<span class="sub-note">Billing NPI: ${esc(c.billingProvider.npi || '—')} · CPT: ${esc(cpts)}</span></td>
        <td class="cell-status" data-label="SNIP Status"><span class="pill ${c.snip.pass ? 'pill-good' : 'pill-action'}">${c.snip.pass ? 'SNIP PASS' : `${c.snip.errorCount} Error(s)`}</span><span class="sub-note">${c.services.length} line(s) · ${c.pageCount} page(s)</span></td>
        <td class="num cell-metric" data-label="CLM02 Billed"><strong>${esc(formatUsd(c.billedCents))}</strong></td>
        <td class="num cell-metric" data-label="Sum(SV102)">${esc(formatUsd(c.snip.sumLinesCents))}</td>
        <td class="cell-action" data-label="Actions">
          <div class="row-actions">
            <button class="btn-mini preview-claim-btn" data-claim-idx="${idx}" type="button">Preview</button>
            <button class="btn-mini split-claim-btn" data-claim-idx="${idx}" type="button">Split .837</button>
          </div>
        </td>
      </tr>`;
  }).join('');

  return `
    <div class="table-scroll">
      <table class="data-table table-claims">
        <thead>
          <tr><th>Claim Control #</th><th>Patient &amp; Billing NPI</th><th>SNIP &amp; Pages</th><th class="num">CLM02 Billed</th><th class="num">Sum(SV102)</th><th>Actions</th></tr>
        </thead>
        <tbody>${rows || '<tr class="empty-row"><td colspan="6">No claims loaded.</td></tr>'}</tbody>
      </table>
    </div>`;
}
