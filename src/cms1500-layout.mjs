// NUCC CMS-1500 (02/12) physical 8.5x11 in (612x792 pt) coordinate SSOT + >6-line auto-pagination.

import { formatCmsDateParts, splitDollarsCents } from './cents.mjs';
import { DIAG_LETTERS, fullName } from './x12-837p-helpers.mjs';

export const PAGE_WIDTH_PT = 612;
export const PAGE_HEIGHT_PT = 792;
export const PT_PER_MM = 72 / 25.4;
export const MIN_OFFSET_MM = -5.0;
export const MAX_OFFSET_MM = 5.0;

export function parseOffsetMm(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return NaN;
  const n = Number(s);
  if (!Number.isFinite(n)) return NaN;
  return Math.max(MIN_OFFSET_MM, Math.min(MAX_OFFSET_MM, Math.round(n * 2) / 2));
}

export function paginateClaim(claim) {
  const lines = claim.services || [];
  const totalPages = Math.max(1, Math.ceil(lines.length / 6));
  const pages = [];
  for (let p = 0; p < totalPages; p += 1) {
    const slice = lines.slice(p * 6, (p + 1) * 6);
    const pageSubtotalCents = slice.reduce((acc, l) => acc + l.chargeCents, 0);
    pages.push({
      claim,
      pageNumber: p + 1,
      totalPages,
      isLastPage: p === totalPages - 1,
      lines: slice,
      pageSubtotalCents
    });
  }
  return pages;
}

function trunc(text, max) {
  const s = String(text ?? '').trim();
  return s.length > max ? s.slice(0, max) : s;
}

function fmtCityStateZip(p) {
  if (!p) return '';
  const tail = [p.state, p.zip].filter(Boolean).join(' ');
  return [p.city, tail].filter(Boolean).join(', ');
}

/**
 * Compute all pure-black data text items for one CMS-1500 page using top-down points (0..612, 0..792).
 * Both the live SVG preview and the vector PDF generator consume this exact list (zero divergence).
 */
