// The regional comparison: one metric, all ten ASEAN members, a ranked chart you can sort and
// a year slider, plus a scatter of income against life expectancy that shows where Indonesia
// sits in the neighbourhood.

import { chartSlot, crumbs, esc, panel } from '../html.js';
import { compact, num, usd } from '../format.js';
import { meta, peerAt, peerBlock, peerRanking, peers } from '../registry.js';
import { barChart, gutterFor, labelWidth, lineChart } from '../charts.js';

const METRICS = [
  ['pop.total', 'Population', (v) => compact(v, 2)],
  ['gdp.nominal', 'GDP, current US$', (v) => usd(v, 0)],
  ['gdp.pc', 'GDP per person', (v) => usd(v, 0)],
  ['gdp.growth', 'GDP growth, % a year', (v) => `${num(v, 1)}%`],
  ['pop.life', 'Life expectancy, years', (v) => num(v, 1)],
  ['infra.internet', 'Internet users, % of people', (v) => `${num(v, 1)}%`],
  ['pop.urban', 'Urban population, %', (v) => `${num(v, 1)}%`],
  ['lab.unemployment', 'Unemployment, % of labour force', (v) => `${num(v, 1)}%`],
];

const COLORS = ['#0f6f6b', '#b4632a', '#3f6ea8', '#7c4d8c', '#4a8a3a', '#a8503f', '#2f7f8c', '#8a7b3a', '#5d6b7f', '#9a5a86'];

export function compareView(query) {
  const metricKey = METRICS.some(([k]) => k === query.get('m')) ? query.get('m') : 'gdp.pc';
  const entry = METRICS.find(([k]) => k === metricKey);
  const [, label, fmt] = entry;
  const block = peerBlock(metricKey);
  const years = [...new Set(Object.values(block.data).flatMap((rows) => Object.keys(rows).map(Number)))].sort((a, b) => a - b);
  const latestYear = years[years.length - 1];
  const year = clamp(query.get('y'), years[0], latestYear);

  const rank = peers
    .map(([iso, name]) => {
      const v = peerAt(metricKey, iso, year);
      return { iso, name, year: v ? v[0] : null, value: v ? v[1] : null };
    })
    .filter((r) => r.value !== null)
    .sort((a, b) => b.value - a.value);

  const rows = rank.map((r, i) => ({
    label: r.name,
    value: r.value,
    color: r.iso === 'IDN' ? '#b4632a' : COLORS[i % COLORS.length],
  }));

  const income = peerAt('gdp.pc', 'IDN', year);
  const life = peerAt('pop.life', 'IDN', year);

  const scatter = peers
    .map(([iso, name]) => {
      const g = peerAt('gdp.pc', iso, year);
      const l = peerAt('pop.life', iso, year);
      return g && l ? { iso, name, x: g[1], y: l[1], xYear: g[0], yYear: l[0] } : null;
    })
    .filter(Boolean);

  return {
    title: `Indonesia among ASEAN peers — Nusa Figures`,
    html: `
${crumbs([{ label: 'Overview', path: '/' }, { label: 'Region' }])}
<p class="eyebrow">Regional comparison · ASEAN</p>
<h1>Indonesia among its neighbours</h1>
<p class="lede">Ten South-East Asian economies on the same measure, same year, same source. Indonesia is the largest by population and output, middle of the pack per person — and the country with the widest gap between those two facts.</p>

<section class="section">
  ${panel(`Ranking: ${esc(label)}, ${year}`, `
    <div class="controls" style="margin-bottom:.9rem">
      <label class="field"><span>Measure</span>
        <select id="metric">
          ${METRICS.map(([k, text]) => `<option value="${k}"${k === metricKey ? ' selected' : ''}>${esc(text)}</option>`).join('')}
        </select>
      </label>
      <label class="field" style="min-width:230px"><span>Year: <b id="year-out">${year}</b></span>
        <input type="range" id="year" min="${years[0]}" max="${latestYear}" step="1" value="${year}">
      </label>
      <span class="small" style="margin-left:auto">${rank.length} countries reporting</span>
    </div>
    ${chartSlot('rank')}
    <div class="table-wrap" style="margin-top:1rem"><table>
      <thead><tr><th>#</th><th>Country</th><th class="n">${esc(label)}</th><th class="n">Year</th></tr></thead>
      <tbody>${rank.map((r, i) => `<tr${r.iso === 'IDN' ? ' style="background:var(--warm-soft)"' : ''}><td>${i + 1}</td><td>${esc(r.name)}${r.iso === 'IDN' ? ' <span class="pill">ID</span>' : ''}</td><td class="n">${fmt(r.value)}</td><td class="n">${r.year}</td></tr>`).join('')}</tbody>
    </table></div>`, { note: 'Indonesia in amber, ranked among the ten ASEAN member states; the year each country reports may differ by one.' })}
</section>

<section class="section grid two">
  ${panel('Income and lives, side by side', `${chartSlot('scatter')}
    <div class="legend"><span>Horizontal: GDP per person, constant 2015 US$</span><span>Vertical: life expectancy, years</span></div>`,
    { note: 'Each dot is one ASEAN country in the chosen year; Indonesia is the larger amber dot.' })}
  ${panel('What the region shares', `
    <div class="facts">
      <div class="fact"><dt>ASEAN population</dt><dd>${compact(peers.reduce((a, [iso]) => a + (peerAt('pop.total', iso, year)?.[1] || 0), 0), 2)}</dd></div>
      <div class="fact"><dt>Indonesia’s share of ASEAN output</dt><dd>${(() => {
        const total = peers.reduce((a, [iso]) => a + (peerAt('gdp.nominal', iso, year)?.[1] || 0), 0);
        const mine = peerAt('gdp.nominal', 'IDN', year)?.[1] || 0;
        return total ? `${num((mine / total) * 100, 1)}%` : '—';
      })()}</dd></div>
      <div class="fact"><dt>Indonesia’s population share</dt><dd>${(() => {
        const total = peers.reduce((a, [iso]) => a + (peerAt('pop.total', iso, year)?.[1] || 0), 0);
        const mine = peerAt('pop.total', 'IDN', year)?.[1] || 0;
        return total ? `${num((mine / total) * 100, 1)}%` : '—';
      })()}</dd></div>
      <div class="fact"><dt>GDP per person, Indonesia</dt><dd>${income ? usd(income[1], 0) : '—'}</dd></div>
      <div class="fact"><dt>Life expectancy, Indonesia</dt><dd>${life ? `${num(life[1], 1)} yrs` : '—'}</dd></div>
    </div>
    <p class="src">World Bank WDI, ASEAN member states, ${years[0]}–${latestYear}. Comparisons use each country’s own latest report at or before ${year}, so a bar may lag the year by one.</p>`, { note: 'Shares are computed from the same peer table the chart uses.' })}
</section>

<section class="section">
  ${panel('Two decades of divergence', `${chartSlot('trend')}
    <div class="legend">${peers.slice(0, 5).map(([, name], i) => `<span><i style="background:${COLORS[i]}"></i>${esc(name)}</span>`).join('')}</div>`,
    { note: 'GDP per person for the five largest ASEAN economies, each line its own colour.' })}
</section>`,
    mount(root) {
      const host = root.querySelector('[data-chart="rank"]');
      host.append(rankChart(rows, fmt));

      const sc = root.querySelector('[data-chart="scatter"]');
      sc.append(scatterPlot(scatter, year));

      const tr = root.querySelector('[data-chart="trend"]');
      tr.append(multiLine(peers.slice(0, 5), years[0], latestYear));

      root.querySelector('#metric')?.addEventListener('change', (e) => {
        location.hash = `#/compare?m=${e.target.value}&y=${year}`;
      });
      const slider = root.querySelector('#year');
      slider?.addEventListener('input', () => {
        root.querySelector('#year-out').textContent = slider.value;
      });
      slider?.addEventListener('change', () => {
        location.hash = `#/compare?m=${metricKey}&y=${slider.value}`;
      });
    },
  };
}

