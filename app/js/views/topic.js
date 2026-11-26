// A subject page: every series in one topic, a big chart for the chosen series with a year
// window and a chart-type switch, then the rest of the series as small multiples you can open.
// The controls are state that lives in the URL, so any view of this page can be linked.

import { chartSlot, crumbs, esc, indicatorHref, panel } from '../html.js';
import { axisTick, inUnit, num, pctChange, describeChange } from '../format.js';
import { at, byTopic, latest, meta, series, topics } from '../registry.js';
import { barChart, lineChart, sparkline } from '../charts.js';

const TYPE_LABEL = { line: 'Trend', bar: 'By year' };

export function topicView(slug, query) {
  const list = byTopic(slug);
  const label = topics[slug];
  if (!list.length) return null;

  const pick = list.find((m) => m.id === query.get('s')) || list[0];
  const all = series(pick.id);
  const firstYear = all[0][0];
  const lastYear = all[all.length - 1][0];
  const from = clampYear(query.get('from'), firstYear, lastYear, lastYear - 24);
  const to = clampYear(query.get('to'), from, lastYear, lastYear);
  const type = TYPE_LABEL[query.get('t')] ? query.get('t') : 'line';
  const windowed = all.filter(([y]) => y >= from && y <= to);
  const first = windowed[0];
  const last = windowed[windowed.length - 1];
  const change = first && last ? pctChange(first[1], last[1]) : null;

  const base = `#/topic/${encodeURIComponent(slug)}?s=${encodeURIComponent(pick.id)}`;
  const linkFor = (type_, from_, to_) => `${base}&t=${type_}&from=${from_}&to=${to_}`;

  const years = all.map(([y]) => y);
  const minY = Math.min(...years);
  const maxY = Math.max(...years);

  const list_ = list
    .map((m) => {
      const now = latest(m.id);
      const t0 = at(m.id, from);
      const dl = t0 && now ? pctChange(t0[1], now[1]) : null;
      const on = m.id === pick.id;
      return `<a class="ind-row${on ? ' on' : ''}" href="${linkFor(type, from, to).replace(`s=${encodeURIComponent(pick.id)}`, `s=${encodeURIComponent(m.id)}`)}" ${on ? 'aria-current="true"' : ''}>
        <div class="t">${esc(m.label)}</div>
        <div class="v">${inUnit(now[1], m)} <span class="small">${now[0]}</span></div>
        <div class="m"><span>${esc(m.unit)}</span><span>${dl === null ? '' : `${dl >= 0 ? '+' : ''}${num(dl, 1)}% since ${from}`}</span></div>
        <div class="spark" data-spark="${esc(m.id)}"></div>
      </a>`;
    })
    .join('');

  const others = list.filter((m) => m.id !== pick.id);

  const summary = first && last
    ? `<p class="lede" style="margin-bottom:.9rem">${esc(pick.label)} ${describeChange(first[1], last[1])} between ${first[0]} and ${last[0]}: from <strong>${inUnit(first[1], pick)}</strong> to <strong>${inUnit(last[1], pick)}</strong>${
        change === null ? '' : `, a change of ${change >= 0 ? '+' : ''}${num(change, 1)}%`
      }. ${esc(pick.note)}</p>`
    : '';

  return {
    title: `${label} — Nusa Figures`,
    html: `
${crumbs([{ label: 'Overview', path: '/' }, { label }])}
<p class="eyebrow">${esc(label)} · ${list.length} series</p>
<h1>${esc(label)}</h1>
${summary}

<section class="section grid two">
  ${panel(esc(pick.label), `
    ${chartSlot('main')}
    <div class="controls" style="margin-top:.9rem;justify-content:space-between">
      <div class="seg" role="group" aria-label="Chart type">
        ${Object.entries(TYPE_LABEL).map(([k, text]) => `<button type="button" data-type="${k}" aria-pressed="${k === type}">${text}</button>`).join('')}
      </div>
      <span class="small">${first ? `${first[0]}–${last[0]} · ${windowed.length} observations` : 'no data in range'}</span>
    </div>
    <div style="margin-top:.9rem;display:grid;gap:.5rem">
      <label class="field" style="width:100%">
        <span>Window: <b id="from-out">${from}</b> to <b id="to-out">${to}</b></span>
        <input type="range" id="from" min="${minY}" max="${maxY}" step="1" value="${from}" aria-label="Start year">
      </label>
      <div class="controls">
        ${[10, 20, 25].map((n) => `<button class="chip" type="button" data-window="${n}" aria-pressed="${to - from === n || (n === 25 && to - from >= 24 && to - from <= 26)}">Last ${n} years</button>`).join('')}
        <button class="chip" type="button" data-window="all" aria-pressed="${from === minY}">All years</button>
      </div>
    </div>`,
    { note: `${esc(pick.unit)} · source ${esc(pick.code)}` })}

  ${panel('Same topic, other series', `<div class="ind-list">${list_}</div>`, {
    note: 'Pick any series to redraw the chart. Sparklines cover the full available range.',
  })}
</section>

<section class="section">
  ${panel(`Data table — ${esc(pick.label)}`, `<div class="table-wrap" id="table-host"></div>`, {
    note: 'Every observation in the chosen window, as published.',
  })}
</section>

<section class="section">
  <div class="section-head"><h2>At a glance</h2><span class="small">${others.length} further series in ${esc(label)}</span></div>
  <div class="ind-list">${others.map((m) => {
    const now = latest(m.id);
    return `<a class="ind-row" href="${base.replace(`s=${encodeURIComponent(pick.id)}`, `s=${encodeURIComponent(m.id)}`)}&t=${type}&from=${from}&to=${to}">
      <div class="t">${esc(m.label)}</div>
      <div class="v">${inUnit(now[1], m)}</div>
      <div class="m"><span>${esc(m.unit)}</span><span>${now[0]}</span></div>
    </a>`;
  }).join('')}</div>
</section>`,
    mount(root) {
      for (const host of root.querySelectorAll('[data-spark]')) {
        host.append(sparkline(series(host.dataset.spark), { width: 240, height: 30 }));
      }

      const host = root.querySelector('[data-chart="main"]');
      const draw = () => {
        host.replaceChildren();
        const pts = series(pick.id).filter(([y]) => y >= from && y <= to);
        host.append(
          type === 'bar'
            ? barChart(pts.map(([y, v]) => ({ label: String(y), value: v })), {
                format: (v) => inUnit(v, pick),
                axisFormat: (v) => axisTick(v, pick),
                aria: `${pick.label} by year`,
              })
            : lineChart(pts, {
                label: pick.label,
                height: 260,
                zero: true,
                format: (v) => inUnit(v, pick),
                axisFormat: (v) => axisTick(v, pick),
                aria: `${pick.label}, ${from} to ${to}`,
              }),
        );
      };
      draw();

      const tableHost = root.querySelector('#table-host');
      const rows = series(pick.id).filter(([y]) => y >= from && y <= to);
      tableHost.innerHTML = `<table><thead><tr><th>Year</th><th class="n">${esc(pick.label)} (${esc(pick.unit)})</th><th class="n">Change</th></tr></thead>
        <tbody>${rows
          .map(([y, v], i) => {
            const prev = rows[i - 1];
            const d = prev ? ((v - prev[1]) / Math.abs(prev[1] || 1)) * 100 : null;
            return `<tr><td>${y}</td><td class="n">${inUnit(v, pick)}</td><td class="n">${
              d === null ? '—' : `<span class="delta ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : ''}${num(d, 1)}%</span>`
            }</td></tr>`;
          })
          .reverse()
          .join('')}</tbody></table>`;

      for (const btn of root.querySelectorAll('[data-type]')) {
        btn.addEventListener('click', () => {
          location.hash = linkFor(btn.dataset.type, from, to);
        });
      }
      const slider = root.querySelector('#from');
      slider?.addEventListener('input', () => {
        const v = Number(slider.value);
        root.querySelector('#from-out').textContent = String(Math.min(v, to));
      });
      slider?.addEventListener('change', () => {
        const v = Math.min(Number(slider.value), to);
        location.hash = linkFor(type, v, to);
      });
      for (const chip of root.querySelectorAll('[data-window]')) {
        chip.addEventListener('click', () => {
          const w = chip.dataset.window;
          const nextFrom = w === 'all' ? minY : Math.max(minY, maxY - Number(w));
          location.hash = linkFor(type, nextFrom, maxY);
        });
      }
    },
  };
}

function clampYear(raw, lo, hi, fallback) {
  if (raw === null || raw === undefined || raw === '') return Math.max(lo, Math.min(hi, fallback));
  const n = Number(raw);
  if (!Number.isFinite(n)) return Math.max(lo, Math.min(hi, fallback));
  return Math.max(lo, Math.min(hi, Math.round(n)));
}
