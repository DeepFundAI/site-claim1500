// SNIP Level 1-3 pre-submission claim scrubber (NPI 80840 Luhn, exact-cent balance, diagnosis pointers, POS/dates).

import { formatUsd, isValidYmd } from './cents.mjs';

const VALID_POS = new Set([
  '01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18','19','20',
  '21','22','23','24','25','26','31','32','33','34','41','42','49','50','51','52','53','54','55','56',
  '57','58','60','61','62','65','71','72','81','99'
]);

const ICD10_RE = /^[A-TV-Z][0-9][0-9AB]\.?[0-9A-TV-Z]{0,4}$/;

export function isValidNpiLuhn(npi) {
  const s = String(npi ?? '').trim();
  if (!/^\d{10}$/.test(s)) return false;
  if (s[0] !== '1' && s[0] !== '2') return false;
  const digits = `80840${s}`;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let v = Number.parseInt(digits[i], 10);
    if (alt) {
      v *= 2;
      if (v > 9) v -= 9;
    }
    sum += v;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function validateClaimSnip(claim) {
  const issues = [];
  const push = (severity, snipLevel, code, field, message, action) => {
    issues.push({ severity, snipLevel, code, field, message, action, claimControl: claim.claimControl, fileName: claim.fileName });
  };

  if (!claim.claimControl) {
    push('error', 'SNIP-1', 'MISSING_CLM01', 'CLM01 (Box 26)', 'Claim control number is missing.', 'Provide a unique patient account / claim control ID.');
  }
  if (!claim.billingProvider?.lastOrOrg) {
    push('error', 'SNIP-2', 'MISSING_BILLING_PROVIDER', '2010AA (Box 33)', 'Billing provider name is missing.', 'Populate Loop 2010AA NM1*85 organization or provider name.');
  }
  if (!claim.billingProvider?.npi) {
    push('error', 'SNIP-2', 'MISSING_BILLING_NPI', '2010AA NM109 (Box 33a)', 'Billing provider 10-digit NPI is missing.', 'Add valid 10-digit NPI with XX qualifier in Loop 2010AA.');
  } else if (!isValidNpiLuhn(claim.billingProvider.npi)) {
    push('error', 'SNIP-2', 'INVALID_BILLING_NPI_LUHN', '2010AA NM109 (Box 33a)', `Billing NPI "${claim.billingProvider.npi}" fails CMS 80840 Luhn check digit.`, 'Verify the 10-digit NPI in NPPES before submission.');
  }
  if (!claim.billingProvider?.taxId) {
    push('warning', 'SNIP-2', 'MISSING_TAX_ID', '2010AA REF*EI (Box 25)', 'Billing provider Tax ID (EIN/SSN) is missing.', 'Include REF*EI or REF*SY in Loop 2010AA.');
  }

  if (claim.renderingProvider?.npi && !isValidNpiLuhn(claim.renderingProvider.npi)) {
    push('error', 'SNIP-2', 'INVALID_RENDERING_NPI_LUHN', '2310B NM109 (Box 24J)', `Rendering NPI "${claim.renderingProvider.npi}" fails CMS 80840 Luhn check digit.`, 'Correct Loop 2310B rendering provider NPI.');
  }
  if (claim.serviceFacility?.npi && !isValidNpiLuhn(claim.serviceFacility.npi)) {
    push('error', 'SNIP-2', 'INVALID_FACILITY_NPI_LUHN', '2310C NM109 (Box 32a)', `Facility NPI "${claim.serviceFacility.npi}" fails CMS 80840 Luhn check digit.`, 'Correct Loop 2310C service facility NPI.');
  }

  if (!claim.patient?.lastOrOrg) {
    push('error', 'SNIP-2', 'MISSING_PATIENT_NAME', '2010BA/CA (Box 2)', 'Patient name is missing.', 'Populate patient/subscriber NM1 last and first name.');
  }
  if (claim.patient?.dob && !isValidYmd(claim.patient.dob)) {
    push('error', 'SNIP-2', 'INVALID_PATIENT_DOB', 'DMG02 (Box 3)', `Patient DOB "${claim.patient.dob}" is not a valid CCYYMMDD date.`, 'Fix DMG02 to a real 8-digit calendar date.');
  }
  if (!claim.payer?.lastOrOrg) {
    push('error', 'SNIP-2', 'MISSING_PAYER', '2010BB (Payer)', 'Destination payer name is missing.', 'Populate Loop 2010BB NM1*PR payer name and ID.');
  }

  if (!claim.posCode || !VALID_POS.has(claim.posCode)) {
    push('error', 'SNIP-2', 'INVALID_POS', 'CLM05-1 (Box 24B)', `Place of Service "${claim.posCode || 'blank'}" is not a valid 2-digit CMS POS code.`, 'Set CLM05-1 to a valid CMS POS code (e.g. 11 Office, 02 Telehealth).');
  }

  if (!claim.diagnoses.length) {
    push('error', 'SNIP-2', 'MISSING_DIAGNOSIS', '2300 HI (Box 21)', 'No ICD diagnosis codes found in Loop 2300 HI.', 'Add at least one principal diagnosis (HI*ABK:...).');
  } else {
    claim.diagnoses.forEach((d, idx) => {
      if (d.icdVersion === '0' && !ICD10_RE.test(d.code)) {
        push('warning', 'SNIP-2', 'SUSPECT_ICD10_FORMAT', `HI Box 21 (${String.fromCharCode(65 + idx)})`, `Diagnosis "${d.code}" does not match standard ICD-10-CM syntax.`, 'Confirm ICD-10-CM code format without trailing spaces.');
      }
    });
  }

  if (!claim.services.length) {
    push('error', 'SNIP-1', 'NO_SERVICE_LINES', '2400 SV1 (Box 24)', 'Claim contains zero SV1 service lines.', 'Add at least one 2400 LX/SV1 service line.');
  }

  let sumLinesCents = 0;
  for (const line of claim.services) {
    sumLinesCents += line.chargeCents;
    const tag = `Line ${line.lineNumber} (${line.procedureCode || '—'})`;
    if (!line.procedureCode) {
      push('error', 'SNIP-2', 'MISSING_CPT', `SV101 ${tag}`, 'Procedure CPT/HCPCS code is blank.', 'Populate SV101-2 with a valid 5-character CPT/HCPCS code.');
    }
    const unitNum = Number.parseFloat(line.units);
    if (!Number.isFinite(unitNum) || unitNum <= 0) {
      push('error', 'SNIP-2', 'INVALID_UNITS', `SV104 ${tag}`, `Service units "${line.units}" must be greater than 0.`, 'Set SV104 to a positive unit count.');
    }
    if (line.posCode && !VALID_POS.has(line.posCode)) {
      push('error', 'SNIP-2', 'INVALID_LINE_POS', `SV105 ${tag}`, `Line Place of Service "${line.posCode}" is invalid.`, 'Use a valid 2-digit CMS POS code or omit to inherit CLM05-1.');
    }
    if (!line.serviceFrom || !isValidYmd(line.serviceFrom) || (line.serviceTo && !isValidYmd(line.serviceTo))) {
      push('error', 'SNIP-2', 'INVALID_SERVICE_DATE', `DTP*472 ${tag}`, `Service date "${line.serviceFrom || 'blank'}" is missing or invalid.`, 'Provide valid CCYYMMDD DTP*472 service date.');
    } else if (line.serviceTo && line.serviceTo < line.serviceFrom) {
      push('error', 'SNIP-2', 'REVERSED_SERVICE_DATE', `DTP*472 ${tag}`, `Service end date ${line.serviceTo} precedes start date ${line.serviceFrom}.`, 'Ensure service To date is on or after From date.');
    }
    if (!line.diagPointers.length) {
      push('error', 'SNIP-3', 'MISSING_DIAG_POINTER', `SV107 ${tag}`, 'Service line has no diagnosis pointer.', 'Link SV107 to at least one Box 21 diagnosis (1–12).');
    } else {
      for (const ptr of line.diagPointers) {
        if (ptr < 1 || ptr > claim.diagnoses.length) {
          push('error', 'SNIP-3', 'BROKEN_DIAG_POINTER', `SV107 ${tag}`, `Diagnosis pointer #${ptr} references missing Box 21 slot (only ${claim.diagnoses.length} diagnosis code(s) declared).`, 'Add the missing HI diagnosis or fix SV107 pointer index.');
        }
      }
    }
  }

  const varianceCents = claim.billedCents - sumLinesCents;
  if (varianceCents !== 0) {
    push('error', 'SNIP-3', 'CLM02_BALANCE_MISMATCH', 'CLM02 vs Sum(SV102)', `Claim total ${formatUsd(claim.billedCents)} does not equal sum of SV1 lines ${formatUsd(sumLinesCents)} (variance ${formatUsd(varianceCents)}).`, 'Reconcile CLM02 to equal exact Sum(SV102) before submission.');
  }

  if (claim.services.length > 6) {
    const pages = Math.ceil(claim.services.length / 6);
    push('info', 'CMS-1500', 'CONTINUATION_PAGES', 'Box 24 Pagination', `${claim.services.length} service lines exceed 6-line CMS-1500 limit; auto-paginated across ${pages} continuation sheets.`, 'Print all generated pages in sequence and keep Box 28 total on final page.');
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    claimControl: claim.claimControl,
    fileName: claim.fileName,
    sumLinesCents,
    varianceCents,
    errorCount,
    warningCount,
    pass: errorCount === 0,
    issues
  };
}

export function validateBatchSnip(parsedFiles) {
  const allClaims = [];
  const allWarnings = [];
  const claimResults = [];
  let totalBilledCents = 0;
  let totalPages = 0;

  for (const pf of parsedFiles) {
    for (const w of pf.warnings || []) allWarnings.push({ fileName: pf.fileName, ...w });
    for (const claim of pf.claims || []) {
      const res = validateClaimSnip(claim);
      const pageCount = Math.max(1, Math.ceil(claim.services.length / 6));
      allClaims.push({ ...claim, snip: res, pageCount });
      claimResults.push(res);
      totalBilledCents += claim.billedCents;
      totalPages += pageCount;
    }
  }

  const passedClaims = claimResults.filter((r) => r.pass).length;
  const failedClaims = claimResults.length - passedClaims;
  const totalErrors = claimResults.reduce((acc, r) => acc + r.errorCount, 0);
  const totalWarnings = claimResults.reduce((acc, r) => acc + r.warningCount, 0);

  return {
    fileCount: parsedFiles.length,
    claims: allClaims,
    allWarnings,
    allIssues: claimResults.flatMap((r) => r.issues),
    totals: {
      claimCount: allClaims.length,
      serviceLineCount: allClaims.reduce((acc, c) => acc + c.services.length, 0),
      totalBilledCents,
      totalPages,
      passedClaims,
      failedClaims,
      totalErrors,
      totalWarnings
    }
  };
}
