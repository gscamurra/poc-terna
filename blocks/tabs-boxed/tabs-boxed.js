let tabsBoxedId = 0;

// source swaps the boxed tabs for an accordion below 48em (768px)
const DESKTOP_MQ = '(width >= 768px)';

/**
 * tabs-boxed: one row per tab. Cell 1 tab label, cell 2 panel content.
 * Desktop: boxed tablist + single bordered panel.
 * Mobile: each tab becomes an independently toggled accordion item (first open).
 * @param {Element} block
 */
export default function decorate(block) {
  tabsBoxedId += 1;
  const uid = `tabs-boxed-${tabsBoxedId}`;
  const tablist = document.createElement('div');
  tablist.className = 'tabs-boxed-list';
  tablist.setAttribute('role', 'tablist');

  const panelWrap = document.createElement('div');
  panelWrap.className = 'tabs-boxed-panels';

  const items = [];

  [...block.children].forEach((row, i) => {
    const [labelCell, panelCell] = [...row.children];
    if (!labelCell) return;
    const tabId = `${uid}-tab-${i}`;
    const toggleId = `${uid}-toggle-${i}`;
    const panelId = `${uid}-panel-${i}`;
    const labelHtml = labelCell.querySelector('p') && labelCell.children.length === 1
      ? labelCell.querySelector('p').innerHTML : labelCell.innerHTML;

    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tabs-boxed-tab';
    tab.id = tabId;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panelId);
    tab.innerHTML = labelHtml;

    const item = document.createElement('div');
    item.className = 'tabs-boxed-item';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'tabs-boxed-toggle';
    toggle.id = toggleId;
    toggle.setAttribute('aria-controls', panelId);
    const toggleLabel = document.createElement('span');
    toggleLabel.className = 'tabs-boxed-toggle-label';
    toggleLabel.innerHTML = labelHtml;
    const toggleIcon = document.createElement('span');
    toggleIcon.className = 'tabs-boxed-toggle-icon';
    toggleIcon.setAttribute('aria-hidden', 'true');
    toggle.append(toggleLabel, toggleIcon);

    const panel = document.createElement('div');
    panel.className = 'tabs-boxed-panel';
    panel.id = panelId;
    if (panelCell) panel.append(...panelCell.childNodes);

    item.append(toggle, panel);
    tablist.append(tab);
    panelWrap.append(item);
    items.push({
      item, tab, toggle, panel, tabId, toggleId,
    });
  });

  const select = (index) => {
    items.forEach(({ item, tab }, i) => {
      const active = i === index;
      item.classList.toggle('is-selected', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
  };

  const setOpen = (entry, open) => {
    entry.item.classList.toggle('is-open', open);
    entry.toggle.setAttribute('aria-expanded', String(open));
  };

  // panel semantics follow the visible pattern (tabs on desktop, accordion on mobile)
  const mq = window.matchMedia(DESKTOP_MQ);
  const applyMode = () => {
    items.forEach(({ panel, tabId, toggleId }) => {
      panel.setAttribute('role', mq.matches ? 'tabpanel' : 'region');
      panel.setAttribute('aria-labelledby', mq.matches ? tabId : toggleId);
    });
  };
  mq.addEventListener('change', applyMode);

  tablist.addEventListener('click', (e) => {
    const tab = e.target.closest('.tabs-boxed-tab');
    if (tab) select(items.findIndex((it) => it.tab === tab));
  });

  tablist.addEventListener('keydown', (e) => {
    const i = items.findIndex((it) => it.tab === e.target);
    if (i < 0) return;
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % items.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + items.length) % items.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = items.length - 1;
    if (next !== null) {
      e.preventDefault();
      select(next);
      items[next].tab.focus();
    }
  });

  panelWrap.addEventListener('click', (e) => {
    const toggle = e.target.closest('.tabs-boxed-toggle');
    if (!toggle) return;
    const entry = items.find((it) => it.toggle === toggle);
    if (entry) setOpen(entry, !entry.item.classList.contains('is-open'));
  });

  block.replaceChildren(tablist, panelWrap);
  items.forEach((entry, i) => setOpen(entry, i === 0));
  applyMode();
  if (items.length) select(0);
}
