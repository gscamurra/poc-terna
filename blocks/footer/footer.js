/**
 * Fetches the footer fragment (metadata-independent dual fetch):
 * /content/footer.plain.html (local preview) first, then /footer.plain.html (DA/EDS).
 * Relative image URLs are resolved against the fragment URL.
 * @returns {Promise<HTMLElement|null>} container holding the fragment sections
 */
async function fetchFooterFragment() {
  let resp = await fetch('/content/footer.plain.html');
  if (!resp.ok) resp = await fetch('/footer.plain.html');
  if (!resp.ok) return null;
  const container = document.createElement('div');
  container.innerHTML = await resp.text();
  const base = new URL(resp.url || '/footer.plain.html', window.location.href);
  container.querySelectorAll('img[src]').forEach((img) => {
    img.src = new URL(img.getAttribute('src'), base).href;
  });
  container.querySelectorAll('source[srcset]').forEach((source) => {
    source.srcset = new URL(source.getAttribute('srcset'), base).href;
  });
  return container;
}

/**
 * True when every link in the list wraps an image (icon list).
 * @param {HTMLUListElement} ul list
 * @returns {boolean}
 */
function isIconList(ul) {
  const links = [...ul.querySelectorAll('a')];
  return links.length > 0 && links.every((a) => a.querySelector('img') && !a.textContent.trim());
}

/**
 * Classifies a fragment section by its content.
 * @param {HTMLElement} section top-level fragment section
 * @returns {string} section role
 */
function classifySection(section) {
  const ul = section.querySelector('ul');
  const links = [...section.querySelectorAll('a')];
  const heading = section.querySelector('h1, h2, h3, h4, h5, h6');
  if (ul && isIconList(ul)) return 'brand';
  if (ul) return 'links';
  if (links.length && links.every((a) => a.querySelector('img'))) return 'badges';
  if (heading) return 'about';
  return 'legal';
}

/**
 * Decorates a brand section: logo paragraph + social icon list.
 * @param {HTMLElement} section section
 */
function decorateBrand(section) {
  const logo = section.querySelector('p');
  if (logo) logo.className = 'footer-logo';
  const ul = section.querySelector('ul');
  if (ul) ul.className = 'footer-social';
}

/**
 * Decorates a link column; a column without a heading continues the previous one.
 * @param {HTMLElement} section section
 */
function decorateLinks(section) {
  if (!section.querySelector('h1, h2, h3, h4, h5, h6')) {
    section.classList.add('footer-links-continued');
  }
}

/**
 * Loads and decorates the footer.
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  const fragment = await fetchFooterFragment();
  block.textContent = '';
  if (!fragment) return;

  const inner = document.createElement('div');
  inner.className = 'footer-inner';
  let mainRow = null;

  [...fragment.children].forEach((section) => {
    const role = classifySection(section);
    section.classList.add(`footer-${role}`);
    if (role === 'brand') decorateBrand(section);
    if (role === 'links') decorateLinks(section);

    if (role === 'about' || role === 'links') {
      if (!mainRow) {
        mainRow = document.createElement('div');
        mainRow.className = 'footer-main';
        inner.append(mainRow);
      }
      const prev = mainRow.lastElementChild;
      if (section.classList.contains('footer-links-continued') && prev
        && (prev.classList.contains('footer-links') || prev.classList.contains('footer-links-group'))) {
        // a heading-less link list continues the previous column: group them
        let group = prev;
        if (!prev.classList.contains('footer-links-group')) {
          group = document.createElement('div');
          group.className = 'footer-links-group';
          prev.replaceWith(group);
          group.append(prev);
        }
        group.append(section);
      } else {
        mainRow.append(section);
      }
    } else {
      mainRow = null;
      inner.append(section);
    }
  });

  inner.querySelectorAll('a[target="_blank"]').forEach((a) => {
    a.rel = 'noopener noreferrer';
  });

  block.append(inner);
}
