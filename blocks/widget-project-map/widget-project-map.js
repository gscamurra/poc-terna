/**
 * widget-project-map: interactive map of Terna projects and public meetings.
 *
 * Authoring: a single (optional) cell with a link to the projects JSON
 * (same shape as terna.it map-v2 `projects.json`). Without a link the block
 * loads the local copy in `blocks/widget-project-map/data/projects.json`.
 * UI labels come from `data/text-conf.json` (keys `it` / `en`), picked by the
 * document language.
 *
 * Renders: filter panel (keyword search, Regione, Città), accordion list of
 * projects (primary accessible view) and an SVG map of Italy with one pin per
 * project location (`coordinates.x/y` are in the map artwork coordinate space).
 * Desktop: list beside map. Mobile: "Lista" / "Mappa" tabs toggle the panels.
 * @param {Element} block
 */

const BLOCK = 'widget-project-map';
const MAP_SIZE = { width: 665, height: 866 };
// full view, with margin for pins that sit on the edges (e.g. Malta/Tunisia links)
const FULL_VIEW = {
  x: -50, y: -45, width: 740, height: 921,
};
const PIN_SCALE = 0.75;
const MAX_ZOOM = 8;

const DEFAULT_LABELS = {
  filters: {
    title: 'Esplora la mappa',
    projectNameLabel: 'Progetti',
    projectSearchPlaceholder: 'Cerca per nome o parola chiave',
    all: 'Tutte',
    regionLabel: 'Regione',
    cityLabel: 'Città',
    clearSearch: 'Cancella ricerca',
  },
  projects: {
    noResults: 'Nessun progetto trovato con i filtri selezionati',
    viewDetails: 'Visualizza dettagli',
  },
  markers: { projectLabel: 'Progetto' },
  nav: { listTab: 'Lista', mapTab: 'Mappa' },
  map: {
    mapAriaLabel: 'Mappa interattiva dei progetti in Italia',
    controlsAriaLabel: 'Controlli mappa',
    zoomInAriaLabel: 'Ingrandisci la mappa',
    zoomInLabel: '+',
    zoomOutAriaLabel: 'Riduci la mappa',
    zoomOutLabel: '−',
    fitAriaLabel: 'Adatta alla finestra',
    fitLabel: 'Adatta',
    centerAriaLabel: 'Centra mappa',
    centerLabel: 'Centra',
    closeProjectAriaLabel: 'Chiudi scheda progetto',
  },
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const PIN_PATH = 'M18.28 0.51C28.1 0.51 36.05 8.47 36.05 18.28C36.05 23.18 33.84 28.81 30.59 34.25C27.33 39.71 22.98 45.05 18.64 49.39L18.28 49.75L17.92 49.39C13.31 44.78 8.97 39.44 5.77 34.05C2.59 28.67 0.51 23.18 0.51 18.28C0.51 8.47 8.47 0.51 18.28 0.51Z';

let uid = 0;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (v === undefined || v === null || v === false) return;
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : v);
  });
  children.forEach((c) => c && node.append(c));
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
}

const ICONS = {
  // source filter-panel__search-icon (feather "search")
  search: {
    viewBox: '0 0 24 24',
    stroke: true,
    shapes: [['circle', { cx: 11, cy: 11, r: 8 }], ['line', {
      x1: 21, y1: 21, x2: 16.65, y2: 16.65,
    }]],
  },
  // source project-card__icon-symbol (plus, rotated 45deg when open)
  plus: {
    viewBox: '0 0 16 16',
    shapes: [['path', { d: 'M8.66667 0V16H7.33333L7.33333 0L8.66667 0Z' }],
      ['path', { d: 'M16 7.33333V8.66667L0 8.66667V7.33333L16 7.33333Z' }]],
  },
  marker: {
    viewBox: '0 0 37 50',
    shapes: [['path', { d: PIN_PATH }], ['circle', {
      cx: '18.28', cy: '18.28', r: '7.55', fill: '#fff',
    }]],
  },
};

