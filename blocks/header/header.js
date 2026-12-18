// desktop breakpoint for the cascading multi-column menu panel
const isDesktop = window.matchMedia('(width >= 1200px)');

/**
 * Fetches the nav fragment (metadata-independent dual fetch):
 * /content/nav.plain.html (local preview) first, then /nav.plain.html (DA/EDS).
 * Relative image/link URLs are resolved against the fragment URL.
 * @returns {Promise<HTMLElement|null>} container holding the fragment sections
 */
async function fetchNavFragment() {
  let resp = await fetch('/content/nav.plain.html');
  if (!resp.ok) resp = await fetch('/nav.plain.html');
  if (!resp.ok) return null;
  const container = document.createElement('div');
  container.innerHTML = await resp.text();
  const base = new URL(resp.url || '/nav.plain.html', window.location.href);
  container.querySelectorAll('img[src]').forEach((img) => {
    img.src = new URL(img.getAttribute('src'), base).href;
  });
  return container;
}

/**
 * Normalizes a path for "current page" comparison.
 * @param {string} path pathname
 * @returns {string}
 */
function normalizePath(path) {
  return path
    .replace(/^\/content(?=\/)/, '')
    .replace(/(\.plain)?\.html$/, '')
    .replace(/\/$/, '')
    .toLowerCase();
}

/**
 * Returns the pathname of a link (or null for external/invalid links).
 * @param {HTMLAnchorElement} a link
 * @returns {string|null}
 */
function linkPath(a) {
  try {
    const url = new URL(a.getAttribute('href'), window.location.href);
    return normalizePath(url.pathname);
  } catch (e) {
    return null;
  }
}

/**
 * Updates the presentational marker of a level-2 item:
 * '+ ' collapsed parent, '- ' expanded parent, '> ' leaf.
 * @param {HTMLLIElement} li menu item
 */
function updateMarker(li) {
  const marker = li.querySelector(':scope > a > .nav-marker');
  if (!marker) return;
  const hasChildren = li.classList.contains('nav-parent');
  if (!hasChildren) marker.textContent = '> ';
  else marker.textContent = li.classList.contains('is-active') ? '- ' : '+ ';
}

/**
 * Sets the open/closed state of a menu item and of its sub-panel.
 * @param {HTMLLIElement} li menu item
 * @param {boolean} active open state
 */
function setItemState(li, active) {
  li.classList.toggle('is-active', active);
  const link = li.querySelector(':scope > a');
  if (link && link.hasAttribute('aria-expanded')) link.setAttribute('aria-expanded', `${active}`);
  const expand = li.querySelector(':scope > .nav-expand');
  if (expand) expand.setAttribute('aria-expanded', `${active}`);
  const panel = li.querySelector(':scope > .nav-panel');
  if (panel) panel.classList.toggle('nav-panel-active', active);
  updateMarker(li);
}

/**
 * Closes every item (and sub-panel) inside an element.
 * @param {HTMLElement} root element whose descendant items are closed
 */
function closeItemsWithin(root) {
  root.querySelectorAll('li.nav-item').forEach((item) => {
    if (item.classList.contains('is-active') || item.querySelector(':scope > .nav-panel-active')) {
      setItemState(item, false);
    }
  });
}

/**
 * Activates a menu item (shows its child column / sub-panel) and deactivates its
 * siblings and their descendants. Ancestors are activated too so the trail stays open.
 * @param {HTMLLIElement} li menu item
 */
function activateItem(li) {
  const list = li.parentElement;
  [...list.children].forEach((sibling) => {
    if (sibling === li) return;
    setItemState(sibling, false);
    closeItemsWithin(sibling);
  });
  setItemState(li, true);
  const parentLi = list.closest('li.nav-item');
  if (parentLi) activateItem(parentLi);
}

/**
 * Mobile: slides in the sub-panel of an item (chevron tap).
 * @param {HTMLLIElement} li menu item
 */
function openSubPanel(li) {
  closeItemsWithin(li);
  activateItem(li);
  const panel = li.querySelector(':scope > .nav-panel');
  if (panel) panel.scrollTop = 0;
}

/**
 * Mobile: slides the sub-panel of an item out again (back button).
 * @param {HTMLLIElement} li menu item owning the panel
 */
function closeSubPanel(li) {
  closeItemsWithin(li);
  setItemState(li, false);
  const expand = li.querySelector(':scope > .nav-expand');
  if (expand) expand.focus({ preventScroll: true });
}

/**
 * Resets the menu to the current-page trail (state shown when the menu opens).
 * Desktop opens the columns of the current page; mobile opens the panel that
 * lists the current page (its parent's sub-panel).
 * @param {HTMLElement} tree root list of the menu
 */
