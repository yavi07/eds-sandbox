/* eslint-disable */
/* global WebImporter */
// Article metadata the source shows only outside the article: its publish date (from the
// "up next" story lists on every article, e.g. "Thursday, 9 Jul 2020") and its author (from
// the article's own "By <name>" byline). Stored on params.extraMetadata, which the import
// script adds to the page's Metadata block as "Publication Date" (ISO) and "Author".

const PUBLICATION_DATES = {
  '/us/en/magazine/arctic-surfing': '2020-07-09',
  '/us/en/magazine/guide-la-skateparks': '2020-09-30',
  '/us/en/magazine/san-diego-surf': '2020-07-09',
  '/us/en/magazine/ski-touring': '2020-09-30',
  '/us/en/magazine/western-australia': '2020-07-09',
};

const pagePath = (url) => {
  try { return new URL(url).pathname.replace(/\.html?$/, '').replace(/\/$/, ''); }
  catch { return ''; }
};

export default function transform(hookName, element, payload) {
  if (hookName !== 'afterTransform' || !element) return;
  const { document, params } = payload || {};
  if (!document || !params || element !== document.body || !params.originalURL) return;
  const extra = {};
  const date = PUBLICATION_DATES[pagePath(params.originalURL)];
  if (date) extra['Publication Date'] = date;
  const byline = [...element.querySelectorAll('h4, h5, h6, p')]
    .map((el) => el.textContent.replace(/\s+/g, ' ').trim())
    .find((t) => /^by\s+\S/i.test(t));
  if (byline) extra.Author = byline.replace(/^by\s+/i, '');
  params.extraMetadata = { ...(params.extraMetadata || {}), ...extra };
}
