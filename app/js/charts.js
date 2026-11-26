// The drawing layer. Everything is plain SVG, assembled node by node: no charting
// library, no canvas, no string templates full of path data.
//
// The hard part of a chart is the margin, not the line. Nothing here guesses one:
// the strings an axis will actually print are measured first, and the plot keeps
// whatever pixels are left. Labels that still will not fit are dropped in favour
// of every nth one, and a figure that would cross the canvas edge is pulled back
// inside it instead of being clipped.

const SVG = 'http://www.w3.org/2000/svg';

/* ------------------------------------------------------------------ measuring */

// Width of one character at the 10.5px axis size, split by class because "1,234"
// and "Women" are not the same shape. The figures lean a little wide on purpose:
// a spare pixel of gutter is invisible, a clipped number is the one defect a
// chart must not ship with.
function charWidth(ch) {
  if (ch === ' ') return 3.3;
  if ("iIlj.,:;!'|()[]".includes(ch)) return 3.5;
  if ('mwMW'.includes(ch)) return 9.6;
  if (ch === '+' || ch === '@' || ch === '%') return 9;
  if (ch === '$') return 6.9;
  if (ch === '-') return 4.4;
  if (ch === '\u2013' || ch === '\u2014') return 6.9;
  if (ch >= '0' && ch <= '9') return 6.8;
  if (ch >= 'A' && ch <= 'Z') return 7.7;
  return 6.3;
}

/**
 * How wide a label draws at the axis size. Every gutter and every collision test
 * goes through this, so there is one definition of "wide enough" in the file.
 */
export function labelWidth(text) {
  const source = String(text ?? '');
  let sum = 0;
  for (const ch of source) sum += charWidth(ch);
  return Math.ceil(sum) + 2;
}

/**
 * The gutter a set of tick labels needs: the widest of them plus breathing room.
 * One function, so a left axis and a right-hand value column are measured alike.
 */
export function gutterFor(labels, extra = 8) {
  let widest = 0;
  for (const label of labels ?? []) widest = Math.max(widest, labelWidth(label));
  return Math.ceil(widest + extra);
}

/* -------------------------------------------------------------- dom helpers */

/** Build one SVG element. Null, undefined and false attributes are skipped. */
export function el(name, attrs = {}, children = []) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    node.setAttribute(key, String(value));
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined) continue;
    node.append(child);
  }
  return node;
}

/** A text node carrying `content`, with whatever attributes the caller needs. */
function text(content, attrs) {
  const node = el('text', attrs);
  node.textContent = content;
  return node;
}

/** A horizontal gridline across the plot, gutter to gutter. */
function gridline(x1, x2, y, cls = 'gridline') {
  return el('line', { class: cls, x1, x2, y1: y, y2: y });
}

const GROUPED = new Intl.NumberFormat('en-GB');

/** 11414146 -> "11,414,146"; used where a raw count is read rather than a tick. */
function group(value) {
  return GROUPED.format(Math.round(Number(value) || 0));
}

/* -------------------------------------------------------------- axis maths */

/** A round step near range/count, so ticks land on numbers people read. */
function niceStep(range, count) {
  if (!(range > 0)) return 1;
  const rough = range / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(rough));
  const tilted = rough / power;
  const pick = tilted <= 1 ? 1 : tilted <= 2 ? 2 : tilted <= 2.5 ? 2.5 : tilted <= 5 ? 5 : 10;
  return pick * power;
}

/** Strip binary noise so a tick reads 20, never 19.999999999999996. */
function tidy(value) {
  return Number(value.toPrecision(12));
}

/** Every multiple of a round step from the first one above `lo` up to `hi`. */
function ticksBetween(lo, hi, target) {
  const step = niceStep(hi - lo, target);
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(tidy(v));
  return out.length ? out : [tidy(lo), tidy(hi)];
}

/** Lowest and highest value, widened a touch when they are the same number. */
function extentOf(values) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!Number.isFinite(lo)) return [0, 1];
  if (lo === hi) {
    const spread = Math.abs(lo || 1) * 0.1;
    return [lo - spread, hi + spread];
  }
  return [lo, hi];
}

/* --------------------------------------------------- choosing which to print */

/** Left and right edge of a label, given where its anchor sits. */
function spanOf(slot) {
  const { x, w, anchor } = slot;
  if (anchor === 'start') return [x, x + w];
  if (anchor === 'end') return [x - w, x];
  return [x - w / 2, x + w / 2];
}