function resetToTrail(tree) {
  closeItemsWithin(tree);
  const selected = [...tree.querySelectorAll('li.is-selected')];
  const deepest = selected[selected.length - 1];
  if (!deepest) return;
  if (isDesktop.matches) {
    activateItem(deepest);
    return;
  }
  const parentLi = deepest.parentElement.closest('li.nav-item');
  if (parentLi) activateItem(parentLi);
}

/**
 * Marks the menu items on the path to the current page.
 * @param {HTMLElement} tree root list of the menu
 */
function markCurrentTrail(tree) {
  const current = normalizePath(window.location.pathname);
  const links = [...tree.querySelectorAll('a[href]')];
  let match = links.find((a) => linkPath(a) === current);
  if (!match) {
    // fall back to the deepest ancestor page present in the menu
    [match] = links
      .filter((a) => {
        const p = linkPath(a);
        return p && current.startsWith(`${p}/`);
      })
      .sort((a, b) => linkPath(b).length - linkPath(a).length);
  }
  if (!match) return;
  let li = match.closest('li');
  while (li && tree.contains(li)) {
    li.classList.add('is-selected');
    const link = li.querySelector(':scope > a');
    if (link) link.setAttribute('aria-current', li === match.closest('li') ? 'page' : 'true');
    li = li.parentElement.closest('li');
  }
}

let panelCount = 0;

/**
 * Wraps a sub-list in a slide-in panel (mobile) with a back button + title.
 * On desktop the panel wrapper is display: contents (the list is the column).
 * @param {HTMLUListElement} sub sub-list
 * @param {string} label parent item label (panel title)
 * @param {number} depth panel depth (1 = children of a top-level item)
 * @param {HTMLLIElement} li owning item
 * @returns {HTMLElement} panel
 */
function buildSubPanel(sub, label, depth, li) {
  panelCount += 1;
  const panel = document.createElement('div');
  panel.className = 'nav-panel';
  panel.id = `nav-panel-${panelCount}`;
  panel.dataset.depth = depth;
  const title = document.createElement('div');
  title.className = 'nav-subpanel-title';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'nav-back';
  back.setAttribute('aria-label', 'Indietro');
  back.addEventListener('click', () => closeSubPanel(li));
  const span = document.createElement('span');
  span.textContent = label;
  title.append(back, span);
  panel.append(title, sub);
  return panel;
}

/**
 * Decorates the nested menu tree (levels, parent flags, markers, sub-panels,
 * desktop hover handling and mobile split-link chevrons).
 * @param {HTMLUListElement} tree root list
 */
function decorateMenuTree(tree) {
  const decorateList = (ul, level) => {
    ul.classList.add('nav-list', `nav-level-${level}`);
    [...ul.children].forEach((li) => {
      li.classList.add('nav-item');
      const link = li.querySelector(':scope > a');
      const label = link ? link.textContent.trim().replace(/\s+/g, ' ') : '';
      const sub = li.querySelector(':scope > ul');
      if (sub) {
        li.classList.add('nav-parent');
        decorateList(sub, level + 1);
        if (link && level < 3) {
          link.setAttribute('aria-expanded', 'false');
          link.setAttribute('aria-haspopup', 'true');
        }
        const panel = buildSubPanel(sub, label, level, li);
        // split link: the text navigates, the chevron slides the sub-panel in
        const expand = document.createElement('button');
        expand.type = 'button';
        expand.className = 'nav-expand';
        expand.setAttribute('aria-expanded', 'false');
        expand.setAttribute('aria-controls', panel.id);
        expand.setAttribute('aria-label', `Apri sottomenu ${label}`);
        const expandLabel = document.createElement('span');
        expandLabel.className = 'nav-expand-label';
        expandLabel.textContent = label;
        expand.append(expandLabel);
        expand.addEventListener('click', () => openSubPanel(li));
        li.append(expand, panel);
      }
      if (link && level === 2) {
        const marker = document.createElement('span');
        marker.className = 'nav-marker';
        marker.setAttribute('aria-hidden', 'true');
        link.prepend(marker);
        updateMarker(li);
      }
      li.addEventListener('mouseenter', (e) => {
        if (!isDesktop.matches) return;
        e.stopPropagation();
        activateItem(li);
      });
      if (link) {
        link.addEventListener('focus', () => {
          if (isDesktop.matches) activateItem(li);
        });
      }
    });
  };
  decorateList(tree, 1);
}

/**
 * Opens/closes one of the panels (menu or search).
 * @param {HTMLElement} nav nav element
 * @param {'menu'|'search'|null} panel panel to open, or null to close all
 */
