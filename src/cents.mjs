// Exact integer-cent arithmetic and X12 date formatting (zero floating-point drift).

export function parseCentsStrict(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return { ok: true, cents: 0, raw: '' };
  const match = raw.match(/^([+-])?(\d*)(?:\.(\d*))?$/);
  if (!match) return { ok: false, cents: 0, raw };
  const sign = match[1] === '-' ? -1 : 1;
  const wholeStr = match[2] || '';
  const fracStr = match[3] || '';
  if (!wholeStr && !fracStr) return { ok: false, cents: 0, raw };

  const whole = wholeStr ? Number.parseInt(wholeStr, 10) : 0;
  if (!Number.isSafeInteger(whole)) return { ok: false, cents: 0, raw };

  let fracCents = 0;
  if (fracStr.length === 1) fracCents = Number.parseInt(fracStr, 10) * 10;
  else if (fracStr.length === 2) fracCents = Number.parseInt(fracStr, 10);
  else if (fracStr.length > 2) {
    const firstTwo = Number.parseInt(fracStr.slice(0, 2), 10);
    const third = Number.parseInt(fracStr[2], 10);
    fracCents = firstTwo + (third >= 5 ? 1 : 0);
  }

  const total = sign * (whole * 100 + fracCents);
  if (!Number.isSafeInteger(total)) return { ok: false, cents: 0, raw };
  return { ok: true, cents: total === 0 ? 0 : total, raw };
}

export function formatUsd(cents) {
  const safe = Number.isFinite(cents) ? Math.trunc(cents) : 0;
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const dollars = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  const withCommas = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}$${withCommas}.${rem}`;
}

export function formatPlainDecimal(cents) {
  const safe = Number.isFinite(cents) ? Math.trunc(cents) : 0;
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const dollars = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  return `${neg ? '-' : ''}${dollars}.${rem}`;
}

export function splitDollarsCents(cents) {
  const safe = Math.abs(Number.isFinite(cents) ? Math.trunc(cents) : 0);
  const neg = cents < 0 ? '-' : '';
  return {
    dollars: `${neg}${Math.floor(safe / 100)}`,
    cents: String(safe % 100).padStart(2, '0')
  };
}

export function isValidYmd(raw) {
  const s = String(raw ?? '').trim();
  if (!/^\d{8}$/.test(s)) return false;
  const y = Number.parseInt(s.slice(0, 4), 10);
  const m = Number.parseInt(s.slice(4, 6), 10);
  const d = Number.parseInt(s.slice(6, 8), 10);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function formatIsoDate(raw) {
  const s = String(raw ?? '').trim();
  if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  return s || '—';
}

export function formatCmsDateParts(raw) {
  const s = String(raw ?? '').trim();
  if (/^\d{8}$/.test(s)) {
    return { mm: s.slice(4, 6), dd: s.slice(6, 8), yyyy: s.slice(0, 4), yy: s.slice(2, 4) };
  }
  return { mm: '', dd: '', yyyy: '', yy: '' };
}
