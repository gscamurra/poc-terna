import { createOptimizedPicture } from '../../scripts/aem.js';

/**
 * hero-prefooter: full-width photo banner with an overlaid tagline, placed
 * above the footer.
 * Row 1: background image. Row 2: tagline paragraph (optional heading / CTA).
 * The banner is below the fold, so the image stays lazy-loaded.
 * @param {Element} block
 */
export default function decorate(block) {
  const rows = [...block.children];
  const imageRow = rows.find((row) => row.querySelector('picture, img') && !row.textContent.trim());
  const textRows = rows.filter((row) => row !== imageRow);

  const media = document.createElement('div');
  media.className = 'hero-prefooter-image';
  const source = imageRow || block;
  const picture = source.querySelector('picture') || source.querySelector('img');
  if (picture) {
    const wrapper = picture.parentElement;
    media.append(picture);
    if (wrapper && wrapper.tagName === 'P' && !wrapper.textContent.trim()) wrapper.remove();
  }
  media.querySelectorAll('img').forEach((img) => {
    // decorative backdrop: the tagline carries the message
    if (!img.getAttribute('alt')) img.setAttribute('alt', '');
    const url = new URL(img.src, window.location.href);
    if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return;
    const optimized = createOptimizedPicture(img.src, img.alt, false, [
      { media: '(min-width: 900px)', width: '2000' },
      { width: '900' },
    ]);
    (img.closest('picture') || img).replaceWith(optimized);
  });

  const content = document.createElement('div');
  content.className = 'hero-prefooter-content';
  textRows.forEach((row) => {
    [...row.children].forEach((cell) => {
      if (cell.children.length) content.append(...cell.children);
      else if (cell.textContent.trim()) {
        const p = document.createElement('p');
        p.append(...cell.childNodes);
        content.append(p);
      }
    });
  });

  block.replaceChildren(...(media.children.length ? [media] : []), content);
}
