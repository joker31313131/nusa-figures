// Every series on one page: search, a topic filter, a sort, and a table you can order by any
// column. This is the page a researcher lands on when they need one number rather than a story.

import { crumbs, esc, indicatorHref, panel } from '../html.js';
import { inUnit, num, pctChange } from '../format.js';
import { at, indicators, latest, meta, series, span, topics } from '../registry.js';

const SORTS = [
  ['label', 'Name'],
  ['topic', 'Topic'],
  ['latest', 'Latest value'],
  ['change', 'Ten-year change'],
  ['year', 'Newest data'],
];

export function exploreView(query) {
  const q = (query.get('q') || '').trim();
  const topic = topics[query.get('topic')] ? query.get('topic') : '';
  const sort = SORTS.some(([k]) => k === query.get('sort')) ? query.get('sort') : 'label';

  const rows = indicators
    .filter((m) => (topic ? m.topic === topic : true))
    .filter((m) => (q ? `${m.label} ${m.unit} ${m.code}`.toLowerCase().includes(q.toLowerCase()) : true))
    .map((m) => {
      const now = latest(m.id);
      const past = at(m.id, now[0] - 10);
      return {
        meta: m,
        now,
        change: past && now ? pctChange(past[1], now[1]) : null,
        past,
      };
    });

  const sorted = rows.slice().sort((a, b) => {
    if (sort === 'label') return a.meta.label.localeCompare(b.meta.label);
    if (sort === 'topic') return a.meta.topic.localeCompare(b.meta.topic) || a.meta.label.localeCompare(b.meta.label);
    if (sort === 'latest') return b.now[1] - a.now[1];
    if (sort === 'year') return b.now[0] - a.now[0];
    return Math.abs(b.change ?? 0) - Math.abs(a.change ?? 0);
  });

  const [from, to] = span();

  return {
    title: 'All data — Nusa Figures',
    html: `
${crumbs([{ label: 'Overview', path: '/' }, { label: 'All data' }])}
<p class="eyebrow">Data catalogue</p>
<h1>Every series on the site</h1>
<p class="lede">${indicators.length} annual series covering ${from} to ${to}, all from the World Bank’s World Development Indicators. Search by name or indicator code, filter by topic, and sort to find what moved most.</p>

<section class="section">
  ${panel('', `
    <div class="controls" style="margin-bottom:.9rem">
      <label class="field" style="flex:1 1 240px"><span>Search</span>
        <input type="search" id="q" value="${esc(q)}" placeholder="e.g. poverty, CO₂, SP.POP" autocomplete="off">
      </label>
      <label class="field"><span>Topic</span>
        <select id="topic">
          <option value="">All topics</option>
          ${Object.entries(topics).map(([k, v]) => `<option value="${k}"${k === topic ? ' selected' : ''}>${esc(v)}</option>`).join('')}
        </select>
      </label>
      <label class="field"><span>Sort by</span>
        <select id="sort">
          ${SORTS.map(([k, v]) => `<option value="${k}"${k === sort ? ' selected' : ''}>${esc(v)}</option>`).join('')}
        </select>
      </label>
      <span class="small" id="count">${sorted.length} of ${indicators.length} series</span>
    </div>
    <div class="table-wrap"><table id="catalogue">
      <thead><tr><th>Series</th><th>Topic</th><th class="n">Latest</th><th class="n">Year</th><th class="n">10-yr change</th><th>Source code</th></tr></thead>
      <tbody>${sorted
        .map((r) => `<tr data-search="${esc(`${r.meta.label} ${r.meta.unit} ${r.meta.code} ${r.meta.topic}`.toLowerCase())}">
          <td><a href="${indicatorHref(r.meta.id)}">${esc(r.meta.label)}</a><br><span class="small">${esc(r.meta.unit)}</span></td>
          <td>${esc(topics[r.meta.topic] || r.meta.topic)}</td>
          <td class="n">${inUnit(r.now[1], r.meta)}</td>
          <td class="n">${r.now[0]}</td>
          <td class="n">${r.change === null ? '—' : `<span class="delta ${r.change >= 0 ? 'up' : 'down'}">${r.change >= 0 ? '+' : ''}${num(r.change, 1)}%</span>`}</td>
          <td><code class="small">${esc(r.meta.code)}</code></td>
        </tr>`)
        .join('')}</tbody>
    </table></div>`, { note: 'Every row opens the series in full, with its chart and its whole table.' })}
</section>`,
    mount(root) {
      const input = root.querySelector('#q');
      const topicSel = root.querySelector('#topic');
      const sortSel = root.querySelector('#sort');
      const count = root.querySelector('#count');
      const body = root.querySelector('#catalogue tbody');
      const allRows = [...body.querySelectorAll('tr')];

      let timer = null;
      const push = () => {
        const params = new URLSearchParams();
        if (input.value.trim()) params.set('q', input.value.trim());
        if (topicSel.value) params.set('topic', topicSel.value);
        if (sortSel.value !== 'label') params.set('sort', sortSel.value);
        const qs = params.toString();
        history.replaceState(null, '', `#/explore${qs ? `?${qs}` : ''}`);
      };

      const filter = () => {
        const term = input.value.trim().toLowerCase();
        let shown = 0;
        for (const tr of allRows) {
          const ok = !term || tr.dataset.search.includes(term);
          tr.hidden = !ok;
          if (ok) shown++;
        }
        count.textContent = `${shown} of ${indicators.length} series`;
      };

      input?.addEventListener('input', () => {
        filter();
        clearTimeout(timer);
        timer = setTimeout(push, 350);
      });
      topicSel?.addEventListener('change', () => {
        location.hash = `#/explore${topicSel.value ? `?topic=${topicSel.value}` : ''}`;
      });
      sortSel?.addEventListener('change', () => {
        location.hash = `#/explore?sort=${sortSel.value}${topicSel.value ? `&topic=${topicSel.value}` : ''}`;
      });
      if (q) {
        // A search from the URL is already applied when the page rendered.
        filter();
      }
    },
  };
}
