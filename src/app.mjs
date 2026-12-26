// Claim1500 main client controller — 100% offline, zero fetch/XHR, zero cookies.

import { parseX12837PFile } from './x12-837p-parser.mjs';
import { validateBatchSnip } from './snip-validator.mjs';
import { parseOffsetMm, MIN_OFFSET_MM, MAX_OFFSET_MM } from './cms1500-layout.mjs';
import { buildClaimsPdf, buildCalibrationPdf } from './pdf-writer.mjs';
import { buildSplit837, buildAuditCsv } from './exporters.mjs';
import { SYNTHETIC_837_SAMPLES } from './samples.mjs';
import {
  esc,
  renderAlertsHtml,
  renderSummaryHeaderHtml,
  renderPreviewPanelHtml,
  renderSnipPanelHtml,
  renderClaimsTableHtml
} from './ui-render.mjs';

const cfg = window.CLAIM1500_CHECKOUT_CONFIG || {
  launchPhase: 'free_preview',
  supportEmail: 'support@deepfundai.com',
  plannedLifetimePricing: { soloLifetimeUsd: 29.0, clinicLifetimeUsd: 39.0, checkoutEnabled: false },
  legalDisclaimer: '100% Client-Side Generic X12 837P Format Converter · Zero Upload · Not a HIPAA Business Associate / No BAA, Clearinghouse Submission, or Medical/Legal Advice.'
};

const state = {
  files: [],
  batch: null,
  activeTab: 'preview',
  pdfMode: 'full',
  offsetXmm: 0.0,
  offsetYmm: 0.0,
  selectedClaimIdx: 0,
  selectedPageIdx: 0
};

const dom = {
  dropZone: document.getElementById('dropZone'),
  fileInput: document.getElementById('fileInput'),
  browseBtn: document.getElementById('browseBtn'),
  clearBtn: document.getElementById('clearBtn'),
  sampleButtons: document.getElementById('sampleButtons'),
  loadAllSamplesBtn: document.getElementById('loadAllSamplesBtn'),
  fileChips: document.getElementById('fileChips'),
  alertsContainer: document.getElementById('alertsContainer'),
  emptyState: document.getElementById('emptyState'),
  summarySection: document.getElementById('summarySection'),
  summaryBanner: document.getElementById('summaryBanner'),
  kpiGrid: document.getElementById('kpiGrid'),
  workbenchSection: document.getElementById('workbenchSection'),
  panelPreview: document.getElementById('panelPreview'),
  panelSnip: document.getElementById('panelSnip'),
  panelClaims: document.getElementById('panelClaims'),
  modeFullBtn: document.getElementById('modeFullBtn'),
  modeOverlayBtn: document.getElementById('modeOverlayBtn'),
  offsetXInput: document.getElementById('offsetXInput'),
  offsetYInput: document.getElementById('offsetYInput'),
  offsetResetBtn: document.getElementById('offsetResetBtn'),
  exportBatchPdfBtn: document.getElementById('exportBatchPdfBtn'),
  exportCalibPdfBtn: document.getElementById('exportCalibPdfBtn'),
  exportClean837Btn: document.getElementById('exportClean837Btn'),
  exportCsvBtn: document.getElementById('exportCsvBtn'),
  offlineProofBtn: document.getElementById('offlineProofBtn'),
  pricingBtn: document.getElementById('pricingBtn'),
  offlineModal: document.getElementById('offlineModal'),
  offlineModalBody: document.getElementById('offlineModalBody'),
  pricingModal: document.getElementById('pricingModal'),
  pricingModalBody: document.getElementById('pricingModalBody'),
  tabButtons: Array.from(document.querySelectorAll('.tab-btn'))
};

function downloadBlob(data, fileName, mime) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function syncControlsUi() {
  dom.modeFullBtn.classList.toggle('is-active', state.pdfMode === 'full');
  dom.modeFullBtn.setAttribute('aria-pressed', String(state.pdfMode === 'full'));
  dom.modeOverlayBtn.classList.toggle('is-active', state.pdfMode === 'overlay');
  dom.modeOverlayBtn.setAttribute('aria-pressed', String(state.pdfMode === 'overlay'));
  dom.offsetXInput.value = state.offsetXmm.toFixed(1);
  dom.offsetYInput.value = state.offsetYmm.toFixed(1);
}