function setOpenPanel(nav, panel) {
  const menuOpen = panel === 'menu';
  const searchOpen = panel === 'search';
  nav.classList.toggle('is-menu-open', menuOpen);
  nav.classList.toggle('is-search-open', searchOpen);
  nav.setAttribute('aria-expanded', menuOpen ? 'true' : 'false');
  document.body.classList.toggle('nav-locked', menuOpen || searchOpen);

  const hamburger = nav.querySelector('.nav-hamburger button');
  if (hamburger) hamburger.setAttribute('aria-pressed', menuOpen ? 'true' : 'false');
  const searchToggle = nav.querySelector('.nav-search-toggle');
  if (searchToggle) searchToggle.setAttribute('aria-pressed', searchOpen ? 'true' : 'false');

  const menu = nav.querySelector('.nav-menu');
  if (menu) menu.setAttribute('aria-hidden', menuOpen ? 'false' : 'true');
  const search = nav.querySelector('.nav-search-panel');
  if (search) search.setAttribute('aria-hidden', searchOpen ? 'false' : 'true');

  // slide transitions only once the drawer is on screen (not on first paint)
  const menuPanel = nav.querySelector('.nav-menu-panel');
  if (menuPanel) menuPanel.classList.remove('is-ready');
  const tree = nav.querySelector('.nav-level-1');
  if (menuOpen) {
    if (tree) resetToTrail(tree);
    if (menuPanel) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => menuPanel.classList.add('is-ready'));
      });
    }
  } else if (tree) {
    closeItemsWithin(tree);
  }
  if (searchOpen) {
    const input = nav.querySelector('.nav-search-panel input');
    if (input) input.focus();
  }
}

/**
 * Builds the brand (logo) area from the brand section.
 * @param {HTMLElement} section brand section
 * @returns {HTMLElement}
 */
function buildBrand(section) {
  const brand = document.createElement('div');
  brand.className = 'nav-brand';
  const link = section.querySelector('a');
  if (link) brand.append(link);
  else brand.append(...section.childNodes);
  return brand;
}

/**
 * Builds the search toggle + search panel (form controls are created here).
 * @param {HTMLElement} section search section from the fragment
 * @param {HTMLElement} nav nav element
 * @returns {{toggle: HTMLElement, panel: HTMLElement}}
 */
function buildSearch(section, nav) {
  const paragraphs = [...section.querySelectorAll('p')];
  const link = section.querySelector('a[href]');
  const action = link ? link.href : '';
  const icon = link ? link.querySelector('img') : null;
  const textP = paragraphs.find((p) => !p.querySelector('a, img') && p.textContent.trim());
  const placeholder = textP ? textP.textContent.trim() : '';
  const submitImg = paragraphs.map((p) => p.querySelector('img')).find((img) => img && img !== icon);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'nav-search-toggle';
  toggle.setAttribute('aria-controls', 'nav-search-panel');
  toggle.setAttribute('aria-label', icon ? icon.alt : placeholder);
  if (icon) {
    icon.alt = '';
    toggle.append(icon);
  }
  toggle.addEventListener('click', () => {
    setOpenPanel(nav, nav.classList.contains('is-search-open') ? null : 'search');
  });

  const panel = document.createElement('div');
  panel.className = 'nav-search-panel';
  panel.id = 'nav-search-panel';
  panel.setAttribute('aria-hidden', 'true');
  const form = document.createElement('form');
  form.className = 'nav-search-form';
  form.setAttribute('role', 'search');
  form.action = action;
  const input = document.createElement('input');
  input.type = 'search';
  input.name = 'search';
  input.required = true;
  input.placeholder = placeholder;
  input.setAttribute('aria-label', toggle.getAttribute('aria-label'));
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'nav-search-submit';
  submit.setAttribute('aria-label', submitImg ? submitImg.alt : placeholder);
  if (submitImg) {
    submitImg.alt = '';
    submit.append(submitImg);
  }
  form.append(input, submit);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const term = input.value.trim();
    if (!term || !action) return;
    window.location.href = `${action}${encodeURIComponent(term)}`;
  });
  panel.append(form);
  return { toggle, panel };
}

/**
 * Builds the language switcher (current language flagged).
 * @param {HTMLElement} section languages section
 * @returns {HTMLElement}
 */
