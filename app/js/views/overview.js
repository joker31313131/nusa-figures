// The front page: the country at a glance, six topic cards, what moved most over a decade,
// the age structure, and how Indonesia sits against its regional peers.

import { chartSlot, esc, href, indicatorHref, panel, tile, topicHref } from '../html.js';
import { axisTick, compact, inUnit, num, usd } from '../format.js';
import {
  at, byTopic, indicators, latest, meta, movers, peerRanking, pyramid, referenceYear, series, span, topics,
} from '../registry.js';
import { lineChart, pyramidChart, sparkline } from '../charts.js';

const HEADLINE = [
  { id: 'pop.total', label: 'Residents' },
  { id: 'gdp.nominal', label: 'Gross domestic product' },
  { id: 'gdp.pc', label: 'GDP per person' },
  { id: 'pop.life', label: 'Life expectancy' },
  { id: 'infra.internet', label: 'Online' },
  { id: 'soc.poverty.nat', label: 'Below the poverty line' },
];

const TOPIC_BLURB = {
  population: 'Who lives here, how the numbers are shifting, and how long people live.',
  economy: 'Output, prices, trade and investment in South-East Asia’s largest economy.',
  labour: 'Who works, in what, and how many are still looking for a job.',
  society: 'Poverty, schooling, health and the shape of household life.',
  infrastructure: 'Power, water, connectivity and the movement of people.',
  environment: 'Emissions, forests, energy and the research base.',
};

const TOPIC_FEATURE = {
  population: 'pop.total',
  economy: 'gdp.nominal',
  labour: 'lab.emp.srv',
  society: 'soc.gini',
  infrastructure: 'infra.internet',
  environment: 'env.co2',
};

const REGION = [
  ['pop.total', 'Population', (v) => compact(v, 1)],
  ['gdp.pc', 'GDP per person', (v) => usd(v, 0)],
];

/** The five-year band that holds the median resident, read from the pyramid. */
function medianBand(year) {
  const bands = pyramid[String(year)] || {};
  const rows = Object.entries(bands).map(([label, v]) => [label, (v.f || 0) + (v.m || 0)]);
  const total = rows.reduce((a, [, v]) => a + v, 0);
  let run = 0;
  for (const [label, v] of rows) {
    run += v;
    if (run >= total / 2) return label;
  }
  return '—';
}

