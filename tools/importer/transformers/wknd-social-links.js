/* eslint-disable */
/* global WebImporter */
// WKND is a fictional brand: the source's contributor and author social links are "#" placeholders
// (e.g. "#facebook-staceyroswell"). They point at the networks' home pages instead, so every link
// goes somewhere. Only placeholder links (a bare or same-page "#..." href) named after a network
// are changed; real profile links are left alone.

const NETWORKS = {
  facebook: 'https://www.facebook.com/',
  twitter: 'https://x.com/',
  instagram: 'https://www.instagram.com/',
};

const isPlaceholder = (href) => href.startsWith('#') || /^https?:\/\/(www\.)?wknd\.site\/[^#]*#/.test(href);

// eslint-disable-next-line no-unused-vars
export default function transform(hookName, element, payload) {
  if (hookName !== 'afterTransform' || !element) return;
  element.querySelectorAll('a[href]').forEach((a) => {
    if (!isPlaceholder(a.getAttribute('href'))) return;
    const url = NETWORKS[a.textContent.trim().toLowerCase()];
    if (url) a.setAttribute('href', url);
  });
}