/**
 * Pick the labels that can print without touching each other.
 *
 * `slots` are candidate positions in reading order, each { x, w, anchor }. The
 * first and the last are always kept — they are the ends of the scale — and the
 * ones in between survive left to right only while they clear the previous
 * accepted label by `gap`. If the final label would collide with the last
 * survivor, that survivor gives way instead of the end of the scale.
 */
function pickLabels(slots, gap = 7) {
  const n = slots.length;
  if (n === 0) return [];
  if (n === 1) return [0];

  const kept = [0];
  for (let i = 1; i < n - 1; i++) {
    const [start] = spanOf(slots[i]);
    const [, prevEnd] = spanOf(slots[kept[kept.length - 1]]);
    if (start >= prevEnd + gap) kept.push(i);
  }

  const [lastStart] = spanOf(slots[n - 1]);
  while (kept.length > 1) {
    const [, prevEnd] = spanOf(slots[kept[kept.length - 1]]);
    if (prevEnd + gap <= lastStart) break;
    kept.pop();
  }

  kept.push(n - 1);
  return kept;
}

/* ------------------------------------------------------------ a line chart */

/**
 * A line over [year, value] pairs with a crosshair and a measured left gutter.
 * opts: { label, aria, height, ticks, zero, format, axisFormat, endLabel }
 */