export function buildPageDataItems(page) {
  const c = page.claim;
  const items = [];
  const add = (x, y, text, size = 8.5, bold = false) => {
    const clean = String(text ?? '').trim();
    if (clean) items.push({ x, y, text: clean, size, bold });
  };

  // Top-right carrier/payer address block
  add(336, 42, trunc(c.payer.lastOrOrg, 38), 8.5, true);
  add(336, 53, trunc(c.payer.address1, 38), 8);
  add(336, 64, trunc(fmtCityStateZip(c.payer), 38), 8);
  if (c.payer.id) add(336, 75, `PAYER ID: ${trunc(c.payer.id, 20)}`, 7.5);

  // Box 1: Insurance Type X mark
  const insXMap = { MEDICARE: 24, MEDICAID: 74, TRICARE: 124, CHAMPVA: 186, GROUP: 238, FECA: 294, OTHER: 344 };
  add(insXMap[c.subscriberMeta.insuranceType] || 344, 114, 'X', 9, true);
  // Box 1a: Insured's ID Number
  add(376, 114, trunc(c.subscriber.id, 26), 9, true);

  // Box 2: Patient's Name, Box 3: DOB + Sex, Box 4: Insured's Name
  add(24, 138, trunc(fullName(c.patient).toUpperCase(), 34), 8.5);
  const patDob = formatCmsDateParts(c.patient.dob);
  add(232, 138, `${patDob.mm}  ${patDob.dd}  ${patDob.yyyy}`, 8.5);
  if (c.patient.gender === 'M') add(318, 138, 'X', 9, true);
  else if (c.patient.gender === 'F') add(352, 138, 'X', 9, true);
  add(376, 138, trunc(fullName(c.subscriber).toUpperCase(), 32), 8.5);

  // Box 5: Patient Address, Box 6: Relationship, Box 7: Insured Address
  add(24, 162, trunc(c.patient.address1.toUpperCase(), 32), 8);
  add(24, 184, trunc(c.patient.city.toUpperCase(), 22), 8);
  add(178, 184, trunc(c.patient.state.toUpperCase(), 4), 8);
  add(24, 208, trunc(c.patient.zip, 12), 8);

  const relX = c.patientRelCode === '18' ? 250 : c.patientRelCode === '01' ? 286 : c.patientRelCode === '19' ? 316 : 352;
  add(relX, 162, 'X', 9, true);

  add(376, 162, trunc(c.subscriber.address1.toUpperCase(), 32), 8);
  add(376, 184, trunc(c.subscriber.city.toUpperCase(), 22), 8);
  add(528, 184, trunc(c.subscriber.state.toUpperCase(), 4), 8);
  add(376, 208, trunc(c.subscriber.zip, 12), 8);

  // Box 11: Insured Group Number, Box 11a: Insured DOB/Sex, Box 11c: Plan Name
  add(376, 232, trunc(c.subscriberMeta.groupNumber, 28), 8.5);
  const subDob = formatCmsDateParts(c.subscriber.dob);
  add(386, 256, `${subDob.mm}  ${subDob.dd}  ${subDob.yyyy}`, 8.5);
  if (c.subscriber.gender === 'M') add(518, 256, 'X', 9, true);
  else if (c.subscriber.gender === 'F') add(562, 256, 'X', 9, true);
  add(376, 304, trunc(c.subscriberMeta.groupName || c.payer.lastOrOrg, 30), 8);

  // Box 12 & 13: Signature on file
  add(46, 344, c.releaseOfInfo === 'Y' ? 'SIGNATURE ON FILE' : 'NO RELEASE', 8);
  add(426, 344, c.benefitsAssignment === 'Y' ? 'SIGNATURE ON FILE' : '', 8);

  // Box 14: Onset date, Box 19: Claim Note, Box 23: Prior Auth
  const onset = formatCmsDateParts(c.onsetDate);
  if (onset.mm) add(28, 376, `${onset.mm}  ${onset.dd}  ${onset.yyyy}`, 8.5);
  if (c.claimNote) add(24, 424, trunc(c.claimNote, 58), 7.5);
  if (c.priorAuthNumber) add(376, 472, trunc(c.priorAuthNumber, 28), 8.5);

  // Box 21: ICD Ind + Diagnosis Codes A..L (3 rows x 4 cols)
  add(308, 444, c.icdIndicator || '0', 8.5, true);
  const dxCols = [34, 126, 218, 310];
  const dxRows = [458, 472, 486];
  c.diagnoses.slice(0, 12).forEach((d, idx) => {
    const r = Math.floor(idx / 4);
    const col = idx % 4;
    add(dxCols[col], dxRows[r], trunc(d.code, 10), 8.5, true);
  });

  // Box 24: Up to 6 service lines (row pitch = 24 pt starting at y=534)
  page.lines.forEach((line, idx) => {
    const y = 534 + idx * 24;
    const f = formatCmsDateParts(line.serviceFrom);
    const t = formatCmsDateParts(line.serviceTo || line.serviceFrom);
    add(22, y, `${f.mm} ${f.dd} ${f.yy}`, 8);
    add(82, y, `${t.mm} ${t.dd} ${t.yy}`, 8);
    add(142, y, trunc(line.posCode || c.posCode, 2), 8);
    if (line.emergency === 'Y') add(164, y, 'Y', 8);
    add(186, y, trunc(line.procedureCode, 6), 8.5, true);
    add(242, y, trunc(line.modifiers.join(' '), 14), 8);
    const ptrLetters = line.diagPointers.map((n) => DIAG_LETTERS[n - 1] || String(n)).join('');
    add(334, y, trunc(ptrLetters, 4), 8.5, true);
    const ch = splitDollarsCents(line.chargeCents);
    add(374, y, `${ch.dollars.padStart(6, ' ')} ${ch.cents}`, 8.5);
    add(444, y, trunc(line.units, 4), 8.5);
    add(502, y, trunc(c.renderingProvider.npi || c.billingProvider.npi, 10), 8);
  });

  // Box 25: Federal Tax ID, Box 26: Patient Account #, Box 27: Accept Assignment, Box 28: Total Charge
  add(24, 686, trunc(c.billingProvider.taxId, 16), 8.5);
  if (c.billingProvider.taxIdType === 'SSN') add(128, 686, 'X', 9, true);
  else if (c.billingProvider.taxId) add(148, 686, 'X', 9, true);
  add(176, 686, trunc(c.claimControl, 20), 8.5, true);
  add(c.acceptAssignment === 'C' ? 324 : 284, 686, 'X', 9, true);

  if (page.isLastPage) {
    const tot = splitDollarsCents(c.billedCents);
    add(380, 686, `${tot.dollars.padStart(7, ' ')} ${tot.cents}`, 9, true);
  } else {
    add(382, 686, `CONT (P.${page.pageNumber}/${page.totalPages})`, 8, true);
  }

  // Box 31: Provider Signature, Box 32: Service Facility, Box 33: Billing Provider
  add(24, 728, c.providerSignature === 'Y' ? trunc(fullName(c.renderingProvider) || c.billingProvider.lastOrOrg, 24) : '', 8);
  add(24, 754, `PAGE ${page.pageNumber} OF ${page.totalPages}`, 7.5);

  const fac = c.serviceFacility.lastOrOrg ? c.serviceFacility : c.billingProvider;
  add(176, 718, trunc(fac.lastOrOrg, 28), 8);
  add(176, 729, trunc(fac.address1, 28), 7.5);
  add(176, 740, trunc(fmtCityStateZip(fac), 28), 7.5);
  add(184, 758, trunc(fac.npi, 10), 8);

  if (c.billingProvider.phone) add(486, 706, trunc(c.billingProvider.phone, 16), 7.5);
  add(376, 718, trunc(c.billingProvider.lastOrOrg, 30), 8, true);
  add(376, 729, trunc(c.billingProvider.address1, 30), 7.5);
  add(376, 740, trunc(fmtCityStateZip(c.billingProvider), 30), 7.5);
  add(384, 758, trunc(c.billingProvider.npi, 10), 8.5, true);

  return items;
}