function renderPreviewOnly() {
  if (!state.batch || !state.batch.claims.length) return;
  dom.panelPreview.innerHTML = renderPreviewPanelHtml(state.batch, state);
  const sel = document.getElementById('claimSelect');
  if (sel) {
    sel.addEventListener('change', () => {
      state.selectedClaimIdx = Number(sel.value) || 0;
      state.selectedPageIdx = 0;
      renderPreviewOnly();
    });
  }
  const singlePdfBtn = document.getElementById('downloadSinglePdfBtn');
  if (singlePdfBtn) {
    singlePdfBtn.addEventListener('click', () => {
      const c = state.batch.claims[state.selectedClaimIdx];
      if (!c) return;
      const pdf = buildClaimsPdf([c], { mode: state.pdfMode, offsetXmm: state.offsetXmm, offsetYmm: state.offsetYmm });
      downloadBlob(pdf, `cms1500-${c.claimControl}-${state.pdfMode}.pdf`, 'application/pdf');
    });
  }
  const single837Btn = document.getElementById('downloadSingle837Btn');
  if (single837Btn) {
    single837Btn.addEventListener('click', () => {
      const c = state.batch.claims[state.selectedClaimIdx];
      if (!c) return;
      downloadBlob(buildSplit837([c]), `split-${c.claimControl}.837`, 'text/plain;charset=utf-8');
    });
  }
}

function recomputeAndRender() {
  state.batch = validateBatchSnip(state.files.map((f) => f.parsed));
  if (state.selectedClaimIdx >= state.batch.claims.length) {
    state.selectedClaimIdx = 0;
    state.selectedPageIdx = 0;
  }

  dom.fileChips.hidden = state.files.length === 0;
  dom.fileChips.innerHTML = state.files.map((f, i) => `
    <span class="file-chip">
      <span class="file-chip-name" title="${esc(f.name)}">${esc(f.name)}</span>
      <button class="file-chip-remove" data-remove-idx="${i}" type="button" aria-label="Remove ${esc(f.name)}">&times;</button>
    </span>`).join('');

  const alertsHtml = renderAlertsHtml(state.batch);
  dom.alertsContainer.hidden = !alertsHtml;
  dom.alertsContainer.innerHTML = alertsHtml;

  const hasClaims = state.batch.claims.length > 0;
  dom.emptyState.hidden = state.files.length > 0;
  dom.summarySection.hidden = !hasClaims;
  dom.workbenchSection.hidden = !hasClaims;
  if (!hasClaims) return;

  const { statusClass, bannerHtml, kpiHtml } = renderSummaryHeaderHtml(state.batch);
  dom.summaryBanner.className = `reconcile-banner ${statusClass}`;
  dom.summaryBanner.innerHTML = bannerHtml;
  dom.kpiGrid.innerHTML = kpiHtml;
  dom.exportClean837Btn.disabled = state.batch.totals.passedClaims === 0;

  syncControlsUi();
  renderPreviewOnly();
  dom.panelSnip.innerHTML = renderSnipPanelHtml(state.batch);
  dom.panelClaims.innerHTML = renderClaimsTableHtml(state.batch);
}

function setTab(tabName) {
  state.activeTab = tabName;
  for (const btn of dom.tabButtons) {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }
  dom.panelPreview.hidden = tabName !== 'preview';
  dom.panelSnip.hidden = tabName !== 'snip';
  dom.panelClaims.hidden = tabName !== 'claims';
}

function loadEntries(entries, { replace = true } = {}) {
  const next = entries.map((e) => ({ name: e.name, parsed: parseX12837PFile(e.text, e.name) }));
  state.files = replace ? next : [...state.files, ...next];
  state.selectedClaimIdx = 0;
  state.selectedPageIdx = 0;
  recomputeAndRender();
}

async function handleFileList(fileList) {
  const arr = Array.from(fileList || []);
  if (!arr.length) return;
  const loaded = [];
  for (const file of arr) loaded.push({ name: file.name, text: await file.text() });
  loadEntries(loaded, { replace: false });
}

