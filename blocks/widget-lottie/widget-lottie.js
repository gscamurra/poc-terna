import { loadScript } from '../../scripts/aem.js';

/**
 * widget-lottie: centered key figure + caption followed by a Lottie animation.
 *
 * Authoring:
 * - Row 1: figure paragraph (e.g. "264,7 TWh", optionally bold) + caption paragraph(s).
 * - Row 2 (optional): link to a Lottie JSON. Without it the block plays the bundled
 *   `blocks/widget-lottie/data/landscape.json` (terna.it generation landscape).
 *   A link text that is not the URL itself is used as the animation accessible name.
 *
 * The lottie-web player (pinned version, light SVG build) is loaded only when the
 * block approaches the viewport. As on the source, the animation plays once when it
 * enters the viewport (pausing off-screen) and rests on its final frame; a pause/play
 * toggle is shown while it plays. With prefers-reduced-motion the final frame is
 * shown and nothing plays.
 * @param {Element} block
 */

const BLOCK = 'widget-lottie';
const LOTTIE_VERSION = '5.12.2';
const LOTTIE_SRC = `https://cdn.jsdelivr.net/npm/lottie-web@${LOTTIE_VERSION}/build/player/lottie_light.min.js`;

const LABELS = {
  it: { pause: 'Metti in pausa l\'animazione', play: 'Riproduci l\'animazione' },
  en: { pause: 'Pause animation', play: 'Play animation' },
};

function findJsonLink(block) {
  return [...block.querySelectorAll('a[href]')].find((a) => {
    try {
      return /\.json$/i.test(new URL(a.href, window.location.href).pathname);
    } catch (e) {
      return false;
    }
  });
}

async function fetchJson(url) {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    return await resp.json();
  } catch (e) {
    return null;
  }
}

function whenNearViewport(el, callback) {
  if (!('IntersectionObserver' in window)) {
    callback();
    return;
  }
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      io.disconnect();
      callback();
    }
  }, { rootMargin: '300px 0px' });
  io.observe(el);
}

export default function decorate(block) {
  // the site locale is in the path (/it/, /en/); <html lang> may still be the boilerplate default
  const pathLang = window.location.pathname.split('/').find((seg) => LABELS[seg]);
  const lang = pathLang || (document.documentElement.lang || 'it').slice(0, 2).toLowerCase();
  const labels = LABELS[lang] || LABELS.it;
  const base = `${window.hlx?.codeBasePath || ''}/blocks/${BLOCK}`;

  /* ---------- animation source ---------- */
  const link = findJsonLink(block);
  const dataUrl = link ? link.href : `${base}/data/landscape.json`;
  let animLabel = '';
  if (link) {
    const text = link.textContent.trim();
    if (text && text !== link.href && !/\.json$/i.test(text)) animLabel = text;
    const linkRow = [...block.children].find((row) => row.contains(link));
    const linkWrapper = link.closest('p') || link;
    linkWrapper.remove();
    if (linkRow && !linkRow.textContent.trim() && !linkRow.querySelector('picture, img')) linkRow.remove();
  }

  /* ---------- figure + caption ---------- */
  const stat = document.createElement('div');
  stat.className = `${BLOCK}-stat`;
  const items = [];
  [...block.children].forEach((row) => {
    [...row.children].forEach((cell) => {
      const children = [...cell.children];
      if (children.length) items.push(...children);
      else if (cell.textContent.trim()) {
        const p = document.createElement('p');
        p.append(...cell.childNodes);
        items.push(p);
      }
    });
  });
  const texts = items.filter((item) => item.textContent.trim());
  texts.forEach((item, i) => {
    item.classList.add(i === 0 ? `${BLOCK}-value` : `${BLOCK}-caption`);
    stat.append(item);
  });

  /* ---------- animation container ---------- */
  const figure = document.createElement('div');
  figure.className = `${BLOCK}-animation`;
  const stage = document.createElement('div');
  stage.className = `${BLOCK}-stage`;
  if (animLabel) {
    stage.setAttribute('role', 'img');
    stage.setAttribute('aria-label', animLabel);
  } else {
    stage.setAttribute('aria-hidden', 'true');
  }
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = `${BLOCK}-toggle`;
  toggle.hidden = true;
  figure.append(stage, toggle);

  block.replaceChildren(...(texts.length ? [stat] : []), figure);

  /* ---------- lazy player ---------- */
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let anim;
  let userPaused = false;
  let inView = false;
  let done = false;

  const setToggle = (playing) => {
    toggle.setAttribute('aria-label', playing ? labels.pause : labels.play);
    toggle.dataset.state = playing ? 'playing' : 'paused';
  };

  const showEnd = () => {
    done = true;
    anim.goToAndStop(Math.max(anim.totalFrames - 1, 0), true);
    toggle.hidden = true;
  };

  // Source plays once when in view and rests on the final frame.
  const sync = () => {
    if (!anim || done) return;
    if (motion.matches) {
      showEnd();
      return;
    }
    toggle.hidden = false;
    const shouldPlay = !userPaused && inView;
    if (shouldPlay) anim.play();
    else anim.pause();
    setToggle(!userPaused);
  };

  toggle.addEventListener('click', () => {
    userPaused = !userPaused;
    sync();
  });
  motion.addEventListener?.('change', sync);

  whenNearViewport(block, async () => {
    const [data] = await Promise.all([
      fetchJson(dataUrl),
      loadScript(LOTTIE_SRC).catch(() => null),
    ]);
    if (!data || !window.lottie) {
      figure.remove();
      return;
    }
    if (data.w && data.h) stage.style.aspectRatio = `${data.w} / ${data.h}`;
    anim = window.lottie.loadAnimation({
      container: stage,
      renderer: 'svg',
      loop: false,
      autoplay: false,
      animationData: data,
      rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: true },
    });
    block.classList.add('is-loaded');
    anim.addEventListener('complete', showEnd);
    anim.addEventListener('DOMLoaded', sync);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        inView = entries.some((e) => e.isIntersecting);
        sync();
      }).observe(stage);
    } else {
      inView = true;
      sync();
    }
  });
}
