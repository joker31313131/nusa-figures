// Charts drawn as plain SVG: a line chart with a crosshair, a bar chart, a two-sided
// population pyramid and a sparkline. No library, no canvas: the numbers are the only truth,
// and the markup is readable in the page source.

const NS = 'http://www.w3.org/2000/svg';

export function el(name, attrs = {}, children = []) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    node.setAttribute(k, String(v));
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined) continue;
    node.append(child);
  }
  return node;
}

function text(content, attrs) {
  const node = el('text', attrs);
  node.textContent = content;
  return node;
}

/** A "nice" step for an axis of roughly `count` labels. */
function niceStep(range, count) {
  const raw = range / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1;
  return step * mag;
}

/**
 * Rough pixel width of a label at the chart's axis size (10.5px sans), so an axis
 * can reserve exactly the room its own ticks need instead of a guessed constant.
 */
export function labelWidth(text) {
  return String(text).length * 6.1 + 4;
}

/** Widest of a set of labels, and the left gutter that keeps it inside the canvas. */
export function gutterFor(labels, extra = 8) {
  let widest = 0;
  for (const l of labels) widest = Math.max(widest, labelWidth(l));
  return Math.ceil(widest + extra);
}

function extentOf(values) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!Number.isFinite(lo)) return [0, 1];
  if (lo === hi) return [lo - Math.abs(lo || 1) * 0.1, hi + Math.abs(hi || 1) * 0.1];
  return [lo, hi];
}

/**
 * A line chart over [year, value] pairs.
 * opts: { label, unit, dec, height, ticks, zero, format }
 */
