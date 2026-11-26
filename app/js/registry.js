// The index over the published series: which indicator sits in which topic, its latest
// observation, and small lookups the views share. Nothing here draws anything.

import { INDICATORS, SERIES, TOPICS, PYRAMID, PEERS, PEER_SERIES } from './data/indicators.js';

const BY_ID = new Map(INDICATORS.map((m) => [m.id, m]));

export const indicators = INDICATORS;
export const topics = TOPICS;
export const peers = PEERS;
export const peerSeries = PEER_SERIES;
export const pyramid = PYRAMID;

export function meta(id) {
  return BY_ID.get(id) || null;
}

export function series(id) {
  return SERIES[id] || [];
}

/** The last observation, as [year, value]. */
export function latest(id) {
  const s = series(id);
  return s.length ? s[s.length - 1] : null;
}

/** The first observation, as [year, value]. */
export function earliest(id) {
  const s = series(id);
  return s.length ? s[0] : null;
}

/** The value in a given year, or the closest earlier one. */
export function at(id, year) {
  const s = series(id);
  let best = null;
  for (const [y, v] of s) if (y <= year) best = [y, v];
  return best;
}

/** Every observation inside [from, to]. */
export function within(id, from, to) {
  return series(id).filter(([y]) => y >= from && y <= to);
}

/** Indicators of one topic, in the order the data file lists them. */
export function byTopic(topic) {
  return INDICATORS.filter((m) => m.topic === topic);
}

/** The year range the site covers, across all series. */
export function span() {
  let lo = Infinity;
  let hi = -Infinity;
  for (const m of INDICATORS) {
    for (const [y] of series(m.id)) {
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
  }
  return [lo, hi];
}

/** The latest year that most indicators reach: the site's "as of" year. */
export function referenceYear() {
  const counts = new Map();
  for (const m of INDICATORS) {
    const last = latest(m.id);
    if (last) counts.set(last[0], (counts.get(last[0]) || 0) + 1);
  }
  let year = 0;
  let best = -1;
  for (const [y, n] of counts) {
    if (n > best || (n === best && y > year)) {
      best = n;
      year = y;
    }
  }
  return year;
}

/** A peer block: {label, unit, dec, data: {ISO: {year: value}}}. */
export function peerBlock(metric) {
  return PEER_SERIES[metric] || null;
}

/** A peer's value for a metric in a year, nearest earlier year accepted. */
export function peerAt(metric, iso, year) {
  const block = peerBlock(metric);
  if (!block) return null;
  const rows = block.data[iso];
  if (!rows) return null;
  let best = null;
  for (const key of Object.keys(rows)) {
    const y = Number(key);
    if (y <= year && (!best || y > best[0])) best = [y, rows[key]];
  }
  return best;
}

/** All peers' latest values for a metric, ranked high to low. */
export function peerRanking(metric) {
  const block = peerBlock(metric);
  if (!block) return [];
  return PEERS.map(([iso, name]) => {
    const rows = block.data[iso] || {};
    const years = Object.keys(rows).map(Number).sort((a, b) => b - a);
    const y = years[0];
    return { iso, name, year: y ?? null, value: y === undefined ? null : rows[y] };
  })
    .filter((r) => r.value !== null)
    .sort((a, b) => b.value - a.value);
}

/** The indicators whose latest value moved most since `back` years earlier, by percentage. */
export function movers(back = 10, limit = 8) {
  const out = [];
  for (const m of INDICATORS) {
    const last = latest(m.id);
    if (!last) continue;
    const base = at(m.id, last[0] - back);
    if (!base || base[0] === last[0] || !base[1]) continue;
    const change = ((last[1] - base[1]) / Math.abs(base[1])) * 100;
    if (!Number.isFinite(change)) continue;
    out.push({ id: m.id, meta: m, from: base, to: last, change });
  }
  out.sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  return out.slice(0, limit);
}
