// A read-only index over the published dataset. Views ask this module questions — which
// series belongs to a topic, what the newest figure is, how the region ranks — and it never
// draws anything itself.

import { INDICATORS, SERIES, TOPICS, PYRAMID, PEERS, PEER_SERIES } from './data/indicators.js';

const META_BY_ID = new Map(INDICATORS.map((indicator) => [indicator.id, indicator]));

export const indicators = INDICATORS;
export const topics = TOPICS;
export const peers = PEERS;
export const peerSeries = PEER_SERIES;
export const pyramid = PYRAMID;

export function meta(id) {
  return META_BY_ID.get(id) ?? null;
}

export function series(id) {
  return SERIES[id] ?? [];
}

/** Newest observation, as [year, value]. */
export function latest(id) {
  const points = series(id);
  return points.length ? points[points.length - 1] : null;
}

/** Oldest observation, as [year, value]. */
export function earliest(id) {
  const points = series(id);
  return points.length ? points[0] : null;
}

/** The observation for `year`, falling back to the nearest year before it. */
export function at(id, year) {
  let found = null;
  for (const point of series(id)) {
    if (point[0] > year) break;
    found = point;
  }
  return found;
}

/** Every observation inside the closed window [from, to]. */
export function within(id, from, to) {
  return series(id).filter((point) => point[0] >= from && point[0] <= to);
}

/** One topic's indicators, in file order. */
export function byTopic(topic) {
  return INDICATORS.filter((indicator) => indicator.topic === topic);
}

/** [firstYear, lastYear] across every published series. */
export function span() {
  let first = Infinity;
  let last = -Infinity;

  for (const indicator of INDICATORS) {
    const points = series(indicator.id);
    if (!points.length) continue;
    if (points[0][0] < first) first = points[0][0];
    if (points[points.length - 1][0] > last) last = points[points.length - 1][0];
  }

  return [first, last];
}

/** The year most indicators end on — the site's "as of" year. */
export function referenceYear() {
  const tally = new Map();

  for (const indicator of INDICATORS) {
    const newest = latest(indicator.id);
    if (!newest) continue;
    tally.set(newest[0], (tally.get(newest[0]) ?? 0) + 1);
  }

  let winner = 0;
  let votes = -1;
  for (const [year, count] of tally) {
    if (count > votes || (count === votes && year > winner)) {
      votes = count;
      winner = year;
    }
  }

  return winner;
}

/** A peer block: { label, unit, dec, data: { ISO: { year: value } } }. */
export function peerBlock(metric) {
  return PEER_SERIES[metric] ?? null;
}

/** A country's figure for a metric in `year`, accepting the nearest earlier report. */
export function peerAt(metric, iso, year) {
  const block = peerBlock(metric);
  const rows = block?.data?.[iso];
  if (!rows) return null;

  let hit = null;
  for (const key of Object.keys(rows)) {
    const reported = Number(key);
    if (reported <= year && (hit === null || reported > hit[0])) hit = [reported, rows[key]];
  }
  return hit;
}

/** Every peer's latest figure for a metric, highest first. */
export function peerRanking(metric) {
  const block = peerBlock(metric);
  if (!block) return [];

  const rows = [];

  for (const [iso, name] of PEERS) {
    const values = block.data[iso];
    if (!values) continue;

    const years = Object.keys(values).map(Number).sort((a, b) => b - a);
    if (!years.length) continue;

    rows.push({ iso, name, year: years[0], value: values[years[0]] });
  }

  return rows.sort((a, b) => b.value - a.value);
}

/** The series that moved most, in absolute percentage terms, over the last `back` years. */
export function movers(back = 10, limit = 8) {
  const found = [];

  for (const indicator of INDICATORS) {
    const newest = latest(indicator.id);
    if (!newest) continue;

    const base = at(indicator.id, newest[0] - back);
    if (!base || base[0] === newest[0] || !base[1]) continue;

    const change = ((newest[1] - base[1]) / Math.abs(base[1])) * 100;
    if (!Number.isFinite(change)) continue;

    found.push({ id: indicator.id, meta: indicator, from: base, to: newest, change });
  }

  found.sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  return found.slice(0, limit);
}