export function overview() {
  const year = referenceYear();
  const [from] = span();
  const count = indicators.length;

  const kpis = HEADLINE.map(({ id, label }) => {
    const m = meta(id);
    const now = latest(id);
    if (!m || !now) return '';
    const then = at(id, now[0] - 10);
    const delta = then && then[1] ? ((now[1] - then[1]) / Math.abs(then[1])) * 100 : null;
    const dir = delta === null ? '' : delta >= 0 ? 'up' : 'down';
    const arrow = delta === null ? '' : delta >= 0 ? '▲' : '▼';
    const sub = delta === null
      ? `${esc(m.unit)} · ${now[0]}`
      : `<span class="delta ${dir}">${arrow} ${num(Math.abs(delta), 1)}%</span> vs ${then[0]}`;
    return `<a class="kpi" href="${indicatorHref(id)}">
      <span class="kpi-label">${esc(label)}</span>
      <span class="kpi-value">${inUnit(now[1], m)}</span>
      <span class="kpi-sub">${sub}</span>
    </a>`;
  }).join('');

  const cards = Object.keys(topics).map((key) => {
    const list = byTopic(key);
    const feature = TOPIC_FEATURE[key];
    const m = meta(feature);
    const now = latest(feature);
    const first = at(feature, Math.max(from, now[0] - 24));
    const change = first && now ? ((now[1] - first[1]) / Math.abs(first[1])) * 100 : null;
    const deltaText = change === null
      ? ''
      : `${change >= 0 ? '+' : ''}${num(change, 0)}% since ${first[0]}`;
    return `<a class="topic-card" href="${topicHref(key)}">
      <h3>${esc(topics[key])}</h3>
      <p>${esc(TOPIC_BLURB[key])}</p>
      <div class="spark" data-spark="${esc(feature)}"></div>
      <div class="topic-stat">
        <span>${esc(m.label)}<br><b>${inUnit(now[1], m)}</b> <span class="small">${now[0]}</span></span>
        <span style="text-align:right">${list.length} series<br><span class="small">${deltaText}</span></span>
      </div>
    </a>`;
  }).join('');

  const move = movers(10, 6);

  const moverRows = move.map((r) => `<tr>
      <td><a href="${indicatorHref(r.id)}">${esc(r.meta.label)}</a></td>
      <td class="n">${inUnit(r.from[1], r.meta)}</td>
      <td class="n">${inUnit(r.to[1], r.meta)}</td>
      <td class="n"><span class="delta ${r.change >= 0 ? 'up' : 'down'}">${r.change >= 0 ? '+' : ''}${num(r.change, 1)}%</span></td>
    </tr>`).join('');

  const py = pyramid[String(year)] || {};
  const bands = Object.keys(py);
  const pyRows = bands.map((b) => py[b]);

  const regionRow = REGION.map(([metric, label, fmt]) => {
    const rank = peerRanking(metric);
    const pos = rank.findIndex((r) => r.iso === 'IDN');
    const mine = rank[pos];
    const top = rank[0];
    if (!mine || !top) return '';
    return `<div class="fact"><dt>${esc(label)}</dt><dd>#${pos + 1} of ${rank.length} <span class="small">${fmt(mine.value)} · ${esc(top.name)} ${fmt(top.value)}</span></dd></div>`;
  }).join('');

  return {
    title: `Indonesia in ${year} — Nusa Figures`,
    html: `
<div class="hero">
  <div class="hero-head">
    <p class="eyebrow">National statistics · Indonesia</p>
    <h1>Indonesia in ${year}, told in numbers</h1>
    <p class="lede">A static statistical portrait of the archipelago: ${num(count, 0)} annual series on population, the economy, work, society, infrastructure and the environment, each one dated and tied to its source. Every chart here is drawn from the same files this page ships with.</p>
    <div class="hero-kpis">${kpis}</div>
  </div>
</div>

<section class="section">
  <div class="section-head">
    <h2>Browse by subject</h2>
    <span class="small">Six topics · ${num(count, 0)} series · ${from}–${year}</span>
  </div>
  <div class="topic-grid">${cards}</div>
</section>

<section class="section grid two">
  ${panel('What moved most in ten years', `<div class="table-wrap"><table>
    <thead><tr><th>Indicator</th><th class="n">Then</th><th class="n">Now</th><th class="n">Change</th></tr></thead>
    <tbody>${moverRows}</tbody></table></div>`, { note: 'Largest relative moves across all 67 series; “then” is the observation ten years before each series’ latest.' })}
  ${panel(`Age structure in ${year}`, `${chartSlot('pyramid')}
    <div class="tiles">
      ${tile('Median band', medianBand(year))}
      ${tile('Under 15', inUnit(latest('pop.age.0_14')[1], meta('pop.age.0_14')))}
      ${tile('65 and over', inUnit(latest('pop.age.65up')[1], meta('pop.age.65up')))}
      ${tile('Dependency ratio', inUnit(latest('pop.dependency')[1], meta('pop.dependency')))}
    </div>`, { note: 'Absolute numbers in each five-year band, women left, men right.' })}
</section>

<section class="section grid two">
  ${panel('How Indonesia compares in ASEAN', `<div class="facts">${regionRow}</div>
    <p class="small" style="margin-top:.8rem"><a href="${href('/compare')}">Open the full regional comparison →</a></p>`,
    { note: 'Rank among the ten ASEAN member states, latest year each reports.' })}
  ${panel('Output per person, 2000 to today', `${chartSlot('longview')}`,
    { note: 'GDP per resident in constant 2015 dollars, so the line shows real growth rather than inflation.' })}
</section>`,
    mount(root) {
      for (const host of root.querySelectorAll('[data-spark]')) {
        host.append(sparkline(series(host.dataset.spark), { width: 220, height: 34 }));
      }
      const pyHost = root.querySelector('[data-chart="pyramid"]');
      if (pyHost) pyHost.append(pyramidChart(pyRows, bands, { aria: `Population of Indonesia by age band and sex, ${year}` }));

      const longHost = root.querySelector('[data-chart="longview"]');
      if (longHost) {
        const s = series('gdp.pc.real');
        longHost.append(lineChart(s, {
          label: 'GDP per person, constant 2015 US$',
          height: 232,
          format: (v) => usd(v, 0),
          axisFormat: (v) => axisTick(v, { unit: 'current US$', dec: 0 }),
          aria: 'GDP per person in constant 2015 US dollars, 2000 to today',
        }));
      }
    },
  };
}
