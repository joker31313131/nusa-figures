// About: what this site is, where the numbers come from, how they are handled, and what the
// licence allows. Short and factual — the kind of page a statistics site owes its readers.

import { crumbs, panel } from '../html.js';
import { num } from '../format.js';
import { indicators, referenceYear, span } from '../registry.js';

export function aboutView() {
  const [from, to] = span();
  const year = referenceYear();

  return {
    title: 'Sources and methods — Nusa Figures',
    html: `
${crumbs([{ label: 'Overview', path: '/' }, { label: 'Sources & methods' }])}
<p class="eyebrow">About this site</p>
<h1>Sources and methods</h1>
<p class="lede">Nusa Figures is a static site: one HTML page, a stylesheet, a handful of ES modules and one data file. It makes no network request at all — open it offline and every chart still draws. That is a deliberate constraint, not a limitation: statistics should be portable.</p>

<section class="section grid two">
  ${panel('Where the numbers come from', `
    <p>Every series on this site is the World Bank’s <strong>World Development Indicators</strong>, the bank’s open annual compilation of national statistics. We downloaded the Indonesia series for ${from}–${to} on 25 November 2026 and keep the values as published, at the source’s own precision.</p>
    <dl class="facts">
      <div class="fact"><dt>Publisher</dt><dd>World Bank</dd></div>
      <div class="fact"><dt>Dataset</dt><dd>World Development Indicators</dd></div>
      <div class="fact"><dt>Licence</dt><dd>CC BY 4.0</dd></div>
      <div class="fact"><dt>Retrieved</dt><dd>25 November 2026</dd></div>
      <div class="fact"><dt>Series</dt><dd>${num(indicators.length, 0)} indicators</dd></div>
      <div class="fact"><dt>Period</dt><dd>${from}–${to}</dd></div>
      <div class="fact"><dt>Reference year</dt><dd>${year}</dd></div>
    </dl>
    <p class="src">World Bank. “World Development Indicators.” Washington, DC: World Bank. CC BY 4.0. Each indicator page carries its exact indicator code so any figure can be checked against the source in one lookup.</p>`, { note: 'One dataset, one retrieval date, one licence.' })}

  ${panel('How the figures are handled', `
    <ul style="margin:0 0 .8rem;padding-left:1.1rem;color:var(--ink-2);font-size:.92rem;line-height:1.75">
      <li><strong>Nothing is interpolated.</strong> Where the source reports no value for a year, the chart leaves a gap rather than drawing through it. The coverage line on every series page says how many years are actually present.</li>
      <li><strong>Units are the source’s.</strong> Percentages stay percentages, dollars stay dollars; the unit is printed next to every axis and every table column.</li>
      <li><strong>Comparisons use the nearest available year.</strong> A regional bar for ${year} shows a country’s latest report at or before that year, and the table prints which year it used.</li>
      <li><strong>Big numbers are rounded for reading only.</strong> “283.5 million” is a display of 283,487,931; the table holds the raw value.</li>
      <li><strong>Constant-price series say so.</strong> Growth figures use the source’s constant 2015 US dollars, not current dollars, so inflation is already removed.</li>
    </ul>
    <p class="small">National statistics are revised. A value published last year may change in the next release; this site is a snapshot of one retrieval and does not update itself.</p>`, { note: 'Five rules, applied the same way on every page.' })}
</section>

<section class="section grid two">
  ${panel('The technology', `
    <p>The site is plain files served from a directory: no build step, no framework, no fonts or scripts from another origin. Charts are SVG built element by element in <code>js/charts.js</code>; the data is one module, <code>js/data/indicators.js</code>; routing is a small hash router in <code>js/app.js</code>. The whole first load is a few tens of kilobytes gzipped.</p>
    <dl class="facts">
      <div class="fact"><dt>Markup</dt><dd>One HTML page, hash routes</dd></div>
      <div class="fact"><dt>Styles</dt><dd>One stylesheet, CSS custom properties</dd></div>
      <div class="fact"><dt>Charts</dt><dd>Hand-built SVG</dd></div>
      <div class="fact"><dt>Network requests</dt><dd>None</dd></div>
      <div class="fact"><dt>Code licence</dt><dd>MIT</dd></div>
    </dl>`, { note: 'Readable source, no toolchain.' })}

  ${panel('Using the data', `
    <p>Text and figures from this site may be reused under CC BY 4.0 with attribution to the World Bank’s World Development Indicators. The site’s own code is MIT licensed. Cite the underlying source, not this mirror, whenever you can.</p>
    <p class="src">Suggested citation: World Bank, World Development Indicators, indicator SP.POP.TOTL (accessed through Nusa Figures, 25 November 2026).</p>
    <p style="margin-top:.9rem"><a href="#/explore">Browse all ${num(indicators.length, 0)} series →</a></p>`, { note: 'Attribution is the whole condition.' })}
</section>`,
  };
}
