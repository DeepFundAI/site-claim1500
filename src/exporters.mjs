// Compliant per-claim / clean-batch X12 837P splitter & formula-safe Audit CSV exporter.

import { formatPlainDecimal, formatIsoDate } from './cents.mjs';
import { fullName } from './x12-837p-helpers.mjs';

export const UTF8_BOM = '\uFEFF';
const FORMULA_PREFIX_RE = /^[\s]*[=+\-@\t\r]/;

export function sanitizeCsvCell(value, { numeric = false } = {}) {
  let str = String(value ?? '');
  if (!numeric && FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function padRight(str, len) {
  const s = String(str ?? '');
  return s.length >= len ? s.slice(0, len) : s.padEnd(len, ' ');
}

function cleanEdi(str) {
  return String(str ?? '').replace(/[*~:|\r\n]/g, ' ').trim();
}

export function buildSplit837(claims, { senderId = 'CLAIM1500', receiverId = 'CLEARINGHOUSE' } = {}) {
  const list = Array.isArray(claims) ? claims : [claims];
  const nowDate = '20261225';
  const shortDate = '261225';
  const ctrl = '000000101';
  const segs = [];

  segs.push(`ISA*00*          *00*          *ZZ*${padRight(cleanEdi(senderId), 15)}*ZZ*${padRight(cleanEdi(receiverId), 15)}*${shortDate}*1200*^*00501*${ctrl}*0*P*:`);
  segs.push(`GS*HC*${cleanEdi(senderId)}*${cleanEdi(receiverId)}*${nowDate}*1200*101*X*005010X222A1`);

  const txStart = segs.length;
  segs.push('ST*837*0001*005010X222A1');
  segs.push(`BHT*0019*00*SPLIT-${ctrl}*${nowDate}*1200*CH`);
  segs.push(`NM1*41*2*${cleanEdi(list[0]?.billingProvider?.lastOrOrg || 'BILLING SUBMITTER')}*****46*${cleanEdi(senderId)}`);
  segs.push(`NM1*40*2*${cleanEdi(list[0]?.payer?.lastOrOrg || 'PAYER RECEIVER')}*****46*${cleanEdi(receiverId)}`);

  let hl = 0;
  for (const c of list) {
    hl += 1;
    const provHl = hl;
    segs.push(`HL*${provHl}**20*1`);
    segs.push(`NM1*85*2*${cleanEdi(c.billingProvider.lastOrOrg)}*****XX*${cleanEdi(c.billingProvider.npi)}`);
    if (c.billingProvider.address1) segs.push(`N3*${cleanEdi(c.billingProvider.address1)}`);
    if (c.billingProvider.city) segs.push(`N4*${cleanEdi(c.billingProvider.city)}*${cleanEdi(c.billingProvider.state)}*${cleanEdi(c.billingProvider.zip)}`);
    if (c.billingProvider.taxId) segs.push(`REF*${c.billingProvider.taxIdType === 'SSN' ? 'SY' : 'EI'}*${cleanEdi(c.billingProvider.taxId)}`);
    if (c.billingProvider.phone) segs.push(`PER*IC*BILLING*TE*${cleanEdi(c.billingProvider.phone)}`);

    const hasSeparatePatient = fullName(c.patient) !== fullName(c.subscriber) && c.patientRelCode !== '18';
    hl += 1;
    const subHl = hl;
    segs.push(`HL*${subHl}*${provHl}*22*${hasSeparatePatient ? '1' : '0'}`);
    segs.push(`SBR*${cleanEdi(c.subscriberMeta.payerSeq || 'P')}*${hasSeparatePatient ? '' : cleanEdi(c.subscriberMeta.relCode || '18')}*${cleanEdi(c.subscriberMeta.groupNumber)}*${cleanEdi(c.subscriberMeta.groupName)}*****${cleanEdi(c.subscriberMeta.filingIndicator || 'CI')}`);
    segs.push(`NM1*IL*1*${cleanEdi(c.subscriber.lastOrOrg)}*${cleanEdi(c.subscriber.first)}*${cleanEdi(c.subscriber.middle)}***MI*${cleanEdi(c.subscriber.id)}`);
    if (c.subscriber.address1) segs.push(`N3*${cleanEdi(c.subscriber.address1)}`);
    if (c.subscriber.city) segs.push(`N4*${cleanEdi(c.subscriber.city)}*${cleanEdi(c.subscriber.state)}*${cleanEdi(c.subscriber.zip)}`);
    if (c.subscriber.dob) segs.push(`DMG*D8*${cleanEdi(c.subscriber.dob)}*${cleanEdi(c.subscriber.gender || 'U')}`);
    segs.push(`NM1*PR*2*${cleanEdi(c.payer.lastOrOrg)}*****PI*${cleanEdi(c.payer.id)}`);
    if (c.payer.address1) segs.push(`N3*${cleanEdi(c.payer.address1)}`);
    if (c.payer.city) segs.push(`N4*${cleanEdi(c.payer.city)}*${cleanEdi(c.payer.state)}*${cleanEdi(c.payer.zip)}`);

    if (hasSeparatePatient) {
      hl += 1;
      segs.push(`HL*${hl}*${subHl}*23*0`);
      segs.push(`PAT*${cleanEdi(c.patientRelCode || '19')}`);
      segs.push(`NM1*QC*1*${cleanEdi(c.patient.lastOrOrg)}*${cleanEdi(c.patient.first)}*${cleanEdi(c.patient.middle)}`);
      if (c.patient.address1) segs.push(`N3*${cleanEdi(c.patient.address1)}`);
      if (c.patient.city) segs.push(`N4*${cleanEdi(c.patient.city)}*${cleanEdi(c.patient.state)}*${cleanEdi(c.patient.zip)}`);
      if (c.patient.dob) segs.push(`DMG*D8*${cleanEdi(c.patient.dob)}*${cleanEdi(c.patient.gender || 'U')}`);
    }

    segs.push(`CLM*${cleanEdi(c.claimControl)}*${formatPlainDecimal(c.billedCents)}***${cleanEdi(c.posCode || '11')}:B:${cleanEdi(c.frequencyCode || '1')}*${cleanEdi(c.providerSignature || 'Y')}*${cleanEdi(c.acceptAssignment || 'A')}*${cleanEdi(c.benefitsAssignment || 'Y')}*${cleanEdi(c.releaseOfInfo || 'Y')}`);
    if (c.onsetDate) segs.push(`DTP*431*D8*${cleanEdi(c.onsetDate)}`);
    if (c.priorAuthNumber) segs.push(`REF*G1*${cleanEdi(c.priorAuthNumber)}`);
    if (c.claimNote) segs.push(`NTE*ADD*${cleanEdi(c.claimNote)}`);
    if (c.diagnoses.length) {
      const hiParts = c.diagnoses.map((d, i) => `${i === 0 ? (d.icdVersion === '0' ? 'ABK' : 'BK') : (d.icdVersion === '0' ? 'ABF' : 'BF')}:${cleanEdi(d.code)}`);
      segs.push(`HI*${hiParts.join('*')}`);
    }
    if (c.renderingProvider?.lastOrOrg) {
      segs.push(`NM1*82*1*${cleanEdi(c.renderingProvider.lastOrOrg)}*${cleanEdi(c.renderingProvider.first)}****XX*${cleanEdi(c.renderingProvider.npi)}`);
    }
    if (c.serviceFacility?.lastOrOrg) {
      segs.push(`NM1*77*2*${cleanEdi(c.serviceFacility.lastOrOrg)}*****XX*${cleanEdi(c.serviceFacility.npi)}`);
      if (c.serviceFacility.address1) segs.push(`N3*${cleanEdi(c.serviceFacility.address1)}`);
      if (c.serviceFacility.city) segs.push(`N4*${cleanEdi(c.serviceFacility.city)}*${cleanEdi(c.serviceFacility.state)}*${cleanEdi(c.serviceFacility.zip)}`);
    }

    c.services.forEach((line, idx) => {
      segs.push(`LX*${idx + 1}`);
      const proc = [line.qualifier || 'HC', cleanEdi(line.procedureCode), ...line.modifiers.map(cleanEdi)].join(':');
      const ptrs = line.diagPointers.join(':');
      segs.push(`SV1*${proc}*${formatPlainDecimal(line.chargeCents)}*${cleanEdi(line.unitType || 'UN')}*${cleanEdi(line.units || '1')}*${cleanEdi(line.posCode)}**${ptrs}`);
      if (line.serviceFrom) {
        const dtSeg = line.serviceTo && line.serviceTo !== line.serviceFrom
          ? `DTP*472*RD8*${cleanEdi(line.serviceFrom)}-${cleanEdi(line.serviceTo)}`
          : `DTP*472*D8*${cleanEdi(line.serviceFrom)}`;
        segs.push(dtSeg);
      }
      if (line.controlNumber) segs.push(`REF*6R*${cleanEdi(line.controlNumber)}`);
    });
  }

  const seCount = segs.length - txStart + 1;
  segs.push(`SE*${seCount}*0001`);
  segs.push('GE*1*101');
  segs.push(`IEA*1*${ctrl}`);
  return `${segs.join('~\n')}~\n`;
}

export function buildAuditCsv(claims) {
  const header = [
    'Claim Control #', 'SNIP Status', 'Errors', 'Pages', 'Patient Name', 'Payer Name',
    'Billing NPI', 'Rendering NPI', 'Line #', 'Service Date', 'POS', 'CPT/HCPCS',
    'Modifiers', 'Diag Pointers', 'Line Charge (USD)', 'Claim Total (USD)', 'Source File'
  ];
  const rows = [header.map((h) => sanitizeCsvCell(h)).join(',')];

  for (const c of claims) {
    const status = c.snip?.pass ? 'PASS' : `FAIL (${c.snip?.errorCount || 0} err)`;
    for (const line of c.services) {
      rows.push([
        sanitizeCsvCell(c.claimControl),
        sanitizeCsvCell(status),
        sanitizeCsvCell(String(c.snip?.errorCount ?? 0), { numeric: true }),
        sanitizeCsvCell(String(c.pageCount ?? 1), { numeric: true }),
        sanitizeCsvCell(fullName(c.patient)),
        sanitizeCsvCell(c.payer.lastOrOrg),
        sanitizeCsvCell(c.billingProvider.npi),
        sanitizeCsvCell(c.renderingProvider.npi || c.billingProvider.npi),
        sanitizeCsvCell(line.lineNumber),
        sanitizeCsvCell(formatIsoDate(line.serviceFrom)),
        sanitizeCsvCell(line.posCode || c.posCode),
        sanitizeCsvCell(line.procedureCode),
        sanitizeCsvCell(line.modifiers.join(' ')),
        sanitizeCsvCell(line.diagPointers.join(',')),
        sanitizeCsvCell(formatPlainDecimal(line.chargeCents), { numeric: true }),
        sanitizeCsvCell(formatPlainDecimal(c.billedCents), { numeric: true }),
        sanitizeCsvCell(c.fileName)
      ].join(','));
    }
  }
  return UTF8_BOM + rows.join('\r\n') + '\r\n';
}
