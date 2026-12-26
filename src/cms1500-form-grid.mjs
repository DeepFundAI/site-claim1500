// NUCC CMS-1500 (02/12) vector form grid lines & field labels (top-down 612x792 pt coordinates).

export const FORM_LINES = [
  // Outer border (x: 18..594, y: 96..766)
  [18, 96, 594, 96], [18, 766, 594, 766], [18, 96, 18, 766], [594, 96, 594, 766],
  // Upper section horizontal rules
  [18, 122, 594, 122], [18, 146, 594, 146], [18, 170, 594, 170], [18, 194, 594, 194],
  [18, 218, 594, 218], [18, 242, 594, 242], [18, 266, 594, 266], [18, 290, 594, 290],
  [18, 314, 594, 314], [18, 354, 594, 354],
  // Upper section vertical dividers
  [370, 96, 370, 354], [224, 122, 224, 314], [172, 170, 172, 194], [522, 170, 522, 194],
  // Clinical & Diagnosis section (Boxes 14..23)
  [18, 384, 594, 384], [18, 410, 594, 410], [18, 434, 594, 434], [18, 496, 594, 496],
  [370, 354, 370, 496], [370, 456, 594, 456],
  // Service lines header & 6 rows (Box 24, y: 496..668, 6 rows x 24pt)
  [18, 518, 594, 518],
  [18, 542, 594, 542], [18, 566, 594, 566], [18, 590, 594, 590],
  [18, 614, 594, 614], [18, 638, 594, 638], [18, 662, 594, 662],
  // Box 24 column dividers (24A..24J)
  [138, 496, 138, 662], [160, 496, 160, 662], [182, 496, 182, 662],
  [330, 496, 330, 662], [370, 496, 370, 662], [438, 496, 438, 662],
  [474, 496, 474, 662], [496, 496, 496, 662],
  // Bottom totals & provider section (Boxes 25..33)
  [18, 696, 594, 696],
  [170, 662, 170, 766], [274, 662, 274, 696], [370, 662, 370, 766], [474, 662, 474, 696]
];