export function lineChart(points, opts) {
  const o = { height: 240, ticks: 5, format: (v) => String(v), ...opts };
  const wrap = document.createElement('div');
  wrap.className = 'chart';

  if (!points || points.length < 2) {
    wrap.innerHTML = '<p class="chart-empty">Not enough observations for a trend line.</p>';
    return wrap;
  }

  const W = 720;
  const H = o.height;
  const pad = { t: 14, r: 16, b: 26, l: 54 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;

  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  let [y0, y1] = extentOf(ys);
  if (o.zero) {
    y0 = Math.min(0, y0);
    y1 = Math.max(0, y1);
  }
  const padY = (y1 - y0) * 0.08;
  y0 -= padY;
  y1 += padY;
  if (o.zero && y0 < 0 && Math.min(...ys) >= 0) y0 = 0;

  // The y gutter is measured from the widest tick it will actually print, so a
  // long value such as "$50,590" is never clipped by the canvas edge.
  const axisFmt = o.axisFormat || o.format;
  const step = niceStep(y1 - y0, o.ticks);
  const first = Math.ceil(y0 / step) * step;
  const yTicks = [];
  for (let v = first; v <= y1 + 1e-9; v += step) yTicks.push(v);
  pad.l = Math.max(38, Math.min(96, gutterFor(yTicks.map(axisFmt), 10)));
  const iw2 = W - pad.l - pad.r;

  const sx = (x) => (x1 === x0 ? pad.l + iw2 / 2 : pad.l + ((x - x0) / (x1 - x0)) * iw2);
  const sy = (y) => pad.t + ih - ((y - y0) / (y1 - y0)) * ih;

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: '0', 'aria-label': o.aria || o.label || 'Trend chart' });

  const defs = el('defs');
  const grad = el('linearGradient', { id: 'areaFill', x1: '0', y1: '0', x2: '0', y2: '1' });
  grad.append(el('stop', { offset: '0%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.26' }));
  grad.append(el('stop', { offset: '100%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.02' }));
  defs.append(grad);
  svg.append(defs);

  // y grid and labels
  for (const v of yTicks) {
    const y = sy(v);
    svg.append(el('line', { class: 'gridline', x1: pad.l, x2: W - pad.r, y1: y, y2: y }));
    svg.append(text(axisFmt(v), { x: pad.l - 8, y: y + 3.5, 'text-anchor': 'end', class: 'axis' }));
  }
  if (y0 < 0 && y1 > 0) {
    const y = sy(0);
    svg.append(el('line', { class: 'zeroline', x1: pad.l, x2: W - pad.r, y1: y, y2: y }));
  }

  // x labels: at most 7, always the first and last, each pulled inside the plot
  const spanX = x1 - x0;
  const stride = Math.max(1, Math.ceil(spanX / 6));
  for (let x = x0; x <= x1; x++) {
    const isFirst = x === x0;
    const isLast = x === x1;
    if (!isFirst && !isLast && (x - x0) % stride !== 0) continue;
    if (!isFirst && !isLast && x1 - x < stride * 0.7) continue;
    svg.append(text(String(x), {
      x: isFirst ? sx(x) + 1 : isLast ? sx(x) - 1 : sx(x),
      y: H - 8,
      'text-anchor': isFirst ? 'start' : isLast ? 'end' : 'middle',
      class: 'axis',
    }));
  }

  // area + line
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(2)},${sy(y).toFixed(2)}`).join(' ');
  const areaD = `${d} L${sx(points[points.length - 1][0]).toFixed(2)},${(pad.t + ih).toFixed(2)} L${sx(points[0][0]).toFixed(2)},${(pad.t + ih).toFixed(2)} Z`;
  svg.append(el('path', { class: 'series-area', d: areaD }));
  svg.append(el('path', { class: 'series-line', d }));

  // last point marker
  const last = points[points.length - 1];
  svg.append(el('circle', { class: 'dot', cx: sx(last[0]), cy: sy(last[1]), r: 4 }));

  // crosshair + hover targets
  const cross = el('line', { class: 'crosshair', y1: pad.t, y2: pad.t + ih, x1: 0, x2: 0, opacity: 0 });
  const hoverDot = el('circle', { class: 'dot', r: 5, opacity: 0, style: 'pointer-events:none' });
  svg.append(cross, hoverDot);

  const tip = document.getElementById('tip');
  const show = (evt, x, y) => {
    cross.setAttribute('x1', sx(x));
    cross.setAttribute('x2', sx(x));
    cross.setAttribute('opacity', '1');
    hoverDot.setAttribute('cx', sx(x));
    hoverDot.setAttribute('cy', sy(y));
    hoverDot.setAttribute('opacity', '1');
    if (!tip) return;
    tip.hidden = false;
    tip.innerHTML = `${o.label ? `${o.label}<br>` : ''}<b>${o.format(y)}</b> · ${x}`;
    const box = wrap.getBoundingClientRect();
    const scale = box.width / W;
    tip.style.left = `${box.left + sx(x) * scale}px`;
    tip.style.top = `${box.top + sy(y) * scale}px`;
  };
  const hide = () => {
    cross.setAttribute('opacity', '0');
    hoverDot.setAttribute('opacity', '0');
    if (tip) tip.hidden = true;
  };

  const hit = el('rect', { x: pad.l, y: pad.t, width: iw2, height: ih, fill: 'transparent', style: 'cursor:crosshair' });
  hit.addEventListener('pointermove', (evt) => {
    const box = svg.getBoundingClientRect();
    const px = ((evt.clientX - box.left) / box.width) * W;
    let best = points[0];
    for (const p of points) if (Math.abs(sx(p[0]) - px) < Math.abs(sx(best[0]) - px)) best = p;
    show(evt, best[0], best[1]);
  });
  hit.addEventListener('pointerleave', hide);
  svg.append(hit);

  // keyboard: arrows walk the series
  let cursor = points.length - 1;
  svg.addEventListener('keydown', (evt) => {
    if (evt.key !== 'ArrowLeft' && evt.key !== 'ArrowRight') return;
    evt.preventDefault();
    cursor = Math.max(0, Math.min(points.length - 1, cursor + (evt.key === 'ArrowRight' ? 1 : -1)));
    show(null, points[cursor][0], points[cursor][1]);
  });
  svg.addEventListener('blur', hide);

  wrap.append(svg);
  return wrap;
}

/** A bar chart of labelled values. opts: {format, height, max} */
export function barChart(rows, opts = {}) {
  const o = { height: 220, format: (v) => String(v), ...opts };
  const wrap = document.createElement('div');
  wrap.className = 'chart';
  if (!rows.length) {
    wrap.innerHTML = '<p class="chart-empty">No data.</p>';
    return wrap;
  }
  const W = 720;
  const H = o.height;
  const max = o.max ?? Math.max(...rows.map((r) => r.value)) * 1.12;
  const axisFmt = o.axisFormat || o.format;

  // Both gutters are measured, not guessed: the left one from the widest tick it
  // will print, the bottom one from the longest bar label, rotated only when the
  // flat version would run into its neighbour.
  const step = niceStep(max, 4);
  const ticks = [];
  for (let v = 0; v <= max + 1e-9; v += step) ticks.push(v);
  const longest = rows.reduce((m, r) => Math.max(m, labelWidth(r.label)), 0);
  const many = rows.length > 7;
  const bwGuess = (W - 52) / rows.length;
  // Rotate only when the flat label really cannot fit under its own bar *and* there
  // are few enough bars that every one still deserves a label. Otherwise the honest
  // fix is to thin the labels out: 25 year ticks never read at 26px apart.
  const rotate = many && longest > bwGuess * 0.95 && rows.length <= 14;
  const angle = rotate ? -38 : 0;
  const perLabel = rotate ? longest * 0.62 : longest * 1.06;
  const stride = Math.max(1, Math.ceil(perLabel / bwGuess));
  const drop = rotate ? Math.min(70, Math.ceil(longest * 0.62) + 14) : 34;
  const pad = { t: 16, r: 12, b: drop, l: Math.min(104, Math.max(40, gutterFor(ticks.map(axisFmt), 10))) };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.aria || o.label || 'Bar chart' });
  for (const v of ticks) {
    const y = pad.t + ih - (v / max) * ih;
    svg.append(el('line', { class: 'gridline', x1: pad.l, x2: W - pad.r, y1: y, y2: y }));
    svg.append(text(axisFmt(v), { x: pad.l - 8, y: y + 3.5, 'text-anchor': 'end', class: 'axis' }));
  }
  const bw = iw / rows.length;
  const barW = Math.min(46, bw * 0.64);
  rows.forEach((row, i) => {
    const h = Math.max(1, (row.value / max) * ih);
    const x = pad.l + bw * i + (bw - barW) / 2;
    const rect = el('rect', {
      class: 'bar', x, y: pad.t + ih - h, width: barW, height: h, rx: 3,
      fill: row.color || null,
    });
    const title = el('title');
    title.textContent = `${row.label}: ${o.format(row.value)}`;
    rect.append(title);
    svg.append(rect);
    const cx = pad.l + bw * i + bw / 2;
    const isLast = i === rows.length - 1;
    if (rotate) {
      svg.append(text(row.label, {
        x: cx, y: H - 12, 'text-anchor': 'end', class: 'axis',
        transform: `rotate(${angle} ${cx} ${H - 12})`,
      }));
    } else if (i % stride === 0 || isLast) {
      // Only every `stride`-th tick prints; the last one is always kept and anchored
      // inward so it cannot poke out of the right edge.
      const anchor = isLast && i % stride !== 0 ? 'end' : 'middle';
      svg.append(text(row.label, {
        x: anchor === 'end' ? cx + bw / 2 : cx, y: H - 12, 'text-anchor': anchor, class: 'axis',
      }));
    }
    // A value only earns its pixel budget when the bar is wide enough to hold it.
    if (row.value / max > 0.14 && bw >= labelWidth(o.format(row.value)) + 6) {
      const shown = o.format(row.value);
      const halfW = labelWidth(shown) / 2;
      const vx = Math.max(pad.l + halfW, Math.min(W - pad.r - halfW, cx));
      svg.append(text(shown, {
        x: vx, y: pad.t + ih - h - 5, 'text-anchor': 'middle', class: 'axis',
      }));
    }
  });
  wrap.append(svg);
  return wrap;
}

/** A population pyramid: bands top-down, women left, men right, in absolute people. */
export function pyramidChart(years, labels, opts = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'chart';
  const W = 720;
  const rowH = 17;
  const H = labels.length * rowH + 34;
  const pad = { t: 10, r: 12, b: 24, l: 12 };
  const half = (W - pad.l - pad.r) / 2 - 34;
  const cx = W / 2;

  const max = Math.max(
    1,
    ...years.flatMap((band) => [band.f || 0, band.m || 0]),
  );

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': opts.aria || 'Population by age and sex' });
  labels.forEach((label, i) => {
    const y = pad.t + i * rowH;
    const band = years[i] || {};
    const wf = ((band.f || 0) / max) * half;
    const wm = ((band.m || 0) / max) * half;
    svg.append(el('rect', { x: cx - 30 - wf, y, width: wf, height: rowH - 4, rx: 2, fill: 'var(--warm)', opacity: '.82' }));
    svg.append(el('rect', { x: cx + 30, y, width: wm, height: rowH - 4, rx: 2, fill: 'var(--accent)', opacity: '.82' }));
    svg.append(text(label, { x: cx, y: y + rowH - 7, 'text-anchor': 'middle', class: 'axis' }));
  });
  svg.append(text('Women', { x: cx - 34, y: H - 6, 'text-anchor': 'end', class: 'axis' }));
  svg.append(text('Men', { x: cx + 34, y: H - 6, 'text-anchor': 'start', class: 'axis' }));
  wrap.append(svg);
  return wrap;
}

/** A tiny line, no axes: for a card or a list row. */
export function sparkline(points, opts = {}) {
  const W = opts.width || 120;
  const H = opts.height || 32;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'sparkline', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
  if (!points || points.length < 2) return svg;
  const ys = points.map((p) => p[1]);
  const [lo, hi] = extentOf(ys);
  const sx = (i) => (i / (points.length - 1)) * (W - 2) + 1;
  const sy = (v) => H - 2 - ((v - lo) / (hi - lo || 1)) * (H - 4);
  const d = points.map(([, v], i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
  svg.append(el('path', {
    d, fill: 'none', stroke: opts.color || 'var(--accent)', 'stroke-width': opts.weight || 1.8,
    'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke',
  }));
  return svg;
}

/** Horizontal ranked bars, for a small "top 5" comparison. */
export function rankedBars(rows, opts = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'bars';
  const max = Math.max(...rows.map((r) => r.value), 1);
  for (const row of rows) {
    const line = document.createElement('div');
    line.className = 'row';
    const name = document.createElement('span');
    name.textContent = row.label;
    const track = document.createElement('span');
    track.className = 'track';
    const fill = document.createElement('span');
    fill.className = `fill${row.muted ? ' warm' : ''}`;
    fill.style.width = `${Math.max(1, (row.value / max) * 100)}%`;
    track.append(fill);
    const val = document.createElement('span');
    val.className = 'val';
    val.textContent = (opts.format || String)(row.value);
    line.append(name, track, val);
    wrap.append(line);
  }
  return wrap;
}
