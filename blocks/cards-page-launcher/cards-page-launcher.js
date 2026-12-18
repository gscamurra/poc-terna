import { createOptimizedPicture } from '../../scripts/aem.js';

/**
 * cards-page-launcher: linked cards to related pages.
 * One row per card: cell 1 image; cell 2 title (strong/heading/first paragraph),
 * excerpt paragraph(s) and a link to the related page. The title is overlaid on
 * the image, the whole card is clickable through the card link. Cards sit in a
 * horizontally scrollable strip with previous/next buttons (shown only while
 * there is something to scroll to).
 * @param {Element} block
 */

function findTitle(body) {
  const heading = body.querySelector('h1, h2, h3, h4, h5, h6');
  if (heading) return heading;
  return [...body.children].find((child) => !child.querySelector('a[href]') && child.textContent.trim());
}

function buildCard(row) {
  const li = document.createElement('li');
  li.className = 'cards-page-launcher-card';
  const cells = [...row.children];
  const imageCell = cells.find((c) => c.querySelector('picture, img') && !c.textContent.trim());
  const body = cells.find((c) => c !== imageCell) || document.createElement('div');

  const media = document.createElement('div');
  media.className = 'cards-page-launcher-image';
  if (imageCell) media.append(...imageCell.childNodes);

  body.className = 'cards-page-launcher-body';
  const title = findTitle(body);
  let titleText = '';
  if (title) {
    titleText = title.textContent.trim();
    const titleEl = document.createElement('p');
    titleEl.className = 'cards-page-launcher-title';
    titleEl.textContent = titleText;
    title.remove();
    media.append(titleEl);
  }

  // as on the source, the whole card is one link named by its title and excerpt
  const link = body.querySelector('a[href]');
  let card = document.createElement('div');
  if (link) {
    card = document.createElement('a');
    card.href = link.getAttribute('href');
    ['target', 'rel'].forEach((attr) => {
      if (link.hasAttribute(attr)) card.setAttribute(attr, link.getAttribute(attr));
    });
    const linkText = link.textContent.trim();
    const linkP = link.closest('p');
    if (linkP && linkP.textContent.trim() === linkText) linkP.remove();
    else link.replaceWith(...link.childNodes);
  }
  card.classList.add('cards-page-launcher-cta');

  [...body.children].forEach((child) => {
    if (child.textContent.trim()) child.classList.add('cards-page-launcher-excerpt');
    else if (!child.querySelector('img')) child.remove();
  });

  const arrow = document.createElement('span');
  arrow.className = 'cards-page-launcher-arrow';
  arrow.setAttribute('aria-hidden', 'true');

  // spaces keep the title and excerpt apart in the link's text (ignored by the flex layout)
  card.append(media, ' ', body, ' ', arrow);
  li.append(card);
  return li;
}

function createNavButton(direction, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `cards-page-launcher-nav cards-page-launcher-${direction}`;
  button.setAttribute('aria-label', label);
  return button;
}

/* cards to advance per click, as on the source carousel: 1 / 2 (3 in view) / 3 (4 in view) */
function cardsPerStep(list) {
  const card = list.querySelector('li');
  if (!card) return { cardWidth: list.clientWidth, step: 1 };
  const { marginLeft, marginRight } = getComputedStyle(card);
  const cardWidth = card.offsetWidth + parseFloat(marginLeft) + parseFloat(marginRight);
  const inView = Math.round(list.clientWidth / cardWidth);
  if (inView >= 4) return { cardWidth, step: 3 };
  if (inView === 3) return { cardWidth, step: 2 };
  return { cardWidth, step: 1 };
}

function setupNav(block, list) {
  const prev = createNavButton('prev', 'Elemento precedente');
  const next = createNavButton('next', 'Elemento successivo');

  const update = () => {
    const max = list.scrollWidth - list.clientWidth;
    prev.disabled = list.scrollLeft <= 1;
    next.disabled = list.scrollLeft >= max - 1;
  };

  const move = (dir) => {
    const { cardWidth, step } = cardsPerStep(list);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.scrollBy({ left: dir * step * cardWidth, behavior: reduce ? 'auto' : 'smooth' });
  };

  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  list.addEventListener('scroll', update, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(list);

  block.append(prev, next);
  update();
}

export default async function decorate(block) {
  const ul = document.createElement('ul');
  ul.className = 'cards-page-launcher-list';
  [...block.children].forEach((row) => ul.append(buildCard(row)));

  ul.querySelectorAll('picture > img').forEach((img) => {
    const url = new URL(img.src, window.location.href);
    if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return;
    img.closest('picture').replaceWith(createOptimizedPicture(img.src, img.alt, false, [{ width: '500' }]));
  });
  block.replaceChildren(ul);
  setupNav(block, ul);
}
