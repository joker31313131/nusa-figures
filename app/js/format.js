// Number and date formatting. One place, so a figure reads the same everywhere on the site.

const grouped = new Intl.NumberFormat('en-GB');

/** 1234567 -> "1,234,567"; dec trims or pads the decimals. */
export function num(value, dec = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const fixed = Number(value).toFixed(dec);
  const [whole, frac] = fixed.split('.');
  const sign = whole.startsWith('-') ? '-' : '';
  const digits = grouped.format(Math.abs(Number(whole)));
  return frac ? `${sign}${digits}.${frac}` : `${sign}${digits}`;
}

/** Big counts in words: 283487931 -> "283.5 million". */
export function compact(value, dec = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const abs = Math.abs(value);
  const units = [
    [1e12, 'trillion'],
    [1e9, 'billion'],
    [1e6, 'million'],
    [1e3, 'thousand'],
  ];
  for (const [size, word] of units) {
    if (abs >= size) return `${num(value / size, dec)} ${word}`;
  }
  return num(value, 0);
}

/** Money in current US dollars, millions or billions above a million. */
export function usd(value, dec = 0) {
  if (value === null || value === undefined) return '—';
  const abs = Math.abs(value);
  if (abs >= 1e12) return `$${num(value / 1e12, 2)} trillion`;
  if (abs >= 1e9) return `$${num(value / 1e9, abs >= 1e11 ? 0 : 1)} billion`;
  if (abs >= 1e6) return `$${num(value / 1e6, 1)} million`;
  return `$${num(value, dec)}`;
}

/** A value in the indicator's own unit, at the precision its unit deserves. */
export function inUnit(value, meta) {
  if (value === null || value === undefined) return '—';
  if (/\$|US\$/.test(meta.unit)) return usd(value, meta.dec);
  if (meta.dec === 0 && Math.abs(value) >= 100000) return compact(value, 1);
  return num(value, meta.dec);
}

/** The change from one value to another, as a signed percentage. */
export function pctChange(from, to) {
  if (!from || !to) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

/** Absolute change, signed, at the unit's precision. */
export function diff(from, to, dec = 1) {
  const d = to - from;
  const sign = d > 0 ? '+' : '';
  return `${sign}${num(d, dec)}`;
}

export function yearLabel(year) {
  return `${year}`;
}

/** A short form for a chart axis: 283,487,931 -> "283m", 1396301788461 -> "$1.4tn". */
export function axisTick(value, meta) {
  const abs = Math.abs(value);
  if (meta && /\$|US\$/.test(meta.unit)) {
    if (abs >= 1e12) return `$${num(value / 1e12, 1)}tn`;
    if (abs >= 1e9) return `$${num(value / 1e9, abs >= 1e11 ? 0 : 1)}bn`;
    if (abs >= 1e6) return `$${num(value / 1e6, 0)}m`;
    if (abs >= 1e3) return `$${num(value / 1e3, 0)}k`;
    return `$${num(value, 0)}`;
  }
  if (meta && /\$/.test(meta.unit) === false && /%|years|per 1,000|per 100|0–100/.test(meta.unit)) {
    return num(value, abs >= 10 ? 0 : 1);
  }
  if (abs >= 1e12) return `${num(value / 1e12, 1)}tn`;
  if (abs >= 1e9) return `${num(value / 1e9, abs >= 1e11 ? 0 : 1)}bn`;
  if (abs >= 1e6) return `${num(value / 1e6, 0)}m`;
  if (abs >= 1e4) return `${num(value / 1e3, 0)}k`;
  return num(value, abs < 10 && meta && meta.dec > 0 ? Math.min(meta.dec, 2) : 0);
}

/** A phrase for a slope: "almost doubled", "rose by a quarter", … */
export function describeChange(from, to) {
  if (!from || !to) return 'little change';
  const ratio = to / from;
  if (ratio >= 1.9 && ratio <= 2.1) return 'almost doubled';
  if (ratio >= 3) return `grew ${num(ratio, 1)} times over`;
  if (ratio >= 1.3) return 'rose by more than a quarter';
  if (ratio > 1.05) return 'rose modestly';
  if (ratio >= 0.95) return 'held roughly steady';
  if (ratio >= 0.7) return 'fell modestly';
  if (ratio >= 0.5) return 'fell by more than a quarter';
  return 'fell sharply';
}