export function lineChart(points, opts = {}) {
  const o = { height: 240, ticks: 5, format: (v) => String(v), ...opts };
  const box = document.createElement('div');
  box.className = 'chart';

  if (!Array.isArray(points) || points.length < 2) {
    box.innerHTML = '<p class="chart-empty">This series is too short to draw a line.</p>';
    return box;
  }

  const W = 720;
  const H = o.height;
  const pad = { t: 14, r: 16, b: 26, l: 54 };
  const ih = H - pad.t - pad.b;

  const years = points.map((p) => p[0]);
  const values = points.map((p) => p[1]);
  const x0 = Math.min(...years);
  const x1 = Math.max(...years);

  let [lo, hi] = extentOf(values);
  if (o.zero) {
    lo = Math.min(0, lo);
    hi = Math.max(0, hi);
  }
  const air = (hi - lo || Math.abs(hi) || 1) * 0.08;
  if (o.zero && lo >= 0) hi += air;
  else if (o.zero && hi <= 0) lo -= air;
  else {
    lo -= air;
    hi += air;
  }

  // The left gutter is whatever the widest tick it will print actually needs.
  const axisFormat = o.axisFormat || o.format;
  const ticks = ticksBetween(lo, hi, o.ticks);
  const tickText = ticks.map((v) => String(axisFormat(v)));
  pad.l = Math.min(150, Math.max(38, gutterFor(tickText, 10)));

  // A figure printed past the last point earns its own gutter, measured from the
  // string itself. When the plot would end up too narrow, the figure is dropped.
  const lastPoint = points[points.length - 1];
  let endLabel = '';
  if (o.endLabel !== false) {
    const candidate = String(o.format(lastPoint[1]));
    const need = labelWidth(candidate) + 14;
    if (W - pad.l - pad.r - need >= 260) {
      endLabel = candidate;
      pad.r = need;
    }
  }

  const iw = W - pad.l - pad.r;
  const sx = (year) => (x1 === x0 ? pad.l + iw / 2 : pad.l + ((year - x0) / (x1 - x0)) * iw);
  const sy = (value) => pad.t + ih - ((value - lo) / (hi - lo || 1)) * ih;

  const svg = el('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    tabindex: '0',
    'aria-label': o.aria || o.label || 'Line chart',
  });

  const defs = el('defs');
  const wash = el('linearGradient', { id: 'areaFill', x1: '0', y1: '0', x2: '0', y2: '1' });
  wash.append(el('stop', { offset: '0%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.26' }));
  wash.append(el('stop', { offset: '100%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.02' }));
  defs.append(wash);
  svg.append(defs);

  for (const [i, v] of ticks.entries()) {
    const y = sy(v);
    svg.append(gridline(pad.l, W - pad.r, y));
    svg.append(text(tickText[i], { x: pad.l - 9, y: y + 3.5, 'text-anchor': 'end', class: 'axis' }));
  }
  if (lo < 0 && hi > 0) svg.append(gridline(pad.l, W - pad.r, sy(0), 'zeroline'));

  // One candidate per year the scale covers; only the ones with room are printed.
  const count = Math.round(x1 - x0) + 1;
  const spacing = count > 1 ? iw / (count - 1) : iw;
  const yearSlots = [];
  for (let i = 0; i < count; i++) {
    const year = x0 + i;
    const label = String(year);
    const anchor = i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle';
    yearSlots.push({ label, w: labelWidth(label), anchor, x: sx(year) });
  }
  for (const i of pickLabels(yearSlots, 9)) {
    const slot = yearSlots[i];
    svg.append(text(slot.label, {
      x: slot.x, y: H - 8, 'text-anchor': slot.anchor, class: 'axis',
    }));
  }

  const floor = pad.t + ih;
  const line = points
    .map(([year, value], i) => `${i ? 'L' : 'M'}${sx(year).toFixed(2)},${sy(value).toFixed(2)}`)
    .join(' ');
  const area = `${line} L${sx(lastPoint[0]).toFixed(2)},${floor.toFixed(2)} L${sx(points[0][0]).toFixed(2)},${floor.toFixed(2)} Z`;
  svg.append(el('path', { class: 'series-area', d: area }));
  svg.append(el('path', { class: 'series-line', d: line }));

  svg.append(el('circle', { class: 'dot', cx: sx(lastPoint[0]), cy: sy(lastPoint[1]), r: 4 }));

  if (endLabel) {
    const y = Math.min(floor - 1, Math.max(pad.t + 9, sy(lastPoint[1]) + 3.5));
    svg.append(text(endLabel, {
      x: W - pad.r + 6, y, 'text-anchor': 'start', class: 'axis',
    }));
  }

  // Crosshair and hover marker, invisible until the pointer arrives.
  const cross = el('line', { class: 'crosshair', x1: 0, x2: 0, y1: pad.t, y2: floor, opacity: 0 });
  const marker = el('circle', { class: 'dot', r: 5, opacity: 0, style: 'pointer-events:none' });
  svg.append(cross, marker);

  const tip = document.getElementById('tip');
  const plain = (value) =>
    String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const show = (year, value) => {
    cross.setAttribute('x1', sx(year));
    cross.setAttribute('x2', sx(year));
    cross.setAttribute('opacity', '1');
    marker.setAttribute('cx', sx(year));
    marker.setAttribute('cy', sy(value));
    marker.setAttribute('opacity', '1');
    if (!tip) return;

    tip.hidden = false;
    tip.innerHTML = `${o.label ? `${plain(o.label)}<br>` : ''}<b>${plain(o.format(value))}</b> · ${year}`;

    const frame = box.getBoundingClientRect();
    const ratio = frame.width / W;
    tip.style.left = `${frame.left + sx(year) * ratio}px`;
    tip.style.top = `${frame.top + sy(value) * ratio}px`;
  };

  const hide = () => {
    cross.setAttribute('opacity', '0');
    marker.setAttribute('opacity', '0');
    if (tip) tip.hidden = true;
  };

  const catcher = el('rect', {
    x: pad.l, y: pad.t, width: iw, height: ih, fill: 'transparent', style: 'cursor:crosshair',
  });
  catcher.addEventListener('pointermove', (event) => {
    const frame = svg.getBoundingClientRect();
    const px = ((event.clientX - frame.left) / frame.width) * W;
    let best = points[0];
    for (const point of points) {
      if (Math.abs(sx(point[0]) - px) < Math.abs(sx(best[0]) - px)) best = point;
    }
    show(best[0], best[1]);
  });
  catcher.addEventListener('pointerleave', hide);
  svg.append(catcher);

  // Arrow keys walk the series, so the figures are reachable without a pointer.
  let cursor = points.length - 1;
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    cursor = Math.max(0, Math.min(points.length - 1, cursor + (event.key === 'ArrowRight' ? 1 : -1)));
    show(points[cursor][0], points[cursor][1]);
  });
  svg.addEventListener('blur', hide);

  box.append(svg);
  return box;
}

/* ------------------------------------------------------------- a bar chart */

/**
 * Vertical bars for labelled values. opts: { height, max, format, axisFormat, aria }
 * Long category names are tilted only when there are few enough bars to read
 * them that way; otherwise the labels thin out, because 25 year ticks never fit.
 */