function buildLanguages(section) {
  const wrapper = document.createElement('div');
  wrapper.className = 'nav-languages';
  const list = section.querySelector('ul');
  if (!list) return wrapper;
  list.classList.add('nav-languages-list');
  const currentLang = normalizePath(window.location.pathname).split('/')[1];
  list.querySelectorAll('a').forEach((a) => {
    const lang = (linkPath(a) || '').split('/')[1];
    if (lang && lang === currentLang) {
      a.setAttribute('aria-current', 'true');
      a.setAttribute('tabindex', '-1');
      a.closest('li').classList.add('is-current');
    }
  });
  wrapper.append(list);
  return wrapper;
}

/**
 * loads and decorates the header
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  const fragment = await fetchNavFragment();
  if (!fragment) return;

  const sections = [...fragment.querySelectorAll(':scope > div')];
  const [
    brandSection, menuSection, utilitySection, searchSection, langSection, skipSection,
  ] = sections;

  block.textContent = '';
  const nav = document.createElement('nav');
  nav.id = 'nav';
  nav.setAttribute('aria-expanded', 'false');

  // header bar
  const bar = document.createElement('div');
  bar.className = 'nav-bar';
  const barLeft = document.createElement('div');
  barLeft.className = 'nav-bar-left';
  const barRight = document.createElement('div');
  barRight.className = 'nav-bar-right';

  const hamburger = document.createElement('div');
  hamburger.className = 'nav-hamburger';
  hamburger.innerHTML = `<button type="button" aria-controls="nav-menu" aria-pressed="false" aria-label="Menu" title="Menu">
      <span class="nav-hamburger-icon" aria-hidden="true"></span>
    </button>`;
  hamburger.querySelector('button').addEventListener('click', () => {
    setOpenPanel(nav, nav.classList.contains('is-menu-open') ? null : 'menu');
  });
  barLeft.append(hamburger);
  if (brandSection) barLeft.append(buildBrand(brandSection));

  let searchPanel = null;
  if (searchSection) {
    const { toggle, panel } = buildSearch(searchSection, nav);
    barRight.append(toggle);
    searchPanel = panel;
  }
  if (langSection) barRight.append(buildLanguages(langSection));
  bar.append(barLeft, barRight);

  // menu: full-screen columns (desktop) / slide-in drawer with panels (mobile)
  const menu = document.createElement('div');
  menu.className = 'nav-menu';
  menu.id = 'nav-menu';
  menu.setAttribute('aria-hidden', 'true');
  menu.addEventListener('click', (e) => {
    // tapping the backdrop next to the mobile drawer closes the menu
    if (e.target === menu) setOpenPanel(nav, null);
  });
  const menuPanel = document.createElement('div');
  menuPanel.className = 'nav-menu-panel';
  const menuContent = document.createElement('div');
  menuContent.className = 'nav-menu-content nav-sections nav-panel nav-panel-root nav-panel-active';
  menuContent.dataset.depth = 0;
  const tree = menuSection ? menuSection.querySelector(':scope > ul') : null;
  if (tree) {
    decorateMenuTree(tree);
    markCurrentTrail(tree);
    menuContent.append(tree);
  }
  // utility links: a row under the columns (desktop), extra root items (mobile)
  const utilityList = utilitySection ? utilitySection.querySelector('ul') : null;
  if (utilityList) {
    utilityList.classList.add('nav-utility-list');
    menuContent.append(utilityList);
  }
  menuPanel.append(menuContent);
  menu.append(menuPanel);

  nav.append(bar, menu);
  if (searchPanel) nav.append(searchPanel);

  // skip link (visually hidden until focused)
  const skipLink = skipSection ? skipSection.querySelector('a[href^="#"]') : null;
  if (skipLink) {
    skipLink.className = 'nav-skip-link';
    const targetId = skipLink.getAttribute('href').slice(1);
    const main = document.querySelector('main');
    if (main && targetId && !document.getElementById(targetId)) main.id = targetId;
    nav.prepend(skipLink);
  }

  const navWrapper = document.createElement('div');
  navWrapper.className = 'nav-wrapper';
  navWrapper.append(nav);
  block.append(navWrapper);

  // compact header once the page is scrolled away from the top
  const onScroll = () => {
    navWrapper.classList.toggle('is-scrolled', window.scrollY > 0);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // close menus with Escape
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !(nav.classList.contains('is-menu-open') || nav.classList.contains('is-search-open'))) return;
    const wasMenu = nav.classList.contains('is-menu-open');
    setOpenPanel(nav, null);
    const toggle = nav.querySelector(wasMenu ? '.nav-hamburger button' : '.nav-search-toggle');
    if (toggle) toggle.focus();
  });

  // viewport resize across the desktop breakpoint: close menus, reset the hamburger
  // and all column/panel state (desktop hover columns or mobile slide-in panels)
  isDesktop.addEventListener('change', () => setOpenPanel(nav, null));
}