/** A horizontal ranked bar chart: name on the left, bar, value at the end. */
function rankChart(rows, fmt) {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 720;
  const rowH = 30;
  const H = rows.length * rowH + 16;

  // Three columns are measured from the text they hold: the longest country name
  // on the left, the bars in the middle, and a fixed value column on the right.
  // Nothing is clipped and no bar pushes its figure past the canvas edge.
  const values = rows.map((r) => fmt(r.value));
  const padL = Math.max(56, Math.min(180, gutterFor(rows.map((r) => r.label), 14)));
  const valCol = Math.max(46, Math.min(140, gutterFor(values, 12)));
  const pad = { t: 8, r: valCol, b: 8, l: padL };
  const iw = W - pad.l - pad.r;
  const max = Math.max(...rows.map((r) => r.value), 1) * 1.02;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Ranking of ASEAN countries');

  const mk = (name, attrs) => {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  const label = (content, attrs) => {
    const n = mk('text', attrs);
    n.textContent = content;
    n.setAttribute('class', 'axis');
    return n;
  };

  rows.forEach((row, i) => {
    const y = pad.t + i * rowH;
    const w = Math.max(2, (row.value / max) * iw);
    const isId = row.label === 'Indonesia';
    svg.append(mk('rect', {
      x: pad.l, y: y + 5, width: iw, height: rowH - 12, rx: 4, fill: 'var(--paper-2)',
    }));
    const bar = mk('rect', {
      x: pad.l, y: y + 5, width: w, height: rowH - 12, rx: 4,
      fill: isId ? '#b4632a' : 'var(--accent)', opacity: isId ? 1 : 0.78,
    });
    const title = mk('title', {});
    title.textContent = `${row.label}: ${fmt(row.value)}`;
    bar.append(title);
    svg.append(bar);
    svg.append(label(row.label, {
      x: pad.l - 10, y: y + rowH / 2 + 3, 'text-anchor': 'end',
      style: isId ? 'font-weight:700;fill:var(--ink)' : '',
    }));
    // The value sits just past the bar, but never closer than the right gutter
    // allows, so a long figure ("$94,897") stays inside the canvas.
    const valText = fmt(row.value);
    const valX = Math.min(pad.l + w + 9, W - pad.r + 4);
    svg.append(label(valText, {
      x: valX, y: y + rowH / 2 + 3, 'text-anchor': 'start',
      style: isId ? 'font-weight:700;fill:var(--ink)' : 'fill:var(--ink-2)',
    }));
  });
  return svg;
}

function clamp(raw, lo, hi) {
  if (raw === null || raw === undefined || raw === '') return hi;
  const n = Number(raw);
  if (!Number.isFinite(n)) return hi;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

/** A hand-drawn scatter, since the chart kit only does lines and bars. */
function scatterPlot(points, year) {
  const NS = 'http://www.w3.org/2000/svg';
  // A narrower viewBox than the other charts: this panel is half-width, so a
  // 720-unit canvas would shrink the axis type below the size that reads on screen.
  const W = 560;
  const H = 340;
  const pad = { t: 14, r: 18, b: 40, l: 52 };
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `GDP per person against life expectancy, ASEAN, ${year}`);

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x0 = Math.min(...xs) * 0.92;
  const x1 = Math.max(...xs) * 1.04;
  const y0 = Math.min(...ys) - 1.5;
  const y1 = Math.max(...ys) + 1;

  // Thousands, not "26 thousand": five ticks have to sit side by side under a
  // half-width panel without touching each other.
  const kFmt = (v) => (Math.abs(v) >= 1000 ? `$${num(v / 1000, 0)}k` : `$${num(v, 0)}`);
  const yLabels = [0, 1, 2, 3, 4].map((i) => num(y0 + ((y1 - y0) / 4) * i, 0));
  pad.l = Math.max(34, Math.min(70, gutterFor(yLabels, 10)));

  const sx = (v) => pad.l + ((v - x0) / (x1 - x0)) * (W - pad.l - pad.r);
  const sy = (v) => H - pad.b - ((v - y0) / (y1 - y0)) * (H - pad.t - pad.b);

  const mk = (name, attrs) => {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  const label = (content, attrs) => {
    const n = mk('text', attrs);
    n.textContent = content;
    n.setAttribute('class', 'axis');
    return n;
  };

  for (let i = 0; i <= 4; i++) {
    const v = y0 + ((y1 - y0) / 4) * i;
    svg.append(mk('line', { class: 'gridline', x1: pad.l, x2: W - pad.r, y1: sy(v), y2: sy(v) }));
    svg.append(label(num(v, 0), { x: pad.l - 8, y: sy(v) + 3.5, 'text-anchor': 'end' }));
  }
  for (let i = 0; i <= 4; i++) {
    const v = x0 + ((x1 - x0) / 4) * i;
    const anchor = i === 0 ? 'start' : i === 4 ? 'end' : 'middle';
    svg.append(label(kFmt(v), { x: sx(v), y: H - 14, 'text-anchor': anchor }));
  }

  // Dots first, then their labels on top of them.
  const dots = [];
  for (const p of points) {
    const isId = p.iso === 'IDN';
    const r = isId ? 6.5 : 4.4;
    dots.push({ cx: sx(p.x), cy: sy(p.y), r });
    svg.append(mk('circle', {
      cx: sx(p.x), cy: sy(p.y), r,
      fill: isId ? '#b4632a' : 'var(--accent)', opacity: isId ? 1 : 0.62,
    }));
  }

  // Point labels get a declutter pass. A label is a box, not a point: each candidate
  // position is rejected when it lands on an already-placed label *or* on any dot,
  // which is what put "Laos" and "Cambodia" straight through their own markers.
  const boxes = [];
  for (const b of dots) {
    boxes.push({ x0: b.cx - b.r - 1, x1: b.cx + b.r + 1, y: b.cy, dot: true });
  }
  const STEP = 12.5;
  const collides = (x0b, x1b, yb) =>
    boxes.some((b) => Math.abs(b.y - yb) < (b.dot ? 11 : 12.5) && x0b < b.x1 + 4 && x1b > b.x0 - 4);

  for (const p of [...points].sort((a, b) => a.y - b.y)) {
    const isId = p.iso === 'IDN';
    const cx = sx(p.x);
    const cy = sy(p.y);
    const w = labelWidth(p.name);
    const gap = isId ? 9 : 7;

    let chosen = null;
    // Candidate slots, nearest first: alternate right/left, and step down, then up.
    const slots = [];
    for (let k = 0; k < 14; k++) {
      const dy = Math.ceil(k / 2) * STEP * (k % 2 === 0 ? 1 : -1);
      slots.push(dy);
    }
    for (const dy of slots) {
      if (chosen) break;
      const ay = cy + 3.5 + dy;
      if (ay < pad.t + 4 || ay > H - pad.b + 2) continue;
      const sides = [['start', cx + gap], ['end', cx - gap]];
      for (const [anchor, ax] of sides) {
        const x0b = anchor === 'start' ? ax : ax - w;
        const x1b = anchor === 'start' ? ax + w : ax;
        if (x0b < pad.l - 2 || x1b > W - pad.r + 2) continue;
        if (collides(x0b, x1b, ay)) continue;
        chosen = { anchor, ax, ay, x0b, x1b };
        break;
      }
    }
    if (!chosen) {
      const anchor = 'start';
      const ax = cx + gap;
      chosen = { anchor, ax, ay: cy + 3.5, x0b: ax, x1b: ax + w };
    }
    boxes.push({ x0: chosen.x0b, x1: chosen.x1b, y: chosen.ay });
    svg.append(label(p.name, {
      x: chosen.ax, y: chosen.ay, 'text-anchor': chosen.anchor,
      style: isId ? 'font-weight:700;fill:var(--ink)' : '',
    }));
  }
  return svg;
}

/** Several series on one canvas, each scaled to the shared y range. */
function multiLine(countries, from, to) {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 720;
  const H = 260;
  const pad = { t: 14, r: 14, b: 28, l: 56 };
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `GDP per person for five ASEAN countries, ${from} to ${to}`);

  const data = countries.map(([iso, name], i) => {
    const rows = [];
    for (let y = from; y <= to; y++) {
      const v = peerAt('gdp.pc', iso, y);
      if (v) rows.push([v[0], v[1]]);
    }
    return { iso, name, rows, color: COLORS[i % COLORS.length] };
  });

  const all = data.flatMap((d) => d.rows.map(([, v]) => v));
  const y0 = Math.min(...all) * 0.9;
  const y1 = Math.max(...all) * 1.06;

  // The y gutter is measured from the widest tick label it will print, so
  // "US$50,590" is not clipped by the left edge of the canvas.
  const yTicks = [0, 1, 2, 3, 4].map((i) => y0 + ((y1 - y0) / 4) * i);
  pad.l = Math.max(44, Math.min(100, gutterFor(yTicks.map((v) => usd(v, 0)), 10)));

  const sx = (v) => pad.l + ((v - from) / (to - from)) * (W - pad.l - pad.r);
  const sy = (v) => H - pad.b - ((v - y0) / (y1 - y0)) * (H - pad.t - pad.b);

  const mk = (name, attrs) => {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  const label = (content, attrs) => {
    const n = mk('text', attrs);
    n.textContent = content;
    n.setAttribute('class', 'axis');
    return n;
  };

  for (const v of yTicks) {
    svg.append(mk('line', { class: 'gridline', x1: pad.l, x2: W - pad.r, y1: sy(v), y2: sy(v) }));
    svg.append(label(usd(v, 0), { x: pad.l - 8, y: sy(v) + 3.5, 'text-anchor': 'end' }));
  }
  // Year ticks: the stride widens on a narrow panel so consecutive labels keep a
  // gap; the first and last are anchored inside the plot rather than centred on it.
  const spanYears = to - from;
  const strideYears = Math.max(2, Math.ceil(spanYears / 5 / 2) * 2);
  const tickYears = [];
  for (let y = from; y <= to; y += strideYears) tickYears.push(y);
  if (tickYears[tickYears.length - 1] !== to) tickYears.push(to);
  tickYears.forEach((y, i) => {
    const last = i === tickYears.length - 1;
    svg.append(label(String(y), {
      x: last ? sx(y) - 2 : sx(y), y: H - 10,
      'text-anchor': last ? 'end' : 'middle',
    }));
  });
  for (const d of data) {
    if (d.rows.length < 2) continue;
    const path = d.rows.map(([y, v], i) => `${i ? 'L' : 'M'}${sx(y).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
    svg.append(mk('path', {
      d: path, fill: 'none', stroke: d.color, 'stroke-width': d.iso === 'IDN' ? 2.8 : 1.7,
      'stroke-linejoin': 'round', opacity: d.iso === 'IDN' ? 1 : 0.8,
    }));
  }
  return svg;
}