function icon(name, className) {
  const def = ICONS[name];
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', def.viewBox);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (def.stroke) {
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
  } else {
    svg.setAttribute('fill', 'currentColor');
  }
  def.shapes.forEach(([tag, attrs]) => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    svg.append(node);
  });
  return svg;
}

function normalize(text) {
  return (text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function pick(value, lang) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value[lang] || value.it || Object.values(value)[0] || '';
}

/** terna.it absolute URLs become site-relative paths; other hosts are kept. */
function toHref(url) {
  if (!url) return '';
  try {
    const u = new URL(url, window.location.href);
    if (/(^|\.)terna\.it$/i.test(u.hostname)) return `${u.pathname}${u.search}${u.hash}`;
    return u.href;
  } catch (e) {
    return url;
  }
}

function mergeLabels(defaults, conf) {
  const out = {};
  Object.keys(defaults).forEach((group) => {
    out[group] = { ...defaults[group] };
    if (conf && conf[group]) {
      Object.entries(conf[group]).forEach(([k, v]) => {
        if (typeof v === 'string' && v) out[group][k] = v;
      });
    }
  });
  return out;
}

async function fetchJson(url) {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    return await resp.json();
  } catch (e) {
    return null;
  }
}

function uniqueOptions(locations, slugKey, labelKey, lang) {
  const map = new Map();
  locations.forEach((loc) => {
    const slug = loc[slugKey];
    if (slug && !map.has(slug)) map.set(slug, pick(loc[labelKey], lang));
  });
  return [...map.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, lang));
}

function fillSelect(select, options, allLabel, keep) {
  select.replaceChildren(el('option', { value: '', text: allLabel }));
  options.forEach((o) => select.append(el('option', { value: o.value, text: o.label })));
  select.value = options.some((o) => o.value === keep) ? keep : '';
}