export function barChart(rows, opts = {}) {
  const o = { height: 220, format: (v) => String(v), ...opts };
  const box = document.createElement('div');
  box.className = 'chart';

  if (!Array.isArray(rows) || rows.length === 0) {
    box.innerHTML = '<p class="chart-empty">Nothing to plot here.</p>';
    return box;
  }

  const W = 720;
  const peak = o.max ?? Math.max(...rows.map((r) => r.value), 1) * 1.12;
  const axisFormat = o.axisFormat || o.format;

  const ticks = ticksBetween(0, peak, 4);
  const tickText = ticks.map((v) => String(axisFormat(v)));
  const pad = { t: 16, r: 12, b: 30 };
  pad.l = Math.min(150, Math.max(40, gutterFor(tickText, 10)));

  const slotGuess = (W - pad.l - pad.r) / rows.length;
  let widest = 0;
  for (const row of rows) widest = Math.max(widest, labelWidth(row.label));

  // Tilting a label costs vertical room: a string w wide, turned 38 degrees with
  // its right end on the tick, hangs 0.616w below that point and reaches 0.788w
  // to the left. Tilting is only worth it when the bars are few enough for each
  // to keep a label, a flat label really would not fit under its bar, and the
  // plot still opens wide enough to read once the extra room is paid for. The
  // canvas then grows by exactly that extra rather than squeezing the bars.
  const descent = 4;
  const tiltDrop = Math.ceil(widest * 0.616) + descent + 12;
  const reach = widest * 0.788;
  const firstCentre = pad.l + slotGuess / 2;
  const lastCentre = pad.l + slotGuess * (rows.length - 1) + slotGuess / 2;
  const rotate =
    rows.length <= 12 &&
    widest > slotGuess - 3 &&
    firstCentre - reach >= 2 &&
    lastCentre + descent <= W - 2;

  const H = rotate ? Math.max(o.height, o.height + tiltDrop - Math.round(o.height * 0.34)) : o.height;
  pad.b = rotate ? tiltDrop : 30;

  // Tilted labels share one baseline, set so even the longest sits fully inside.
  const tiltBase = H - descent - 2 - widest * 0.616;

  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const slot = iw / rows.length;
  const barW = Math.min(46, slot * 0.64);

  const svg = el('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': o.aria || o.label || 'Bar chart',
  });

  for (const [i, v] of ticks.entries()) {
    const y = pad.t + ih - (v / peak) * ih;
    svg.append(gridline(pad.l, W - pad.r, y));
    svg.append(text(tickText[i], { x: pad.l - 9, y: y + 3.5, 'text-anchor': 'end', class: 'axis' }));
  }

  // Below the bars: every label when they fit, otherwise every nth with the ends
  // kept. Each one is centred unless that would push it past a plot edge, in
  // which case it slides inward just far enough to stay in the frame.
  const slots = rows.map((row, i) => {
    const centre = pad.l + slot * i + slot / 2;
    const w = labelWidth(row.label);
    const x = Math.min(W - pad.r - w / 2, Math.max(pad.l + w / 2, centre));
    return { row, w, anchor: 'middle', x, centre };
  });
  const printed = rotate ? new Set() : new Set(pickLabels(slots, 6));

  rows.forEach((row, i) => {
    const height = Math.max(1, (row.value / peak) * ih);
    const left = pad.l + slot * i + (slot - barW) / 2;
    const top = pad.t + ih - height;

    const bar = el('rect', {
      class: 'bar', x: left, y: top, width: barW, height, rx: 3, fill: row.color || null,
    });
    const caption = el('title');
    caption.textContent = `${row.label}: ${o.format(row.value)}`;
    bar.append(caption);
    svg.append(bar);

    const { centre, x, anchor, w } = slots[i];

    if (rotate) {
      svg.append(text(row.label, {
        x: centre, y: tiltBase, 'text-anchor': 'end', class: 'axis',
        transform: `rotate(-38 ${centre} ${tiltBase})`,
      }));
    } else if (printed.has(i)) {
      svg.append(text(row.label, { x, y: H - 12, 'text-anchor': anchor, class: 'axis' }));
    }

    // A value earns its pixels only where the slot holds it with a little air,
    // and it is nudged back inside the canvas rather than clipped at an edge.
    const shown = o.format(row.value);
    const tagW = labelWidth(shown);
    if (row.value / peak >= 0.1 && slot >= tagW + 6) {
      const half = tagW / 2;
      const vx = Math.min(W - pad.r - half - 1, Math.max(pad.l + half + 1, centre));
      svg.append(text(shown, {
        x: vx, y: Math.max(pad.t + 9, top - 5), 'text-anchor': 'middle', class: 'axis',
      }));
    }
  });

  box.append(svg);
  return box;
}

