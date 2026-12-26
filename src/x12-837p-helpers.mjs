// Data constructors and field helpers for ANSI X12 837P (005010X222A1) parsing.

import { parseCentsStrict } from './cents.mjs';

export const DIAG_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

export const INSURANCE_TYPE_MAP = Object.freeze({
  MB: 'MEDICARE',
  MA: 'MEDICARE',
  MC: 'MEDICAID',
  CH: 'TRICARE',
  VA: 'CHAMPVA',
  CI: 'GROUP',
  HM: 'GROUP',
  BL: 'GROUP',
  OF: 'OTHER',
  WC: 'OTHER'
});

export function emptyParty() {
  return {
    lastOrOrg: '',
    first: '',
    middle: '',
    idQualifier: '',
    id: '',
    npi: '',
    taxId: '',
    taxIdType: '',
    address1: '',
    address2: '',
    city: '',
    state: '',
    zip: '',
    phone: '',
    dob: '',
    gender: ''
  };
}

export function cloneParty(p) {
  return { ...p };
}

export function fullName(p) {
  if (!p) return '';
  if (!p.first) return p.lastOrOrg || '';
  return [p.lastOrOrg, `${p.first}${p.middle ? ' ' + p.middle : ''}`].filter(Boolean).join(', ');
}

export function applyNm1(party, fields) {
  party.lastOrOrg = (fields[3] || '').trim();
  party.first = (fields[4] || '').trim();
  party.middle = (fields[5] || '').trim();
  party.idQualifier = (fields[8] || '').trim();
  party.id = (fields[9] || '').trim();
  if (party.idQualifier === 'XX') party.npi = party.id;
}

export function applyN3(party, fields) {
  party.address1 = (fields[1] || '').trim();
  party.address2 = (fields[2] || '').trim();
}

export function applyN4(party, fields) {
  party.city = (fields[1] || '').trim();
  party.state = (fields[2] || '').trim();
  party.zip = (fields[3] || '').trim();
}

export function parseAmountField(raw, warnings, label) {
  const res = parseCentsStrict(raw);
  if (!res.ok) {
    warnings.push({ code: 'INVALID_AMOUNT', message: `Non-numeric amount "${res.raw}" in ${label}; treated as $0.00.` });
  }
  return res.cents;
}

export function parseDateRange(fmt, val) {
  const s = String(val ?? '').trim();
  if (fmt === 'RD8' && s.includes('-')) {
    const [from, to] = s.split('-');
    return { from: (from || '').trim(), to: (to || from || '').trim() };
  }
  return { from: s, to: s };
}

export function parseHiDiagnoses(fields, componentSep) {
  const out = [];
  for (let i = 1; i < fields.length; i += 1) {
    const raw = (fields[i] || '').trim();
    if (!raw) continue;
    const parts = raw.split(componentSep);
    const qualifier = (parts[0] || '').toUpperCase();
    const code = (parts[1] || '').trim().toUpperCase();
    if (!code) continue;
    const icdVersion = qualifier === 'ABK' || qualifier === 'ABF' ? '0' : '9';
    out.push({ qualifier, code, icdVersion });
  }
  return out;
}
