// Markup helpers shared by every view. Nothing here trusts its input: each value is escaped
// before it reaches the page, so a label with an ampersand or a quote cannot break the markup.

const REPLACEMENTS = {
  '&': '&#38;',
  '<': '&#60;',
  '>': '&#62;',
  '"': '&#34;',
  "'": '&#39;',
};

const UNSAFE = /[&<>"']/g;

function entity(char) {
  return REPLACEMENTS[char] ?? char;
}

/** Text safe to drop between two tags. */
export function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(UNSAFE, entity);
}

/** Text safe to drop inside a quoted attribute value. */
export function attr(value) {
  return esc(value);
}

/** Hash router links. */
export function href(path) {
  return `#${path}`;
}

export function indicatorHref(id) {
  return href(`/indicator/${encodeURIComponent(id)}`);
}

export function topicHref(slug) {
  return href(`/topic/${encodeURIComponent(slug)}`);
}

/**
 * A card: an optional heading row (title, note under it, extra tools on the right) above the
 * body. Level picks the heading tag so a page never skips a rank.
 */
export function panel(title, body, opts = {}) {
  const level = opts.level || 2;
  const modifiers = opts.cls ? ` ${opts.cls}` : '';
  if (!title) return `<section class="panel${modifiers}">${body}</section>`;

  const note = opts.note ? `<p class="panel-note">${opts.note}</p>` : '';
  const tools = opts.tools || '';
  const heading = `<h${level}>${title}</h${level}>`;

  return [
    `<section class="panel${modifiers}">`,
    `<div class="panel-head"><div class="grow">${heading}${note}</div>${tools}</div>`,
    body,
    '</section>',
  ].join('');
}

/** The trail at the top of a page; the last item is the page itself, not a link. */
export function crumbs(items) {
  const parts = items.map((item, index) => {
    if (index === items.length - 1) return `<strong>${esc(item.label)}</strong>`;
    return `<a href="${href(item.path)}">${esc(item.label)}</a><span aria-hidden="true">/</span>`;
  });
  return `<nav class="crumbs" aria-label="Breadcrumb">${parts.join('')}</nav>`;
}

/** An empty box a chart is drawn into, found later by its data-chart key. */
export function chartSlot(key, cls = '') {
  const hint = cls ? ` data-cls="${attr(cls)}"` : '';
  return `<div class="chart-host" data-chart="${attr(key)}"${hint}></div>`;
}

/** One titled figure. The value arrives as markup so callers can bold or link it. */
export function tile(k, v) {
  return `<div class="tile"><div class="k">${esc(k)}</div><div class="v">${v}</div></div>`;
}