/* ---------------------------------------------------------------- a pyramid */

/**
 * Population by age and sex: one bar per band mirrored about the centre, the band
 * name down the middle, and both counts printed at the outer tips. The numbers
 * are absolute people.
 */
export function pyramidChart(years, labels, opts = {}) {
  const box = document.createElement('div');
  box.className = 'chart';

  const bands = Array.isArray(labels) ? labels : [];
  if (bands.length === 0) {
    box.innerHTML = '<p class="chart-empty">No age structure to draw.</p>';
    return box;
  }

  const W = 720;
  const rowH = 18;
  const H = 6 + bands.length * rowH + 26;
  const cx = W / 2;

  const rows = bands.map((label, i) => {
    const band = years?.[i] || {};
    const f = Number(band.f) || 0;
    const m = Number(band.m) || 0;
    return { label, f, m, fText: group(f), mText: group(m) };
  });

  const peak = Math.max(1, ...rows.map((r) => Math.max(r.f, r.m)));

  // The middle gap holds the band names, the outer margins hold the counts: both
  // measured from their own strings, so no figure reaches the canvas edge.
  let bandWidth = 0;
  let countWidth = 0;
  for (const row of rows) {
    bandWidth = Math.max(bandWidth, labelWidth(row.label));
    countWidth = Math.max(countWidth, labelWidth(row.fText), labelWidth(row.mText));
  }
  const gap = Math.max(28, Math.ceil(bandWidth / 2) + 6);
  const margin = Math.min(130, Math.max(30, countWidth + 12));
  const half = Math.max(10, cx - gap - margin);

  const svg = el('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': opts.aria || 'Population by age band and sex',
  });

  rows.forEach((row, i) => {
    const top = 6 + i * rowH;
    const h = rowH - 5;
    const mid = top + h / 2 + 3.5;
    const wf = (row.f / peak) * half;
    const wm = (row.m / peak) * half;

    svg.append(el('rect', {
      x: cx - gap - wf, y: top, width: Math.max(0.6, wf), height: h, rx: 2,
      fill: 'var(--warm)', opacity: '.82',
    }));
    svg.append(el('rect', {
      x: cx + gap, y: top, width: Math.max(0.6, wm), height: h, rx: 2,
      fill: 'var(--accent)', opacity: '.82',
    }));

    svg.append(text(row.label, { x: cx, y: mid, 'text-anchor': 'middle', class: 'axis' }));
    svg.append(text(row.fText, {
      x: Math.max(3, cx - gap - wf - 5), y: mid, 'text-anchor': 'end', class: 'axis',
    }));
    svg.append(text(row.mText, {
      x: Math.min(W - 3, cx + gap + wm + 5), y: mid, 'text-anchor': 'start', class: 'axis',
    }));
  });

  svg.append(text('Women', { x: cx - gap - 3, y: H - 8, 'text-anchor': 'end', class: 'axis' }));
  svg.append(text('Men', { x: cx + gap + 3, y: H - 8, 'text-anchor': 'start', class: 'axis' }));

  box.append(svg);
  return box;
}

/* --------------------------------------------------------------- a sparkline */

/** A bare line for a card or a list row: no axes, no labels, no interaction. */
export function sparkline(points, opts = {}) {
  const W = opts.width || 120;
  const H = opts.height || 32;

  const svg = el('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'sparkline',
    'aria-hidden': 'true',
    preserveAspectRatio: 'none',
  });

  if (!Array.isArray(points) || points.length < 2) return svg;

  const [lo, hi] = extentOf(points.map((p) => p[1]));
  const across = (i) => 1 + (i / (points.length - 1)) * (W - 2);
  const down = (v) => H - 2 - ((v - lo) / (hi - lo || 1)) * (H - 4);

  const path = points
    .map(([, v], i) => `${i ? 'L' : 'M'}${across(i).toFixed(1)},${down(v).toFixed(1)}`)
    .join(' ');

  svg.append(el('path', {
    d: path,
    fill: 'none',
    stroke: opts.color || 'var(--accent)',
    'stroke-width': opts.weight || 1.8,
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
    'vector-effect': 'non-scaling-stroke',
  }));

  return svg;
}

