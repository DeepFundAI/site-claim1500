// Claim1500 v1.0.0 Free Preview configuration.
// Strictly locked to "free_preview" — zero external checkout links, zero network calls.
window.CLAIM1500_CHECKOUT_CONFIG = Object.freeze({
  launchPhase: 'free_preview',
  productName: 'Claim1500',
  tagline: '100% Offline X12 837P to CMS-1500 (02/12) Vector PDF & SNIP Scrubber',
  domain: 'https://claim1500.deepfundai.com',
  supportEmail: 'support@deepfundai.com',
  freeTier: {
    allowUnlimitedLocalPreview: true,
    allowRedFormOverlayPdf: true,
    allowFullDigitalPdf: true,
    allowCalibrationPdf: true,
    allowSplit837AndCsv: true
  },
  plannedLifetimePricing: {
    soloLifetimeUsd: 29.0,
    clinicLifetimeUsd: 39.0,
    billing: 'one_time_lifetime',
    checkoutEnabled: false,
    competitorAnchorNote: 'One-time offline license vs. $99–$249/yr recurring EDI converters.'
  },
  legalDisclaimer:
    '100% Client-Side Generic X12 837P Format Converter · Zero Upload · Not a HIPAA Business Associate / No BAA, Clearinghouse Submission, or Medical/Legal Advice.'
});
