/**
 * accordion-section-nav
 * Optional first row with a single cell: toggle title for the whole bar.
 * Each following row: cell 1 group label, cell 2 list of links
 * (first link = group landing page, following links = its sub-pages).
 * @param {Element} block
 */

/**
 * Normalises a path for comparison: lower case, no trailing slash or .html,
 * and without the local /content preview prefix.
 * @param {string} path
 * @returns {string}
 */
function normalisePath(path) {
  return path
    .toLowerCase()
    .replace(/^\/content(?=\/)/, '')
    .replace(/\.html$/, '')
    .replace(/\/$/, '');
}

/**
 * Moves the cell content into a summary and marks the text element
 * (authored paragraph or a generated span) for styling.
 * @param {HTMLElement} summary
 * @param {Element} cell
 * @param {string} textClass
 */
function fillSummary(summary, cell, textClass) {
  const para = cell.querySelector('p, h1, h2, h3, h4, h5, h6');
  if (para) {
    para.classList.add(textClass);
    summary.append(...cell.childNodes);
  } else {
    const span = document.createElement('span');
    span.className = textClass;
    span.append(...cell.childNodes);
    summary.append(span);
  }
}

/**
 * Marks the link to the current page and opens the group containing it.
 * @param {Element} groups
 */
function markCurrentPage(groups) {
  const current = normalisePath(window.location.pathname);
  if (!current) return;
  const pathOf = (link) => normalisePath(new URL(link.href, window.location.href).pathname);
  const allGroups = [...groups.querySelectorAll('.accordion-section-nav-group')];
  let activeGroup = null;
  allGroups.forEach((group) => {
    group.querySelectorAll('a[href]').forEach((link) => {
      if (pathOf(link) === current) {
        link.setAttribute('aria-current', 'page');
        activeGroup = activeGroup || group;
      }
    });
  });
  // otherwise open the group whose landing page is an ancestor of the current page
  if (!activeGroup) {
    activeGroup = allGroups.find((group) => {
      const landing = group.querySelector('a[href]');
      const target = landing && pathOf(landing);
      return target && current.startsWith(`${target}/`);
    });
  }
  if (activeGroup) activeGroup.open = true;
}

export default async function decorate(block) {
  const rows = [...block.children];
  let title = null;
  if (rows.length && rows[0].children.length === 1) {
    title = rows.shift().firstElementChild;
  }

  const groups = document.createElement('div');
  groups.className = 'accordion-section-nav-groups';

  rows.forEach((row) => {
    const [labelCell, bodyCell] = [...row.children];
    if (!labelCell) return;
    const details = document.createElement('details');
    details.className = 'accordion-section-nav-group';
    const summary = document.createElement('summary');
    summary.className = 'accordion-section-nav-group-label';
    fillSummary(summary, labelCell, 'accordion-section-nav-group-label-text');
    details.append(summary);
    if (bodyCell) {
      const body = document.createElement('div');
      body.className = 'accordion-section-nav-group-body';
      body.append(...bodyCell.childNodes);
      details.append(body);
    }
    groups.append(details);
  });

  markCurrentPage(groups);

  if (title) {
    const outer = document.createElement('details');
    outer.className = 'accordion-section-nav-toggle';
    const summary = document.createElement('summary');
    summary.className = 'accordion-section-nav-title';
    fillSummary(summary, title, 'accordion-section-nav-title-text');
    outer.append(summary, groups);
    block.replaceChildren(outer);
  } else {
    block.replaceChildren(groups);
  }
}