export const FORM_LABELS = [
  { x: 18, y: 54, text: 'HEALTH INSURANCE CLAIM FORM', size: 11, bold: true },
  { x: 18, y: 66, text: 'APPROVED BY NATIONAL UNIFORM CLAIM COMMITTEE (NUCC) 02/12', size: 6.5, bold: false },
  { x: 18, y: 84, text: 'PICA', size: 7, bold: true },
  { x: 564, y: 84, text: 'PICA', size: 7, bold: true },

  { x: 22, y: 103, text: '1. MEDICARE   MEDICAID   TRICARE   CHAMPVA   GROUP PLAN   FECA   OTHER', size: 5.5 },
  { x: 374, y: 103, text: "1a. INSURED'S I.D. NUMBER", size: 5.5 },
  { x: 22, y: 129, text: "2. PATIENT'S NAME (Last Name, First Name, Middle Initial)", size: 5.5 },
  { x: 228, y: 129, text: "3. PATIENT'S BIRTH DATE        SEX (M / F)", size: 5.5 },
  { x: 374, y: 129, text: "4. INSURED'S NAME (Last Name, First Name, Middle Initial)", size: 5.5 },
  { x: 22, y: 153, text: "5. PATIENT'S ADDRESS (No., Street)", size: 5.5 },
  { x: 228, y: 153, text: '6. PATIENT RELATIONSHIP (Self / Spouse / Child / Other)', size: 5.5 },
  { x: 374, y: 153, text: "7. INSURED'S ADDRESS (No., Street)", size: 5.5 },
  { x: 22, y: 177, text: 'CITY', size: 5.5 },
  { x: 176, y: 177, text: 'STATE', size: 5.5 },
  { x: 374, y: 177, text: 'CITY', size: 5.5 },
  { x: 526, y: 177, text: 'STATE', size: 5.5 },
  { x: 22, y: 201, text: 'ZIP CODE', size: 5.5 },
  { x: 374, y: 201, text: 'ZIP CODE', size: 5.5 },
  { x: 374, y: 225, text: "11. INSURED'S POLICY GROUP OR FECA NUMBER", size: 5.5 },
  { x: 374, y: 249, text: "11a. INSURED'S DATE OF BIRTH            SEX (M / F)", size: 5.5 },
  { x: 374, y: 297, text: '11c. INSURANCE PLAN NAME OR PROGRAM NAME', size: 5.5 },
  { x: 22, y: 324, text: "12. PATIENT'S OR AUTHORIZED PERSON'S SIGNATURE", size: 5.5 },
  { x: 374, y: 324, text: "13. INSURED'S OR AUTHORIZED PERSON'S SIGNATURE", size: 5.5 },

  { x: 22, y: 363, text: '14. DATE OF CURRENT ILLNESS, INJURY, or PREGNANCY', size: 5.5 },
  { x: 22, y: 417, text: '19. ADDITIONAL CLAIM INFORMATION (Designated by NUCC)', size: 5.5 },
  { x: 22, y: 443, text: '21. DIAGNOSIS OR NATURE OF ILLNESS OR INJURY (A-L)                     ICD Ind.', size: 5.5 },
  { x: 374, y: 463, text: '23. PRIOR AUTHORIZATION NUMBER', size: 5.5 },

  { x: 22, y: 505, text: '24. A. DATE(S) OF SERVICE', size: 5.2 },
  { x: 24, y: 514, text: 'From            To', size: 5.2 },
  { x: 140, y: 508, text: 'B.POS', size: 5.0 },
  { x: 162, y: 508, text: 'C.E', size: 5.0 },
  { x: 185, y: 508, text: 'D. PROCEDURES, SERVICES (CPT + MOD)', size: 5.0 },
  { x: 333, y: 508, text: 'E.DX', size: 5.0 },
  { x: 376, y: 508, text: 'F. $ CHARGES', size: 5.0 },
  { x: 441, y: 508, text: 'G.UNIT', size: 5.0 },
  { x: 502, y: 508, text: 'J. RENDERING NPI', size: 5.0 },

  { x: 22, y: 671, text: '25. FEDERAL TAX I.D. NUMBER      SSN   EIN', size: 5.5 },
  { x: 174, y: 671, text: "26. PATIENT'S ACCOUNT NO.", size: 5.5 },
  { x: 278, y: 671, text: '27. ACCEPT ASSIGN (Y/N)', size: 5.5 },
  { x: 374, y: 671, text: '28. TOTAL CHARGE', size: 5.5 },
  { x: 478, y: 671, text: '29. AMOUNT PAID', size: 5.5 },

  { x: 22, y: 705, text: '31. SIGNATURE OF PHYSICIAN OR SUPPLIER', size: 5.5 },
  { x: 174, y: 705, text: '32. SERVICE FACILITY LOCATION INFORMATION', size: 5.5 },
  { x: 374, y: 705, text: '33. BILLING PROVIDER INFO & PH #', size: 5.5 },
  { x: 174, y: 750, text: 'a. NPI', size: 5.5 },
  { x: 374, y: 750, text: 'a. NPI', size: 5.5 }
];

export const DX_SLOT_LABELS = [
  { x: 22, y: 458, t: 'A.' }, { x: 114, y: 458, t: 'B.' }, { x: 206, y: 458, t: 'C.' }, { x: 298, y: 458, t: 'D.' },
  { x: 22, y: 472, t: 'E.' }, { x: 114, y: 472, t: 'F.' }, { x: 206, y: 472, t: 'G.' }, { x: 298, y: 472, t: 'H.' },
  { x: 22, y: 486, t: 'I.' }, { x: 114, y: 486, t: 'J.' }, { x: 206, y: 486, t: 'K.' }, { x: 298, y: 486, t: 'L.' }
];