export default async function decorate(block) {
  uid += 1;
  const id = `${BLOCK}-${uid}`;
  const base = `${window.hlx?.codeBasePath || ''}/blocks/${BLOCK}`;
  const authored = block.querySelector('a[href]');
  const authoredTitle = block.querySelector('h1, h2, h3, h4, h5, h6');
  const authoredDesc = [...block.querySelectorAll('p')]
    .find((p) => p.textContent.trim() && !p.querySelector('a[href]'));
  const dataUrl = authored ? authored.href : `${base}/data/projects.json`;
  // site is Italian by default; /en/ pages (or an explicit lang="en" on the block) use English
  const lang = (block.dataset.lang === 'en' || window.location.pathname.startsWith('/en/')) ? 'en' : 'it';

  const [data, conf] = await Promise.all([
    fetchJson(dataUrl),
    fetchJson(`${base}/data/text-conf.json`),
  ]);
  const L = mergeLabels(DEFAULT_LABELS, conf && (conf[lang] || conf.it));
  // source list shows 'progetto' entries first, then interconnectors (stable order otherwise)
  const projects = (data && Array.isArray(data.projects) ? data.projects : [])
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (a.p.type === 'progetto' ? 0 : 1) - (b.p.type === 'progetto' ? 0 : 1) || a.i - b.i)
    .map(({ p }) => p)
    .map((p, i) => ({
      key: `${id}-p${i}`,
      // the source list and markers show the long `title` (e.g. "Foggia-Forlì (Hypergrid)")
      name: pick(p.title, lang) || pick(p.name, lang),
      abstract: pick(p.abstract, lang),
      href: toHref(pick(p.url, lang)),
      locations: (p.locations || []).filter((l) => l.coordinates
        && Number.isFinite(l.coordinates.x) && Number.isFinite(l.coordinates.y)),
      search: normalize([pick(p.name, lang), pick(p.title, lang), pick(p.abstract, lang),
        pick(p.description, lang)].join(' ')),
    }));

  if (!projects.length) {
    block.replaceChildren(el('p', { className: `${BLOCK}-empty`, text: L.projects.noResults }));
    return;
  }

  const allLocations = projects.flatMap((p) => p.locations);
  const state = {
    query: '', region: '', city: '', view: 'list', selected: null,
  };

  /* ---------- tabs (mobile) ---------- */
  const tabs = el('div', { className: `${BLOCK}-tabs`, role: 'tablist' });
  const listTab = el('button', {
    type: 'button', role: 'tab', className: `${BLOCK}-tab`, id: `${id}-tab-list`, 'aria-controls': `${id}-list`, 'aria-selected': 'true', text: L.nav.listTab,
  });
  const mapTab = el('button', {
    type: 'button', role: 'tab', className: `${BLOCK}-tab`, id: `${id}-tab-map`, 'aria-controls': `${id}-map`, 'aria-selected': 'false', tabindex: '-1', text: L.nav.mapTab,
  });
  tabs.append(listTab, mapTab);

  /* ---------- list panel ---------- */
  const search = el('input', {
    type: 'search', id: `${id}-q`, placeholder: L.filters.projectSearchPlaceholder, autocomplete: 'off',
  });
  const regionSelect = el('select', { id: `${id}-region` });
  const citySelect = el('select', { id: `${id}-city` });
  fillSelect(regionSelect, uniqueOptions(allLocations, 'regionSlug', 'region', lang), L.filters.all, '');
  fillSelect(citySelect, uniqueOptions(allLocations, 'citySlug', 'city', lang), L.filters.all, '');

  const clearSearch = el('button', {
    type: 'button', className: `${BLOCK}-search-clear`, 'aria-label': L.filters.clearSearch, title: L.filters.clearSearch, hidden: true, text: '×',
  });

  const field = (name, label, control, content = control) => el(
    'div',
    { className: `${BLOCK}-field ${BLOCK}-field-${name}` },
    el('label', { for: control.id, text: label }),
    content,
  );
  const searchBox = el(
    'div',
    { className: `${BLOCK}-search` },
    icon('search', `${BLOCK}-search-icon`),
    search,
    clearSearch,
  );
  const searchField = field('search', L.filters.projectNameLabel, search, searchBox);

  const filters = el(
    'div',
    { className: `${BLOCK}-filters` },
    el('h2', { className: `${BLOCK}-title`, text: L.filters.title }),
    el('div', { className: `${BLOCK}-row` }, searchField),
    el(
      'div',
      { className: `${BLOCK}-row` },
      field('region', L.filters.regionLabel, regionSelect),
      field('city', L.filters.cityLabel, citySelect),
    ),
  );

  const status = el('p', { className: `${BLOCK}-status`, 'aria-live': 'polite' });
  const list = el('ul', { className: `${BLOCK}-list` });

  const placeText = (loc) => [pick(loc.region, lang), pick(loc.city, lang)].filter(Boolean).join(' – ');
  const buildBody = (p, attrs = {}) => {
    const places = el('ul', { className: `${BLOCK}-places` });
    p.locations.forEach((loc) => {
      places.append(el('li', {}, icon('marker', `${BLOCK}-place-icon`), el('span', { text: placeText(loc) })));
    });
    return el(
      'div',
      { className: `${BLOCK}-details`, ...attrs },
      p.locations.length ? places : null,
      p.href ? el('p', { className: `${BLOCK}-link` }, el('a', { href: p.href, text: L.projects.viewDetails })) : null,
    );
  };

  projects.forEach((p) => {
    const detailsId = `${p.key}-details`;
    const toggle = el(
      'button',
      {
        type: 'button', className: `${BLOCK}-toggle`, 'aria-expanded': 'false', 'aria-controls': detailsId,
      },
      el('span', { className: `${BLOCK}-name`, text: p.name }),
      el('span', { className: `${BLOCK}-icon` }, icon('plus', `${BLOCK}-icon-symbol`)),
    );
    const details = buildBody(p, { id: detailsId, hidden: true });
    const item = el('li', { className: `${BLOCK}-item`, 'data-key': p.key }, el('h3', {}, toggle), details);
    p.item = item;
    p.toggle = toggle;
    p.details = details;
    list.append(item);
  });

  const listPanel = el(
    'div',
    {
      className: `${BLOCK}-list-panel`, id: `${id}-list`, role: 'tabpanel', 'aria-labelledby': listTab.id,
    },
    status,
    list,
  );
  const sidebar = el('div', { className: `${BLOCK}-sidebar` }, filters, tabs, listPanel);

  /* ---------- map panel ---------- */
  const ctrl = (label, aria, action) => el('button', {
    type: 'button', className: `${BLOCK}-control`, 'aria-label': aria, title: aria, 'data-action': action, text: label,
  });
  const controls = el(
    'div',
    { className: `${BLOCK}-controls`, role: 'group', 'aria-label': L.map.controlsAriaLabel },
    ctrl(L.map.zoomInLabel, L.map.zoomInAriaLabel, 'in'),
    ctrl(L.map.zoomOutLabel, L.map.zoomOutAriaLabel, 'out'),
    ctrl(L.map.fitLabel, L.map.fitAriaLabel, 'fit'),
    ctrl(L.map.centerLabel, L.map.centerAriaLabel, 'center'),
  );

  const svg = svgEl('svg', {
    class: `${BLOCK}-svg`, role: 'group', 'aria-label': L.map.mapAriaLabel, preserveAspectRatio: 'xMidYMid meet',
  });
  const viewport = svgEl('g');
  const artwork = svgEl('image', {
    href: `${base}/italy.svg`, x: 0, y: 0, width: MAP_SIZE.width, height: MAP_SIZE.height, 'aria-hidden': 'true',
  });
  const pinsLayer = svgEl('g', { class: `${BLOCK}-pins` });
  viewport.append(artwork, pinsLayer);
  svg.append(viewport);

  const card = el('div', { className: `${BLOCK}-card`, hidden: true, role: 'dialog' });
  const mapPanel = el(
    'div',
    {
      className: `${BLOCK}-map-panel`, id: `${id}-map`, role: 'tabpanel', 'aria-labelledby': mapTab.id,
    },
    controls,
    el('div', { className: `${BLOCK}-stage` }, svg),
    card,
  );

  const pins = [];
  projects.forEach((p) => {
    p.locations.forEach((loc) => {
      const g = svgEl('g', {
        class: `${BLOCK}-pin`, tabindex: '0', role: 'button', 'aria-label': `${L.markers.projectLabel}: ${p.name}`,
      });
      const title = svgEl('title');
      title.textContent = `${p.name} – ${pick(loc.city, lang)}`;
      const shape = svgEl('g', { class: `${BLOCK}-pin-shape` });
      shape.append(
        svgEl('path', { d: PIN_PATH }),
        svgEl('circle', {
          cx: '18.28', cy: '18.28', r: '7.55',
        }),
      );
      g.append(title, shape);
      pinsLayer.append(g);
      pins.push({
        g, shape, p, loc,
      });
    });
  });

  /* ---------- view box / zoom / pan ---------- */
  let view = { ...FULL_VIEW };
  const applyView = () => {
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.width} ${view.height}`);
    const k = (view.width / FULL_VIEW.width) * PIN_SCALE;
    pins.forEach(({ g, shape, loc }) => {
      g.setAttribute('transform', `translate(${loc.coordinates.x} ${loc.coordinates.y})`);
      shape.setAttribute('transform', `scale(${k}) translate(-18.28 -49.75)`);
    });
  };
  const setView = (cx, cy, width) => {
    const w = Math.min(FULL_VIEW.width, Math.max(FULL_VIEW.width / MAX_ZOOM, width));
    const h = w * (FULL_VIEW.height / FULL_VIEW.width);
    view = {
      x: cx - w / 2, y: cy - h / 2, width: w, height: h,
    };
    applyView();
  };
  const center = () => ({ cx: view.x + view.width / 2, cy: view.y + view.height / 2 });
  const zoom = (factor) => {
    const { cx, cy } = center();
    setView(cx, cy, view.width / factor);
  };
  const fitTo = (locations) => {
    if (!locations.length) { view = { ...FULL_VIEW }; applyView(); return; }
    const xs = locations.map((l) => l.coordinates.x);
    const ys = locations.map((l) => l.coordinates.y);
    const minX = Math.min(...xs); const maxX = Math.max(...xs);
    const minY = Math.min(...ys); const maxY = Math.max(...ys);
    const ratio = FULL_VIEW.width / FULL_VIEW.height;
    const w = Math.max(maxX - minX + 120, (maxY - minY + 140) * ratio);
    setView((minX + maxX) / 2, (minY + maxY) / 2 - 20, w);
  };

  let drag = null;
  svg.addEventListener('pointerdown', (e) => {
    if (e.target.closest(`.${BLOCK}-pin`) || view.width >= FULL_VIEW.width) return;
    drag = {
      x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, id: e.pointerId,
    };
    svg.setPointerCapture(e.pointerId);
    svg.classList.add('is-dragging');
  });
  svg.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const rect = svg.getBoundingClientRect();
    const unit = Math.max(view.width / rect.width, view.height / rect.height);
    view.x = drag.vx - (e.clientX - drag.x) * unit;
    view.y = drag.vy - (e.clientY - drag.y) * unit;
    applyView();
  });
  const endDrag = () => { drag = null; svg.classList.remove('is-dragging'); };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  /* ---------- filtering ---------- */
  const locMatches = (loc) => (!state.region || loc.regionSlug === state.region)
    && (!state.city || loc.citySlug === state.city);
  const projectMatches = (p) => (!state.query || p.search.includes(state.query))
    && (!state.region && !state.city ? true : p.locations.some(locMatches));

  const visibleLocations = () => pins
    .filter(({ p, loc }) => projectMatches(p) && locMatches(loc))
    .map(({ loc }) => loc);

  const highlight = () => {
    pins.forEach(({ g, p }) => g.classList.toggle('is-active', state.selected === p));
  };

  const closeCard = () => {
    card.hidden = true;
    card.replaceChildren();
  };

  const update = () => {
    let count = 0;
    projects.forEach((p) => {
      const match = projectMatches(p);
      p.item.hidden = !match;
      if (match) count += 1;
    });
    pins.forEach(({ g, p, loc }) => {
      g.style.display = projectMatches(p) && locMatches(loc) ? '' : 'none';
    });
    status.textContent = count ? `${count} ${L.filters.projectNameLabel.toLowerCase()}` : L.projects.noResults;
    status.classList.toggle('is-empty', !count);
    if (state.selected && !projectMatches(state.selected)) {
      state.selected = null;
      closeCard();
      highlight();
    }
  };

  const expand = (p, open) => {
    p.toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    p.details.hidden = !open;
    p.item.classList.toggle('is-open', open);
  };

  const select = (p) => {
    state.selected = p;
    highlight();
  };

  // the source shows the overlay card only below 64em; on desktop the list beside the map
  // expands and scrolls to the selected project instead
  const desktop = window.matchMedia('(width >= 1024px)');

  const showCard = (p) => {
    const close = el(
      'button',
      {
        type: 'button', className: `${BLOCK}-card-close`, 'aria-label': L.map.closeProjectAriaLabel, title: L.map.closeProjectAriaLabel,
      },
      icon('plus', `${BLOCK}-card-close-icon`),
    );
    close.addEventListener('click', () => { closeCard(); state.selected = null; highlight(); });
    const headingId = `${id}-card-title`;
    card.setAttribute('aria-labelledby', headingId);
    card.replaceChildren(
      close,
      el('p', { className: `${BLOCK}-card-title`, id: headingId, text: p.name }),
      buildBody(p),
    );
    card.hidden = false;
    close.focus();
  };

  const revealInList = (p) => {
    // list panel is the positioned scroll container, so offsetTop is relative to it
    const top = p.item.offsetTop - 20;
    listPanel.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    p.toggle.focus({ preventScroll: true });
  };

  projects.forEach((p) => {
    p.toggle.addEventListener('click', () => {
      const open = p.toggle.getAttribute('aria-expanded') !== 'true';
      expand(p, open);
      if (open) select(p);
      else if (state.selected === p) { state.selected = null; highlight(); }
    });
  });

  pins.forEach(({ g, p }) => {
    const activate = () => {
      select(p);
      expand(p, true);
      if (desktop.matches) {
        closeCard();
        revealInList(p);
      } else {
        showCard(p);
      }
    };
    g.addEventListener('click', activate);
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
    });
  });

  let timer;
  search.addEventListener('input', () => {
    clearSearch.hidden = !search.value;
    clearTimeout(timer);
    timer = setTimeout(() => { state.query = normalize(search.value); update(); }, 150);
  });
  clearSearch.addEventListener('click', () => {
    clearTimeout(timer);
    search.value = '';
    clearSearch.hidden = true;
    state.query = '';
    update();
    search.focus();
  });
  desktop.addEventListener('change', () => { if (desktop.matches) closeCard(); });
  regionSelect.addEventListener('change', () => {
    state.region = regionSelect.value;
    const scoped = state.region
      ? allLocations.filter((l) => l.regionSlug === state.region)
      : allLocations;
    fillSelect(citySelect, uniqueOptions(scoped, 'citySlug', 'city', lang), L.filters.all, state.city);
    state.city = citySelect.value;
    update();
    fitTo(state.region ? visibleLocations() : []);
  });
  citySelect.addEventListener('change', () => {
    state.city = citySelect.value;
    update();
    fitTo(state.city || state.region ? visibleLocations() : []);
  });

  controls.addEventListener('click', (e) => {
    const action = e.target.closest('button')?.dataset.action;
    if (action === 'in') zoom(1.5);
    else if (action === 'out') zoom(1 / 1.5);
    else if (action === 'fit') fitTo(visibleLocations());
    else if (action === 'center') { view = { ...FULL_VIEW }; applyView(); }
  });

  /* ---------- tabs behaviour ---------- */
  const setTab = (name) => {
    state.view = name;
    block.classList.toggle('is-view-map', name === 'map');
    block.classList.toggle('is-view-list', name === 'list');
    listTab.setAttribute('aria-selected', name === 'list' ? 'true' : 'false');
    mapTab.setAttribute('aria-selected', name === 'map' ? 'true' : 'false');
    listTab.tabIndex = name === 'list' ? 0 : -1;
    mapTab.tabIndex = name === 'map' ? 0 : -1;
  };
  listTab.addEventListener('click', () => setTab('list'));
  mapTab.addEventListener('click', () => setTab('map'));
  tabs.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const next = state.view === 'list' ? 'map' : 'list';
    setTab(next);
    (next === 'list' ? listTab : mapTab).focus();
  });

  applyView();
  update();
  setTab('list');
  // authored accessible title/description (visually hidden, as on the source widget)
  const intro = el('div', { className: `${BLOCK}-intro` });
  if (authoredTitle) {
    authoredTitle.id = `${id}-title`;
    intro.append(authoredTitle);
    block.setAttribute('role', 'region');
    block.setAttribute('aria-labelledby', authoredTitle.id);
  }
  if (authoredDesc) {
    authoredDesc.id = `${id}-desc`;
    intro.append(authoredDesc);
    block.setAttribute('aria-describedby', authoredDesc.id);
  }
  block.replaceChildren(
    ...(intro.children.length ? [intro] : []),
    el('div', { className: `${BLOCK}-panels` }, sidebar, mapPanel),
  );
}