/* ---------------------------------------------------- ranked bars (no canvas) */

/**
 * Horizontal ranked bars built from block elements, for a short comparison list.
 * opts: { format, max }
 */
export function rankedBars(rows, opts = {}) {
  const listing = document.createElement('div');
  listing.className = 'bars';

  const list = Array.isArray(rows) ? rows : [];
  const peak = Math.max(opts.max ?? 0, ...list.map((r) => r.value), 1);
  const fmt = opts.format || ((v) => String(v));

  for (const row of list) {
    const line = document.createElement('div');
    line.className = 'row';

    const name = document.createElement('span');
    name.textContent = row.label;

    const track = document.createElement('span');
    track.className = 'track';
    const fill = document.createElement('span');
    fill.className = row.muted ? 'fill warm' : 'fill';
    fill.style.width = `${Math.max(1, (row.value / peak) * 100)}%`;
    track.append(fill);

    const value = document.createElement('span');
    value.className = 'val';
    value.textContent = fmt(row.value);

    line.append(name, track, value);
    listing.append(line);
  }

  return listing;
}

/* ---------------------------------------------------------- a scatter plot */

/**
 * Two measures, one dot per place, each dot named. opts: { aria, xFormat,
 * yFormat, xMeta, yMeta, width, height, size }
 *
 * The dots are drawn first, then every label is seated around them by
 * `scatterLabels`, which refuses any spot that lands on a dot or on a label
 * already placed. Fewer labels is a far better outcome than a smear.
 */
export function scatterChart(items, opts = {}) {
  const box = document.createElement('div');
  box.className = 'chart';

  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) {
    box.innerHTML = '<p class="chart-empty">Nothing to plot here.</p>';
    return box;
  }

  const W = opts.width || 560;
  const H = opts.height || 340;
  const xFormat = opts.xFormat || ((v) => String(v));
  const yFormat = opts.yFormat || ((v) => String(v));
  const pad = { t: 14, r: 18, b: 40, l: 52 };

  const xs = list.map((p) => p.x);
  const ys = list.map((p) => p.y);
  const [rawX0, rawX1] = extentOf(xs);
  const [rawY0, rawY1] = extentOf(ys);
  // A little air on every side so no dot is welded to the frame.
  const xPad = (rawX1 - rawX0 || Math.abs(rawX1) || 1) * 0.06;
  const yPad = (rawY1 - rawY0 || 1) * 0.08;
  const x0 = rawX0 - xPad;
  const x1 = rawX1 + xPad;
  const y0 = rawY0 - yPad;
  const y1 = rawY1 + yPad;

  // Both gutters are measured: the left from the life-expectancy ticks, the
  // bottom from the income ticks, which are shortened to "1,234k" style.
  const xTicks = ticksBetween(x0, x1, 4);
  const yTicks = ticksBetween(y0, y1, 4);
  const xText = xTicks.map((v) => String(xFormat(v)));
  const yText = yTicks.map((v) => String(yFormat(v)));
  pad.l = Math.min(78, Math.max(34, gutterFor(yText, 10)));
  pad.b = Math.max(34, 26);

  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const sx = (v) => pad.l + ((v - x0) / (x1 - x0 || 1)) * iw;
  const sy = (v) => pad.t + ih - ((v - y0) / (y1 - y0 || 1)) * ih;

  const svg = el('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': opts.aria || 'Scatter plot',
  });

  for (const [i, v] of yTicks.entries()) {
    const y = sy(v);
    svg.append(gridline(pad.l, W - pad.r, y));
    svg.append(text(yText[i], { x: pad.l - 9, y: y + 3.5, 'text-anchor': 'end', class: 'axis' }));
  }

  const bottom = H - 14;
  const xSlots = xTicks.map((v, i) => ({
    label: xText[i],
    w: labelWidth(xText[i]),
    anchor: i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle',
    x: sx(v),
  }));
  for (const i of pickLabels(xSlots, 8)) {
    svg.append(text(xSlots[i].label, {
      x: xSlots[i].x, y: bottom, 'text-anchor': xSlots[i].anchor, class: 'axis',
    }));
  }

  // One dot per place; the highlighted one (Indonesia) is larger and solid.
  const dots = list.map((p) => ({
    x: sx(p.x),
    y: sy(p.y),
    r: p.highlight ? 6.5 : 4.4,
    point: p,
  }));
  for (const dot of dots) {
    const marker = el('circle', {
      cx: dot.x.toFixed(2),
      cy: dot.y.toFixed(2),
      r: dot.r,
      fill: dot.point.highlight ? '#b4632a' : 'var(--accent)',
      opacity: dot.point.highlight ? 1 : 0.62,
    });
    const caption = el('title');
    caption.textContent = `${dot.point.label}: ${xFormat(dot.point.x)}, ${yFormat(dot.point.y)}`;
    marker.append(caption);
    svg.append(marker);
  }

  const seats = scatterLabels(
    dots.map((d) => ({ x: d.x, y: d.y, r: d.r, label: d.point.label, highlight: d.point.highlight })),
    {
      bounds: { left: pad.l - 2, right: W - pad.r + 2, top: pad.t + 2, bottom: pad.t + ih - 2 },
      size: 10,
      gap: 5,
    },
  );

  for (const seat of seats) {
    const bold = dots.find((d) => d.point.label === seat.label)?.point.highlight;
    svg.append(text(seat.label, {
      x: seat.x, y: seat.y, 'text-anchor': seat.anchor, class: 'axis',
      style: bold ? 'font-weight:700;fill:var(--ink)' : '',
    }));
  }

  box.append(svg);
  return box;
}

