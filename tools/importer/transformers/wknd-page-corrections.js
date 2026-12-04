/* eslint-disable */
/* global WebImporter */
// Persisted content edits (excat-persist-content-edit). Page corrections run on the page body for
// their URL; fragment corrections run on a fragment the import splits out, whichever page writes it.
// Keep `export default` the only export: the transformer save hook loads this file as a classic script.

// Original WKND articles (import-original-article), newest first, added to the article card lists.
const NEW_ARTICLE_CARDS = [
    {
      "path": "/us/en/magazine/himalayan-treks",
      "title": "Himalayan Treks",
      "description": "From wildflower meadows to the foot of Kanchenjunga: four Indian Himalayan treks that reward every step, and how to plan them.",
      "image": "https://main--eds-sandbox--yavi07.aem.live/us/en/magazine/media_18bbc0188b66b41876a3efd17512e3960f9507ebb.jpg"
    },
    {
      "path": "/us/en/magazine/lakshadweep-marine",
      "title": "Lakshadweep Lagoons",
      "description": "Snorkelling, diving and glass-bottom boats in India's coral islands: a guide to the marine side of Lakshadweep.",
      "image": "https://main--eds-sandbox--yavi07.aem.live/us/en/magazine/media_10f39292fcfb71089564037f8a044eb776b63ec33.jpg"
    },
    {
      "path": "/us/en/magazine/indian-jungle-safaris",
      "title": "Indian Jungle Safaris",
      "description": "Tigers in Ranthambore, swamp deer in Kanha and rhinos in Kaziranga: our guide to three of India's great wildlife parks.",
      "image": "https://main--eds-sandbox--yavi07.aem.live/us/en/magazine/media_198e473fe54c50ed017ec934c7d77debc31dfab3a.jpg"
    }
  ];

// Adds the new article cards at the top of the Cards Article table that lists magazine articles
// (identified by its Arctic Surfing card), cloning that card's row so the cells keep their shape.
// Card images are each article's published hero image (an absolute media URL: the import's
// adjustImageUrls rule drops relative image paths).
const addArticleCards = (main) => {
  const anchor = main.querySelector('table a[href*="magazine/arctic-surfing"]');
  const table = anchor && anchor.closest('table');
  const template = anchor && anchor.closest('tr');
  if (!table || !template) return;
  const firstCard = [...table.querySelectorAll('tr')].find((tr) => tr.querySelector('a[href*="/magazine/"]'));
  NEW_ARTICLE_CARDS.forEach((card) => {
    if (table.querySelector(`a[href$="${card.path}"]`)) return;
    const row = template.cloneNode(true);
    const img = row.querySelector('img');
    if (img) {
      img.setAttribute('src', card.image);
      img.setAttribute('alt', card.title);
      img.closest('picture')?.querySelectorAll('source').forEach((s) => s.remove());
    }
    const link = row.querySelector('a[href*="magazine/arctic-surfing"]');
    link.setAttribute('href', card.path);
    link.textContent = card.title;
    const heading = link.closest('h1, h2, h3, h4, h5, h6');
    if (heading) heading.removeAttribute('id');
    const text = [...row.querySelectorAll('p')].find((p) => !p.querySelector('img, picture, a'));
    if (text) text.textContent = card.description;
    firstCard.parentNode.insertBefore(row, firstCard);
  });
};

const CORRECTIONS = {
  // '<page URL: origin and path, no trailing slash, query or hash>': [(main, document) => { ... }],
  'https://wknd.site/us/en.html': [
    // Recent Articles: the original WKND articles first
    (main) => addArticleCards(main),
  ],
  'https://wknd.site/us/en/magazine.html': [
    // All Articles: the original WKND articles first
    (main) => addArticleCards(main),
  ],
  'https://wknd.site/us/en/faqs.html': [
    // "Need more help?": the source's placeholder (#) phone and e-mail links become tel: and mailto:
    // links; the e-mail link text becomes the whole address ("info" was outside the link).
    (main) => main.querySelectorAll('a').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (href && !href.endsWith('#')) return;
      const label = a.textContent.trim();
      if (label === '1-800-800-0000') {
        a.setAttribute('href', 'tel:+18008000000');
      } else if (label === '@wknd.com') {
        const prev = a.previousSibling;
        if (prev && prev.nodeType === 3 && /info$/.test(prev.textContent)) {
          prev.textContent = prev.textContent.replace(/info$/, '');
        }
        a.textContent = 'info@wknd.com';
        a.setAttribute('href', 'mailto:info@wknd.com');
      }
    }),
  ],
};

const FRAGMENT_CORRECTIONS = {
  // '<fragment document path, e.g. fragments/authors/jane-doe>': [(fragment, document) => { ... }],
};

const pageKey = (u) => {
  try { const { origin, pathname } = new URL(u); return `${origin}${pathname.replace(/\/$/, '')}`; }
  catch { return u; }
};

// The fragment's document path as the import saves it: no `.`, empty or trailing segments.
const fragmentKey = (p) => String(p).replace(/\\/g, '/').replace(/\.plain\.html$/, '').split('/')
  .reduce((parts, part) => {
    if (part === '..') parts.pop();
    else if (part && part !== '.') parts.push(part);
    return parts;
  }, [])
  .join('/');

function applyCorrections(element, payload, pageCorrections, fragmentCorrections) {
  const { document, params } = payload || {};
  if (!document || !params) return;
  if (element === document.body) {
    if (!params.originalURL) return;
    (pageCorrections[pageKey(params.originalURL)] || []).forEach((fix) => fix(element, document));
    return;
  }
  const fragment = (params.fragments || []).find((f) => f.element === element);
  if (!fragment || typeof fragment.path !== 'string') return;
  (fragmentCorrections[fragmentKey(fragment.path)] || []).forEach((fix) => fix(element, document));
}

export default function transform(hookName, element, payload) {
  if (hookName !== 'afterTransform') return;
  applyCorrections(element, payload, CORRECTIONS, FRAGMENT_CORRECTIONS);
}