function renderModals() {
  const extScripts = Array.from(document.scripts).filter((s) => s.src && !s.src.startsWith(location.origin)).length;
  dom.offlineModalBody.innerHTML = `
    <p><strong>Claim1500 enforces <code>connect-src 'none'</code> in both HTTP <code>_headers</code> and HTML CSP meta.</strong></p>
    <ul class="proof-list">
      <li>Outbound network calls (<code>fetch</code>, <code>XHR</code>, <code>WebSocket</code>, <code>sendBeacon</code>): <strong>Blocked by browser CSP</strong>.</li>
      <li>Active cookies: <strong>${document.cookie ? 'Present' : '0 bytes (None)'}</strong> · External CDN scripts: <strong>${extScripts}</strong>.</li>
      <li>Verify locally: open Browser DevTools &rarr; <strong>Network</strong> tab (or turn off Wi-Fi) and drop any <code>.837</code> file. PDF generation runs 100% inside browser RAM.</li>
    </ul>
    <p class="legal-line">${esc(cfg.legalDisclaimer)}</p>`;

  const p = cfg.plannedLifetimePricing;
  dom.pricingModalBody.innerHTML = `
    <p><strong>Claim1500 Free Preview:</strong> Full offline 837P parsing, Mode A red-form overlay PDF, Mode B full digital PDF, millimeter printer calibration, and SNIP pre-checks are open now at $0. One-time lifetime license checkout is opening soon.</p>
    <div class="plan-grid">
      <div class="plan-box">
        <strong>Solo Lifetime</strong>
        <div class="plan-price">$${p.soloLifetimeUsd.toFixed(2)}</div>
        <span class="sub-note">One-time payment · No subscription</span>
        <ul class="plan-list">
          <li>Unlimited offline 837P &rarr; CMS-1500 PDFs</li>
          <li>Mode A red-form overlay + Mode B full form</li>
          <li>Millimeter X/Y calibration &amp; SNIP scrubber</li>
        </ul>
      </div>
      <div class="plan-box is-featured">
        <strong>Clinic Lifetime</strong>
        <div class="plan-price">$${p.clinicLifetimeUsd.toFixed(2)}</div>
        <span class="sub-note">One-time payment · Multi-workstation</span>
        <ul class="plan-list">
          <li>Batch multi-file 837P conversion &amp; splitting</li>
          <li>Clean-claim .837 splitter &amp; Audit CSV</li>
          <li>Multi-desk clinic workstation license</li>
        </ul>
      </div>
    </div>
    <button class="btn-primary" type="button" disabled>Free Preview Open Now · One-Time Lifetime Checkout Opening Soon</button>
    <p class="sub-note">${esc(p.competitorAnchorNote || '')} Support: ${esc(cfg.supportEmail)}</p>`;
}

function adjustOffset(axis, delta) {
  const cur = axis === 'x' ? state.offsetXmm : state.offsetYmm;
  const next = Math.max(MIN_OFFSET_MM, Math.min(MAX_OFFSET_MM, Math.round((cur + delta) * 2) / 2));
  if (axis === 'x') state.offsetXmm = next;
  else state.offsetYmm = next;
  syncControlsUi();
  renderPreviewOnly();
}

