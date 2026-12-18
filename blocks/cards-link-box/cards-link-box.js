/**
 * cards-link-box: solid colored link box(es) (e.g. "DATI.TERNA").
 * One row per box: optional (usually empty) image cell; text cell with the title
 * (first paragraph without a link, or a heading), optional short text and a link
 * paragraph. The whole box is clickable through its link (stretched link), and the
 * link gets a trailing arrow.
 * @param {Element} block
 */

const ARROW_SVG = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M4 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export default function decorate(block) {
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    li.className = 'cards-link-box-card';
    const body = document.createElement('div');
    body.className = 'cards-link-box-body';

    [...row.children].forEach((cell) => {
      // drop empty placeholder cells (e.g. the unused image column)
      if (!cell.textContent.trim() && !cell.querySelector('picture, img')) return;
      body.append(...cell.childNodes);
    });

    const title = body.querySelector('h1, h2, h3, h4, h5, h6')
      || [...body.children].find((c) => c.textContent.trim() && !c.querySelector('a[href]'));
    if (title) title.classList.add('cards-link-box-title');

    const link = body.querySelector('a[href]');
    if (link) {
      link.classList.add('cards-link-box-link');
      const linkP = link.closest('p');
      if (linkP) linkP.classList.add('cards-link-box-cta');
      // keep authored arrow images decorative, otherwise add the arrow icon
      const authoredIcon = link.querySelector('picture, img');
      if (authoredIcon) {
        link.querySelectorAll('img').forEach((img) => img.setAttribute('alt', ''));
        authoredIcon.classList.add('cards-link-box-arrow');
      } else {
        const arrow = document.createElement('span');
        arrow.className = 'cards-link-box-arrow';
        arrow.innerHTML = ARROW_SVG;
        link.append(arrow);
      }
      li.classList.add('has-link');
    }

    [...body.children].forEach((child) => {
      if (child !== title && !child.classList.contains('cards-link-box-cta')) {
        child.classList.add('cards-link-box-text');
      }
    });

    li.append(body);
    ul.append(li);
  });
  block.replaceChildren(ul);
}
