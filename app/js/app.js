// The router. Hash routes only, so the site works from any static server and from a file://
// path: nothing here needs a rewrite rule. Each route renders a view and then mounts its charts.

import { overview } from './views/overview.js';
import { topicView } from './views/topic.js';
import { indicatorView } from './views/indicator.js';
import { compareView } from './views/compare.js';
import { exploreView } from './views/explore.js';
import { aboutView } from './views/about.js';
import { esc } from './html.js';

const main = document.getElementById('main');
const nav = document.getElementById('nav');

/** Route table: a path pattern and the view that draws it. */
const ROUTES = [
  { pattern: /^\/$/, view: () => overview(), nav: '/' },
  { pattern: /^\/topic\/([^/]+)$/, view: (m, q) => topicView(decodeURIComponent(m[1]), q), nav: (m) => `/topic/${m[1]}` },
  { pattern: /^\/indicator\/([^/]+)$/, view: (m) => indicatorView(decodeURIComponent(m[1])), nav: null },
  { pattern: /^\/compare$/, view: (m, q) => compareView(q), nav: '/compare' },
  { pattern: /^\/explore$/, view: (m, q) => exploreView(q), nav: '/explore' },
  { pattern: /^\/about$/, view: () => aboutView(), nav: null },
];

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(qs) };
}

function notFound(path) {
  return {
    title: 'Not found — Nusa Figures',
    html: `<p class="eyebrow">404</p><h1>That page does not exist</h1>
      <p class="lede">There is no view at <code>${esc(path)}</code>. The sections above cover every part of the site.</p>
      <p><a href="#/">Start from the overview →</a></p>`,
  };
}

let renderToken = 0;

function render() {
  const { path, query } = parseHash();
  const token = ++renderToken;
  window.__shotReady = false;

  let result = null;
  let activeNav = null;
  for (const route of ROUTES) {
    const found = path.match(route.pattern);
    if (!found) continue;
    result = route.view(found, query);
    activeNav = typeof route.nav === 'function' ? route.nav(found) : route.nav;
    break;
  }
  if (!result) {
    result = notFound(path);
    activeNav = null;
  }

  document.title = result.title;
  main.innerHTML = result.html;

  if (typeof result.mount === 'function') {
    try {
      result.mount(main);
    } catch (err) {
      console.error('mount failed', err);
    }
  }

  for (const link of nav.querySelectorAll('a')) {
    const on = activeNav !== null && link.dataset.route === activeNav;
    link.classList.toggle('on', on);
    if (on) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  // Charts size themselves from CSS; wait a frame so a screenshot is taken of the finished page.
  requestAnimationFrame(() => {
    if (token !== renderToken) return;
    const tip = document.getElementById('tip');
    if (tip) tip.hidden = true;
    window.__shotReady = true;
  });
}

function applyTheme() {
  let theme = null;
  try {
    theme = localStorage.getItem('nf-theme');
  } catch {
    theme = null;
  }
  if (theme !== 'dark' && theme !== 'light') {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = theme;
}

function init() {
  applyTheme();

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('nf-theme', next);
    } catch {
      /* a private window may refuse storage; the theme still applies for this page */
    }
    window.__shotReady = true;
  });

  window.addEventListener('hashchange', () => {
    // A hash may carry a query string; keep the scroll position meaningful.
    render();
    window.scrollTo(0, 0);
  });

  render();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
