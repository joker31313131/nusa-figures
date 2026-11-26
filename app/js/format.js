// Every number the site prints goes through here, so a figure reads identically on the
// overview, in a table and on a chart axis.

const DASH = '—';
const THOUSANDS = new Intl.NumberFormat('en-GB');

function missing(value) {
  return value === null || value === undefined || Number.isNaN(value);
}

/** Group the integer part with thousands separators and pin the decimals. */
export function num(value, dec = 0) {
  if (missing(value)) return DASH;

  const fixed = Number(value).toFixed(dec);
  const dot = fixed.indexOf('.');
  const integerPart = dot === -1 ? fixed : fixed.slice(0, dot);
  const fraction = dot === -1 ? '' : fixed.slice(dot);

  const negative = integerPart.startsWith('-');
  const digits = THOUSANDS.format(Math.abs(Number(integerPart)));

  return `${negative ? '-' : ''}${digits}${fraction}`;
}

const SCALES = [
  [1e12, 'trillion'],
  [1e9, 'billion'],
  [1e6, 'million'],
  [1e3, 'thousand'],
];

/** Large counts spelled out: 283487931 becomes "283.5 million". */
export function compact(value, dec = 1) {
  if (missing(value)) return DASH;

  const size = Math.abs(value);
  for (const [threshold, word] of SCALES) {
    if (size >= threshold) return `${num(value / threshold, dec)} ${word}`;
  }
  return num(value, 0);
}

/** Money in current dollars, stepping up to millions and billions as it grows. */
export function usd(value, dec = 0) {
  if (value === null || value === undefined) return DASH;

  const size = Math.abs(value);
  if (size >= 1e12) return `$${num(value / 1e12, 2)} trillion`;
  if (size >= 1e9) return `$${num(value / 1e9, size >= 1e11 ? 0 : 1)} billion`;
  if (size >= 1e6) return `$${num(value / 1e6, 1)} million`;
  return `$${num(value, dec)}`;
}

const DOLLARS = /\$|US\$/;

/** A value in the indicator's own unit: dollars, spelled-out counts, else plain decimals. */
export function inUnit(value, meta) {
  if (value === null || value === undefined) return DASH;
  if (DOLLARS.test(meta.unit)) return usd(value, meta.dec);
  if (meta.dec === 0 && Math.abs(value) >= 100000) return compact(value, 1);
  return num(value, meta.dec);
}

/** Relative change in percent, or null when there is no base to grow from. */
export function pctChange(from, to) {
  if (!from || !to) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

/** Signed absolute change at a chosen precision. */
export function diff(from, to, dec = 1) {
  const delta = to - from;
  return `${delta > 0 ? '+' : ''}${num(delta, dec)}`;
}

export function yearLabel(year) {
  return String(year);
}

const DOLLAR_UNITS = /\$|US\$/;
const PLAIN_UNITS = /%|years|per 1,000|per 100|0–100/;

function scaled(value, size) {
  if (size >= 1e12) return `$${num(value / 1e12, 1)}tn`;
  if (size >= 1e9) return `$${num(value / 1e9, size >= 1e11 ? 0 : 1)}bn`;
  if (size >= 1e6) return `$${num(value / 1e6, 0)}m`;
  if (size >= 1e3) return `$${num(value / 1e3, 0)}k`;
  return `$${num(value, 0)}`;
}

/** Short labels for a chart gutter: 283487931 becomes "283m", 1396301788461 "$1.4tn". */
export function axisTick(value, meta) {
  const size = Math.abs(value);

  if (meta && DOLLAR_UNITS.test(meta.unit)) return scaled(value, size);

  const plainScale = meta && !DOLLARS.test(meta.unit) && PLAIN_UNITS.test(meta.unit);
  if (plainScale) return num(value, size >= 10 ? 0 : 1);

  if (size >= 1e12) return `${num(value / 1e12, 1)}tn`;
  if (size >= 1e9) return `${num(value / 1e9, size >= 1e11 ? 0 : 1)}bn`;
  if (size >= 1e6) return `${num(value / 1e6, 0)}m`;
  if (size >= 1e4) return `${num(value / 1e3, 0)}k`;

  const small = size < 10 && meta && meta.dec > 0 ? Math.min(meta.dec, 2) : 0;
  return num(value, small);
}

/** A phrase for a slope, from "fell sharply" up to "grew 3.4 times over". */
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
