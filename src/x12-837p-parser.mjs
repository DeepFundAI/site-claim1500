// Zero-dependency ANSI X12 837P (005010X222A1) state-machine parser.

import { detectX12Delimiters, streamX12Segments } from './x12-tokenizer.mjs';
import {
  emptyParty,
  cloneParty,
  applyNm1,
  applyN3,
  applyN4,
  parseAmountField,
  parseDateRange,
  parseHiDiagnoses,
  INSURANCE_TYPE_MAP
} from './x12-837p-helpers.mjs';

export function parseX12837PFile(rawText, fileName = 'uploaded.837') {
  const det = detectX12Delimiters(rawText);
  if (!det.ok) {
    return { ok: false, fileName, delimiters: null, envelope: null, claims: [], warnings: [{ code: det.errorCode, message: det.message }] };
  }

  const warnings = [];
  const claims = [];
  const envelope = { isaSender: '', isaReceiver: '', gsSender: '', gsReceiver: '', bhtId: '', bhtDate: '', submitter: '', receiver: '', seReceived: false, ieaReceived: false };

  let in837 = false;
  let hlLevel = '';
  let activeParty = null;
  let billingProvider = emptyParty();
  let subscriber = emptyParty();
  let subscriberMeta = { payerSeq: 'P', relCode: '18', groupNumber: '', groupName: '', filingIndicator: 'CI', insuranceType: 'GROUP' };
  let payer = emptyParty();
  let patient = null;
  let patientRelCode = '18';
  let activeClaim = null;
  let activeLine = null;
  let activeClaimParty = null;

  for (const { fields, truncated } of streamX12Segments(det.text, det.elementSep, det.segmentTerm)) {
    const tag = (fields[0] || '').trim().toUpperCase();
    if (truncated) warnings.push({ code: 'TRUNCATED_SEGMENT', message: `File ended mid-segment at "${tag || 'EOF'}" without terminator.` });

    if (tag === 'ISA') { envelope.isaSender = (fields[6] || '').trim(); envelope.isaReceiver = (fields[8] || '').trim(); continue; }
    if (tag === 'GS') { envelope.gsSender = (fields[2] || '').trim(); envelope.gsReceiver = (fields[3] || '').trim(); continue; }
    if (tag === 'IEA') { envelope.ieaReceived = true; continue; }
    if (tag === 'ST') {
      const txCode = (fields[1] || '').trim();
      in837 = txCode === '837';
      if (!in837) warnings.push({ code: 'UNSUPPORTED_ST', message: `Unsupported transaction ST*${txCode} skipped (expected 837P).` });
      hlLevel = ''; activeParty = null; activeClaim = null; activeLine = null; activeClaimParty = null;
      continue;
    }
    if (!in837) continue;

    if (tag === 'BHT') { envelope.bhtId = fields[3] || ''; envelope.bhtDate = fields[4] || ''; continue; }
    if (tag === 'SE') { envelope.seReceived = true; in837 = false; activeClaim = null; activeLine = null; continue; }

    if (tag === 'HL') {
      hlLevel = (fields[3] || '').trim();
      activeClaim = null; activeLine = null; activeClaimParty = null; activeParty = null;
      if (hlLevel === '20') { billingProvider = emptyParty(); }
      else if (hlLevel === '22') { subscriber = emptyParty(); payer = emptyParty(); patient = null; patientRelCode = '18'; }
      else if (hlLevel === '23') { patient = emptyParty(); }
      continue;
    }

    if (tag === 'SBR' && hlLevel === '22') {
      const fi = (fields[9] || 'CI').trim().toUpperCase();
      subscriberMeta = {
        payerSeq: (fields[1] || 'P').trim().toUpperCase(),
        relCode: (fields[2] || '18').trim(),
        groupNumber: (fields[3] || '').trim(),
        groupName: (fields[4] || '').trim(),
        filingIndicator: fi,
        insuranceType: INSURANCE_TYPE_MAP[fi] || 'OTHER'
      };
      continue;
    }
    if (tag === 'PAT' && hlLevel === '23') { patientRelCode = (fields[1] || '19').trim(); continue; }

    if (tag === 'CLM') {
      activeLine = null; activeClaimParty = null; activeParty = null;
      const clm5 = (fields[5] || '').split(det.componentSep);
      const effPatient = patient ? cloneParty(patient) : cloneParty(subscriber);
      activeClaim = {
        fileName,
        claimControl: (fields[1] || '').trim(),
        billedCents: parseAmountField(fields[2], warnings, `CLM02(${fields[1] || ''})`),
        posCode: (clm5[0] || '').trim(),
        frequencyCode: (clm5[2] || '1').trim(),
        providerSignature: (fields[6] || 'Y').trim().toUpperCase(),
        acceptAssignment: (fields[7] || 'A').trim().toUpperCase(),
        benefitsAssignment: (fields[8] || 'Y').trim().toUpperCase(),
        releaseOfInfo: (fields[9] || 'Y').trim().toUpperCase(),
        billingProvider: cloneParty(billingProvider),
        subscriber: cloneParty(subscriber),
        subscriberMeta: { ...subscriberMeta },
        payer: cloneParty(payer),
        patient: effPatient,
        patientRelCode: patient ? patientRelCode : (subscriberMeta.relCode || '18'),
        renderingProvider: emptyParty(),
        serviceFacility: emptyParty(),
        onsetDate: '',
        initialTreatmentDate: '',
        priorAuthNumber: '',
        payerClaimControl: '',
        claimNote: '',
        diagnoses: [],
        icdIndicator: '0',
        services: []
      };
      claims.push(activeClaim);
      continue;
    }

    if (tag === 'LX' && activeClaim) {
      activeClaimParty = null;
      activeLine = {
        lineNumber: (fields[1] || String(activeClaim.services.length + 1)).trim(),
        qualifier: 'HC', procedureCode: '', modifiers: [], chargeCents: 0,
        unitType: 'UN', units: '1', posCode: '', diagPointers: [],
        serviceFrom: '', serviceTo: '', controlNumber: '', emergency: ''
      };
      activeClaim.services.push(activeLine);
      continue;
    }

    if (tag === 'SV1' && activeClaim) {
      if (!activeLine) { activeLine = { lineNumber: String(activeClaim.services.length + 1), qualifier: 'HC', procedureCode: '', modifiers: [], chargeCents: 0, unitType: 'UN', units: '1', posCode: '', diagPointers: [], serviceFrom: '', serviceTo: '', controlNumber: '', emergency: '' }; activeClaim.services.push(activeLine); }
      const comp = (fields[1] || '').split(det.componentSep);
      activeLine.qualifier = (comp[0] || 'HC').trim();
      activeLine.procedureCode = (comp[1] || comp[0] || '').trim().toUpperCase();
      activeLine.modifiers = comp.slice(2, 6).map((m) => m.trim().toUpperCase()).filter(Boolean);
      activeLine.chargeCents = parseAmountField(fields[2], warnings, `SV102(${activeLine.procedureCode})`);
      activeLine.unitType = (fields[3] || 'UN').trim();
      activeLine.units = (fields[4] || '1').trim();
      activeLine.posCode = (fields[5] || '').trim();
      activeLine.diagPointers = (fields[7] || '').split(det.componentSep).map((p) => Number.parseInt(p, 10)).filter((n) => Number.isFinite(n));
      activeLine.emergency = (fields[9] || '').trim().toUpperCase();
      continue;
    }

    if (tag === 'HI' && activeClaim) {
      const parsed = parseHiDiagnoses(fields, det.componentSep);
      for (const d of parsed) {
        if (activeClaim.diagnoses.length < 12) activeClaim.diagnoses.push(d);
      }
      if (parsed[0]) activeClaim.icdIndicator = parsed[0].icdVersion;
      continue;
    }

    if (tag === 'NTE' && activeClaim) { activeClaim.claimNote = [activeClaim.claimNote, (fields[2] || '').trim()].filter(Boolean).join(' '); continue; }

    if (tag === 'DTP' && activeClaim) {
      const q = (fields[1] || '').trim();
      const range = parseDateRange(fields[2], fields[3]);
      if (activeLine && q === '472') { activeLine.serviceFrom = range.from; activeLine.serviceTo = range.to; }
      else if (q === '431') activeClaim.onsetDate = range.from;
      else if (q === '454' || q === '439') activeClaim.initialTreatmentDate = range.from;
      continue;
    }

    if (tag === 'REF') {
      const q = (fields[1] || '').trim();
      const val = (fields[2] || '').trim();
      if (activeLine && q === '6R') activeLine.controlNumber = val;
      else if (activeClaim && !activeLine) {
        if (q === 'G1') activeClaim.priorAuthNumber = val;
        else if (q === 'F8' || q === 'D9') activeClaim.payerClaimControl = val;
      } else if (hlLevel === '20' && (q === 'EI' || q === 'SY')) {
        billingProvider.taxId = val;
        billingProvider.taxIdType = q === 'EI' ? 'EIN' : 'SSN';
      }
      continue;
    }

    if (tag === 'PER' && hlLevel === '20' && !activeClaim) {
      for (let i = 3; i < fields.length; i += 2) {
        if (fields[i] === 'TE' && fields[i + 1]) { billingProvider.phone = fields[i + 1].trim(); break; }
      }
      continue;
    }

    if (tag === 'NM1') {
      const ent = (fields[1] || '').trim();
      if (!hlLevel) {
        if (ent === '41') envelope.submitter = (fields[3] || '').trim();
        else if (ent === '40') envelope.receiver = (fields[3] || '').trim();
      } else if (activeClaim) {
        if (ent === '82') { activeClaimParty = activeClaim.renderingProvider; applyNm1(activeClaimParty, fields); }
        else if (ent === '77') { activeClaimParty = activeClaim.serviceFacility; applyNm1(activeClaimParty, fields); }
        else activeClaimParty = null;
      } else if (hlLevel === '20' && ent === '85') { activeParty = billingProvider; applyNm1(activeParty, fields); }
      else if (hlLevel === '22' && ent === 'IL') { activeParty = subscriber; applyNm1(activeParty, fields); }
      else if (hlLevel === '22' && ent === 'PR') { activeParty = payer; applyNm1(activeParty, fields); }
      else if (hlLevel === '23' && ent === 'QC') { activeParty = patient; applyNm1(activeParty, fields); }
      else activeParty = null;
      continue;
    }

    if (tag === 'N3') { const tgt = activeClaim ? activeClaimParty : activeParty; if (tgt) applyN3(tgt, fields); continue; }
    if (tag === 'N4') { const tgt = activeClaim ? activeClaimParty : activeParty; if (tgt) applyN4(tgt, fields); continue; }
    if (tag === 'DMG' && !activeClaim && activeParty) {
      activeParty.dob = (fields[2] || '').trim();
      activeParty.gender = (fields[3] || '').trim().toUpperCase();
    }
  }

  if (claims.length > 0 && !envelope.seReceived) warnings.push({ code: 'TRUNCATED_ENVELOPE', message: 'Missing SE transaction trailer; partial claims recovered.' });
  if (!envelope.ieaReceived) warnings.push({ code: 'MISSING_IEA', message: 'Missing IEA interchange trailer; file may be truncated.' });

  return {
    ok: claims.length > 0,
    fileName,
    delimiters: { elementSep: det.elementSep, componentSep: det.componentSep, segmentTerm: det.segmentTerm, isaMode: det.isaMode },
    envelope,
    claims,
    warnings
  };
}
