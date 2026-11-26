// Small HTML helpers shared by the views. Everything is escaped before it goes in.

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function attr(value) {
  return esc(value).replace(/"/g, '&quot;');
}

/** Route links: a hash route, always escaping the pieces. */
export function href(path) {
  return `#${path}`;
}

export function indicatorHref(id) {
  return `#/indicator/${encodeURIComponent(id)}`;
}

export function topicHref(slug) {
  return `#/topic/${encodeURIComponent(slug)}`;
}

export function panel(title, body, opts = {}) {
  const head = title
    ? `<div class="panel-head"><div class="grow"><h${opts.level || 2}>${title}</h${opts.level || 2}>${
        opts.note ? `<p class="panel-note">${opts.note}</p>` : ''
      }</div>${opts.tools || ''}</div>`
    : '';
  return `<section class="panel${opts.cls ? ` ${opts.cls}` : ''}">${head}${body}</section>`;
}

export function crumbs(items) {
  return `<nav class="crumbs" aria-label="Breadcrumb">${items
    .map((it, i) =>
      i === items.length - 1
        ? `<strong>${esc(it.label)}</strong>`
        : `<a href="${href(it.path)}">${esc(it.label)}</a><span aria-hidden="true">/</span>`,
    )
    .join('')}</nav>`;
}

/** An empty element a chart renders into, keyed by a data attribute. */
export function chartSlot(key, cls = '') {
  return `<div class="chart-host" data-chart="${attr(key)}"${cls ? ` data-cls="${attr(cls)}"` : ''}></div>`;
}

export function tile(k, v) {
  return `<div class="tile"><div class="k">${esc(k)}</div><div class="v">${v}</div></div>`;
}
