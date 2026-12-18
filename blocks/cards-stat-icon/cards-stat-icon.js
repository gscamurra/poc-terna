import { createOptimizedPicture } from '../../scripts/aem.js';

/**
 * cards-stat-icon: row of key figures, each with an icon.
 * One row per figure: cell 1 icon image; cell 2 label paragraph (e.g. TERMOELETTRICO),
 * value paragraph (e.g. "162,6 TWh", optionally bold) and caption paragraph
 * (e.g. "produzione annua"). Values stay paragraphs (no headings).
 * @param {Element} block
 */

function classifyText(body) {
  const items = [...body.children].filter((child) => child.textContent.trim());
  if (!items.length) return;
  // value: the bold paragraph if authored, otherwise the middle paragraph
  let valueIdx = items.findIndex((p) => p.querySelector('strong, b')
    && p.textContent.trim() === p.querySelector('strong, b').textContent.trim());
  if (valueIdx < 0) valueIdx = items.length >= 3 ? 1 : 0;
  items.forEach((item, i) => {
    if (i < valueIdx) item.classList.add('cards-stat-icon-label');
    else if (i === valueIdx) item.classList.add('cards-stat-icon-value');
    else item.classList.add('cards-stat-icon-caption');
  });
}

export default function decorate(block) {
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    li.className = 'cards-stat-icon-card';
    const cells = [...row.children];
    const iconCell = cells.find((c) => c.querySelector('picture, img') && !c.textContent.trim());
    const body = cells.find((c) => c !== iconCell);

    if (iconCell) {
      iconCell.className = 'cards-stat-icon-icon';
      iconCell.querySelectorAll('img').forEach((img) => {
        // icons are decorative: the label beside them carries the meaning
        if (!img.getAttribute('alt')) img.setAttribute('alt', '');
      });
      li.append(iconCell);
    }
    if (body) {
      body.className = 'cards-stat-icon-body';
      classifyText(body);
      li.append(body);
    }
    ul.append(li);
  });

  ul.querySelectorAll('picture > img').forEach((img) => {
    const url = new URL(img.src, window.location.href);
    if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return;
    img.closest('picture').replaceWith(createOptimizedPicture(img.src, img.alt, false, [{ width: '160' }]));
  });
  block.replaceChildren(ul);
}
