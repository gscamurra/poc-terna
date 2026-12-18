/**
 * table-grouped-head: data table with grouped header rows.
 *
 * The first N rows are header rows (default 2: group row + sub-header row;
 * option classes `head-1` / `head-3` change N). In header rows, an empty cell
 * following a filled cell extends that cell (colspan); leading empty cells stay
 * empty headers. Remaining rows are body rows.
 * @param {Element} block
 */

function headRowCount(block, total) {
  const token = [...block.classList].find((c) => /^head-\d$/.test(c));
  const n = token ? parseInt(token.slice(5), 10) : 2;
  return Math.max(0, Math.min(n, total - 1));
}

function moveContent(from, to) {
  if (from.children.length === 1 && from.firstElementChild.tagName === 'P') {
    to.append(...from.firstElementChild.childNodes);
  } else {
    to.append(...from.childNodes);
  }
}

export default function decorate(block) {
  const rows = [...block.children];
  const headCount = headRowCount(block, rows.length);

  const table = document.createElement('table');
  const thead = document.createElement('thead');
  const tbody = document.createElement('tbody');

  rows.forEach((row, r) => {
    const tr = document.createElement('tr');
    const cells = [...row.children];
    if (r < headCount) {
      let last = null;
      cells.forEach((cell) => {
        const empty = !cell.textContent.trim() && !cell.querySelector('img, picture');
        if (empty && last) {
          last.colSpan += 1;
          return;
        }
        const th = document.createElement('th');
        th.scope = 'col';
        const label = document.createElement('span');
        moveContent(cell, label);
        th.append(label);
        if (!empty) last = th;
        tr.append(th);
      });
      if (cells.length === 1 || tr.children.length === 1) {
        tr.classList.add('table-grouped-head-caption');
      } else if (r < headCount - 1) {
        tr.classList.add('table-grouped-head-group');
      }
      thead.append(tr);
    } else {
      cells.forEach((cell) => {
        const td = document.createElement('td');
        moveContent(cell, td);
        tr.append(td);
      });
      tbody.append(tr);
    }
  });

  // a leading header row with a single cell spanning the table is its title: use a real <caption>
  const firstRow = thead.firstElementChild;
  let captionText = '';
  if (firstRow && firstRow.classList.contains('table-grouped-head-caption')
    && firstRow.children.length === 1) {
    const caption = document.createElement('caption');
    caption.className = 'table-grouped-head-caption';
    moveContent(firstRow.firstElementChild, caption);
    captionText = caption.textContent.trim();
    firstRow.remove();
    table.append(caption);
  }

  if (thead.children.length) table.append(thead);
  table.append(tbody);

  const scroller = document.createElement('div');
  scroller.className = 'table-grouped-head-scroll';
  scroller.tabIndex = 0;
  scroller.setAttribute('role', 'region');
  const headLabel = thead.querySelector('.table-grouped-head-caption th');
  const label = captionText || (headLabel && headLabel.textContent.trim());
  if (label) scroller.setAttribute('aria-label', label);
  scroller.append(table);
  block.replaceChildren(scroller);
}