function init() {
  dom.sampleButtons.innerHTML = SYNTHETIC_837_SAMPLES.map((s) =>
    `<button class="btn-sample" data-sample-id="${esc(s.id)}" type="button" title="${esc(s.summary)}">${esc(s.shortLabel)}</button>`
  ).join('');

  dom.sampleButtons.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sample-id]');
    if (!btn) return;
    const sample = SYNTHETIC_837_SAMPLES.find((s) => s.id === btn.dataset.sampleId);
    if (!sample) return;
    loadEntries([{ name: sample.fileName, text: sample.content }], { replace: true });
    setTab(sample.id === 'snip-errors-batch' ? 'snip' : 'preview');
  });

  dom.loadAllSamplesBtn.addEventListener('click', () => {
    loadEntries(SYNTHETIC_837_SAMPLES.map((s) => ({ name: s.fileName, text: s.content })), { replace: true });
    setTab('claims');
  });

  dom.browseBtn.addEventListener('click', () => dom.fileInput.click());
  dom.fileInput.addEventListener('change', () => { handleFileList(dom.fileInput.files); dom.fileInput.value = ''; });
  dom.clearBtn.addEventListener('click', () => { state.files = []; recomputeAndRender(); });

  dom.fileChips.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-idx]');
    if (!btn) return;
    const idx = Number(btn.dataset.removeIdx);
    if (Number.isInteger(idx) && idx >= 0 && idx < state.files.length) { state.files.splice(idx, 1); recomputeAndRender(); }
  });

  dom.dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dom.dropZone.classList.add('is-dragover'); });
  dom.dropZone.addEventListener('dragleave', () => dom.dropZone.classList.remove('is-dragover'));
  dom.dropZone.addEventListener('drop', (e) => { e.preventDefault(); dom.dropZone.classList.remove('is-dragover'); handleFileList(e.dataTransfer?.files); });

  for (const btn of dom.tabButtons) btn.addEventListener('click', () => setTab(btn.dataset.tab));

  dom.modeFullBtn.addEventListener('click', () => { state.pdfMode = 'full'; syncControlsUi(); renderPreviewOnly(); });
  dom.modeOverlayBtn.addEventListener('click', () => { state.pdfMode = 'overlay'; syncControlsUi(); renderPreviewOnly(); });
  document.querySelectorAll('[data-offset-step]').forEach((btn) => {
    btn.addEventListener('click', () => adjustOffset(btn.dataset.axis, Number(btn.dataset.offsetStep)));
  });
  dom.offsetXInput.addEventListener('change', () => { const v = parseOffsetMm(dom.offsetXInput.value); if (Number.isFinite(v)) state.offsetXmm = v; syncControlsUi(); renderPreviewOnly(); });
  dom.offsetYInput.addEventListener('change', () => { const v = parseOffsetMm(dom.offsetYInput.value); if (Number.isFinite(v)) state.offsetYmm = v; syncControlsUi(); renderPreviewOnly(); });
  dom.offsetResetBtn.addEventListener('click', () => { state.offsetXmm = 0; state.offsetYmm = 0; syncControlsUi(); renderPreviewOnly(); });

  dom.panelPreview.addEventListener('click', (e) => {
    const pgBtn = e.target.closest('[data-page-idx]');
    if (!pgBtn) return;
    state.selectedPageIdx = Number(pgBtn.dataset.pageIdx) || 0;
    renderPreviewOnly();
  });

  dom.panelClaims.addEventListener('click', (e) => {
    const prevBtn = e.target.closest('.preview-claim-btn');
    if (prevBtn) { state.selectedClaimIdx = Number(prevBtn.dataset.claimIdx) || 0; state.selectedPageIdx = 0; setTab('preview'); renderPreviewOnly(); return; }
    const splitBtn = e.target.closest('.split-claim-btn');
    if (splitBtn) { const c = state.batch?.claims[Number(splitBtn.dataset.claimIdx)]; if (c) downloadBlob(buildSplit837([c]), `split-${c.claimControl}.837`, 'text/plain;charset=utf-8'); }
  });

  dom.exportBatchPdfBtn.addEventListener('click', () => {
    if (!state.batch?.claims.length) return;
    const pdf = buildClaimsPdf(state.batch.claims, { mode: state.pdfMode, offsetXmm: state.offsetXmm, offsetYmm: state.offsetYmm });
    downloadBlob(pdf, `claim1500-batch-${state.pdfMode}.pdf`, 'application/pdf');
  });
  dom.exportCalibPdfBtn.addEventListener('click', () => {
    const pdf = buildCalibrationPdf({ offsetXmm: state.offsetXmm, offsetYmm: state.offsetYmm });
    downloadBlob(pdf, 'claim1500-alignment-calibration.pdf', 'application/pdf');
  });
  dom.exportClean837Btn.addEventListener('click', () => {
    const clean = (state.batch?.claims || []).filter((c) => c.snip.pass);
    if (!clean.length) return;
    downloadBlob(buildSplit837(clean), 'claim1500-clean-claims.837', 'text/plain;charset=utf-8');
  });
  dom.exportCsvBtn.addEventListener('click', () => {
    if (!state.batch?.claims.length) return;
    downloadBlob(buildAuditCsv(state.batch.claims), 'claim1500-claim-line-audit.csv', 'text/csv;charset=utf-8');
  });

  dom.offlineProofBtn.addEventListener('click', () => { renderModals(); dom.offlineModal.hidden = false; });
  dom.pricingBtn.addEventListener('click', () => { renderModals(); dom.pricingModal.hidden = false; });
  for (const modal of [dom.offlineModal, dom.pricingModal]) {
    modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) modal.hidden = true; });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { dom.offlineModal.hidden = true; dom.pricingModal.hidden = true; } });

  // Memory-only URL deep-links (?sample= / ?mode= / ?tab=)
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  if (modeParam === 'overlay' || modeParam === 'full') state.pdfMode = modeParam;
  const sampleParam = params.get('sample');
  if (sampleParam === 'all') {
    loadEntries(SYNTHETIC_837_SAMPLES.map((s) => ({ name: s.fileName, text: s.content })), { replace: true });
  } else {
    const matched = SYNTHETIC_837_SAMPLES.find((s) => s.id === sampleParam) || SYNTHETIC_837_SAMPLES[0];
    loadEntries([{ name: matched.fileName, text: matched.content }], { replace: true });
  }
  const tabParam = params.get('tab');
  if (tabParam === 'preview' || tabParam === 'snip' || tabParam === 'claims') setTab(tabParam);
  else if (sampleParam === 'snip-errors-batch') setTab('snip');
}

init();
