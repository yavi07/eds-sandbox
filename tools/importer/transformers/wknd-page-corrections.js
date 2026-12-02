/* eslint-disable */
/* global WebImporter */
// Persisted content edits (excat-persist-content-edit). Page corrections run on the page body for
// their URL; fragment corrections run on a fragment the import splits out, whichever page writes it.
// Keep `export default` the only export: the transformer save hook loads this file as a classic script.

const CORRECTIONS = {
  // '<page URL: origin and path, no trailing slash, query or hash>': [(main, document) => { ... }],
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