/* --------------------------------------------- point labels without overlap */

/**
 * Seat a label for each point where it touches neither another label nor a dot.
 * The order of attempts is deliberate — below the point, above it, to the right,
 * to the left — and each direction is retried with more clearance before the next
 * is tried. A label with no legal seat is dropped rather than drawn on a neighbour.
 *
 * items: [{ x, y, label, r }] in SVG coordinates.
 * opts:  { bounds: { left, right, top, bottom }, size, gap }
 * returns [{ label, x, y, anchor }]
 */
export function scatterLabels(items, opts = {}) {
  const list = Array.isArray(items) ? items : [];
  const size = opts.size ?? 11;
  const gap = opts.gap ?? 4;
  const bounds = opts.bounds || { left: 0, right: 720, top: 0, bottom: 400 };
  const step = size + 1.5;

  const boxes = list.map((item) => ({
    x0: item.x - (item.r ?? 4) - 1,
    x1: item.x + (item.r ?? 4) + 1,
    y: item.y,
    dot: true,
  }));

  const clear = (x0, x1, y) =>
    x0 >= bounds.left &&
    x1 <= bounds.right &&
    y - size >= bounds.top &&
    y <= bounds.bottom &&
    !boxes.some((b) => Math.abs(b.y - y) < (b.dot ? size + 0.5 : size + 1.5) && x0 < b.x1 + gap && x1 > b.x0 - gap);

  const placed = [];

  // Points are seated from the top of the plot downwards, which keeps the labels
  // of a rising scatter in a stable place from one year to the next.
  for (const item of [...list].sort((a, b) => a.y - b.y)) {
    const w = labelWidth(item.label);
    const r = (item.r ?? 4) + 2;
    const seats = [];

    for (let push = 0; push < 3; push++) {
      seats.push({ x: item.x, y: item.y + r + size + push * step, anchor: 'middle' });
      seats.push({ x: item.x, y: item.y - r - push * step, anchor: 'middle' });
      seats.push({ x: item.x + r + gap + push * step, y: item.y + 3.5, anchor: 'start' });
      seats.push({ x: item.x - r - gap - push * step, y: item.y + 3.5, anchor: 'end' });
    }

    let seat = null;
    for (const option of seats) {
      const [x0, x1] = spanOf({ x: option.x, w, anchor: option.anchor });
      if (!clear(x0, x1, option.y)) continue;
      seat = { ...option, x0, x1 };
      break;
    }
    if (!seat) continue;

    boxes.push({ x0: seat.x0, x1: seat.x1, y: seat.y, dot: false });
    placed.push({ label: item.label, x: seat.x, y: seat.y, anchor: seat.anchor });
  }

  return placed;
}
