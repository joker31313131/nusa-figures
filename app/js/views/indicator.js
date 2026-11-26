// One indicator, in full: the headline figure, a decade-over-decade change, the whole series
// as a chart and a table, the figures that sit closest to it, and every source line that
// belongs to the number.

import { chartSlot, crumbs, esc, href, indicatorHref, panel, tile } from '../html.js';
import { axisTick, describeChange, inUnit, num, pctChange } from '../format.js';
import { at, byTopic, earliest, latest, meta, series, span } from '../registry.js';
import { barChart, lineChart, sparkline } from '../charts.js';

export function indicatorView(id) {
  const m = meta(id);
  if (!m) return null;

  const all = series(id);
  const first = earliest(id);
  const last = latest(id);
  const decade = at(id, last[0] - 10);
  const five = at(id, last[0] - 5);
  const change = decade && decade[1] ? pctChange(decade[1], last[1]) : null;
  const change5 = five && five[1] ? pctChange(five[1], last[1]) : null;
  const peak = all.reduce((a, b) => (b[1] > a[1] ? b : a), all[0]);
  const trough = all.reduce((a, b) => (b[1] < a[1] ? b : a), all[0]);
  const [spanFrom] = span();

  const linked = byTopic(m.topic).filter((x) => x.id !== id).slice(0, 6);

  return {
    title: `${m.label} — Indonesia — Nusa Figures`,
    html: `
${crumbs([{ label: 'Overview', path: '/' }, { label: m.topic === 'society' ? 'Society & wellbeing' : m.topic.charAt(0).toUpperCase() + m.topic.slice(1), path: `/topic/${m.topic}` }, { label: m.label }])}
<p class="eyebrow">${esc(m.topic === 'society' ? 'Society & wellbeing' : m.topic)} · ${esc(m.unit)}</p>
<h1>${esc(m.label)}</h1>
<p class="lede">${esc(m.note)} The latest figure is <strong>${inUnit(last[1], m)}</strong> for ${last[0]}${
      change === null ? '' : `, ${change >= 0 ? 'up' : 'down'} ${num(Math.abs(change), 1)}% on ${decade[0]}`
    }. The series runs from ${first[0]} to ${last[0]}, ${all.length} observations.</p>

<section class="section grid two">
  ${panel('Indonesia, year by year', `${chartSlot('main')}
    <div class="controls" style="margin-top:.8rem;justify-content:space-between">
      <div class="seg" role="group" aria-label="Chart type">
        <button type="button" data-type="line" aria-pressed="true">Trend</button>
        <button type="button" data-type="bar" aria-pressed="false">By year</button>
      </div>
      <span class="small">${first[0]}–${last[0]}</span>
    </div>`, { note: `Source: World Bank WDI, indicator ${esc(m.code)}.` })}

  ${panel('The figures that matter', `
    <div class="tiles" style="margin-bottom:.8rem">
      ${tile('Latest', inUnit(last[1], m))}
      ${tile('Year', String(last[0]))}
      ${tile('Ten-year change', change === null ? '—' : `${change >= 0 ? '+' : ''}${num(change, 1)}%`)}
      ${tile('Five-year change', change5 === null ? '—' : `${change5 >= 0 ? '+' : ''}${num(change5, 1)}%`)}
    </div>
    <dl class="facts">
      <div class="fact"><dt>First observation</dt><dd>${inUnit(first[1], m)} <span class="small">${first[0]}</span></dd></div>
      <div class="fact"><dt>Highest</dt><dd>${inUnit(peak[1], m)} <span class="small">${peak[0]}</span></dd></div>
      <div class="fact"><dt>Lowest</dt><dd>${inUnit(trough[1], m)} <span class="small">${trough[0]}</span></dd></div>
      <div class="fact"><dt>Since ${first[0]}</dt><dd>${describeChange(first[1], last[1])}</dd></div>
      <div class="fact"><dt>Unit</dt><dd>${esc(m.unit)}</dd></div>
      <div class="fact"><dt>Coverage</dt><dd>${all.length} of ${last[0] - first[0] + 1} years</dd></div>
    </dl>
    <p class="src">World Bank, World Development Indicators, <code>${esc(m.code)}</code>. Downloaded 25 November 2026. Licence CC BY 4.0. Figures are the source’s own annual estimates, rounded here for reading; the table below carries the raw values.</p>`,
    { note: 'Every figure on this page comes from one series.' })}
</section>

<section class="section">
  ${panel('Full series', `<div class="table-wrap"><table>
    <thead><tr><th>Year</th><th class="n">Value (${esc(m.unit)})</th><th class="n">Year on year</th><th class="n">Index, ${first[0]} = 100</th></tr></thead>
    <tbody>${all
      .map(([y, v], i) => {
        const prev = all[i - 1];
        const d = prev ? ((v - prev[1]) / Math.abs(prev[1] || 1)) * 100 : null;
        const idx = first[1] ? (v / first[1]) * 100 : null;
        return `<tr><td>${y}</td><td class="n">${inUnit(v, m)}</td><td class="n">${
          d === null ? '—' : `<span class="delta ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : ''}${num(d, 1)}%</span>`
        }</td><td class="n">${idx === null ? '—' : num(idx, 1)}</td></tr>`;
      })
      .reverse()
      .join('')}</tbody></table></div>`, { note: 'Newest first. The index line re-bases the series so growth is easy to see.' })}
</section>

<section class="section">
  <div class="section-head"><h2>Nearby figures</h2><span class="small">More from the same topic</span></div>
  <div class="ind-list">${linked
    .map((x) => {
      const now = latest(x.id);
      return `<a class="ind-row" href="${indicatorHref(x.id)}">
        <div class="t">${esc(x.label)}</div>
        <div class="v">${inUnit(now[1], x)}</div>
        <div class="m"><span>${esc(x.unit)}</span><span>${now[0]}</span></div>
        <div class="spark" data-spark="${esc(x.id)}"></div>
      </a>`;
    })
    .join('')}</div>
</section>`,
    mount(root) {
      for (const host of root.querySelectorAll('[data-spark]')) {
        host.append(sparkline(series(host.dataset.spark), { width: 240, height: 30 }));
      }
      const host = root.querySelector('[data-chart="main"]');
      const render = (kind) => {
        host.replaceChildren();
        host.append(
          kind === 'bar'
            ? barChart(all.map(([y, v]) => ({ label: String(y), value: v })), {
                format: (v) => inUnit(v, m),
                axisFormat: (v) => axisTick(v, m),
                aria: `${m.label} by year`,
              })
            : lineChart(all, {
                label: m.label, height: 260, zero: true,
                format: (v) => inUnit(v, m),
                axisFormat: (v) => axisTick(v, m),
                aria: `${m.label}, ${first[0]} to ${last[0]}`,
              }),
        );
      };
      render('line');
      for (const btn of root.querySelectorAll('[data-type]')) {
        btn.addEventListener('click', () => {
          for (const other of root.querySelectorAll('[data-type]')) {
            other.setAttribute('aria-pressed', String(other === btn));
          }
          render(btn.dataset.type);
        });
      }
    },
  };
}
