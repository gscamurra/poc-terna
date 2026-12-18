import { createOptimizedPicture } from '../../scripts/aem.js';

/**
 * cards-profile: one row per person. Cell 1 portrait, cell 2 name, role, CV link.
 * @param {Element} block
 */
export default function decorate(block) {
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    li.className = 'cards-profile-card';
    while (row.firstElementChild) li.append(row.firstElementChild);
    [...li.children].forEach((div) => {
      if (div.children.length === 1 && div.querySelector('picture')) {
        div.className = 'cards-profile-image';
      } else {
        div.className = 'cards-profile-body';
        const first = div.firstElementChild;
        if (first && !first.querySelector('a')) first.classList.add('cards-profile-name');
        div.querySelectorAll('a[href]').forEach((a) => {
          if (a.closest('p') && a.closest('p').textContent.trim() === a.textContent.trim()) {
            a.closest('p').classList.add('cards-profile-link');
          }
        });
      }
    });
    ul.append(li);
  });
  ul.querySelectorAll('picture > img').forEach((img) => {
    const url = new URL(img.src, window.location.href);
    if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return;
    img.closest('picture').replaceWith(createOptimizedPicture(img.src, img.alt, false, [{ width: '500' }]));
  });
  block.replaceChildren(ul);
}
