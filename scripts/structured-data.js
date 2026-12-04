import { getMetadata } from './aem.js';

/**
 * Adds schema.org JSON-LD to the page, built from page metadata and the decorated
 * content, so nothing has to be authored:
 *   every page           BreadcrumbList (below the site home)
 *   /us/en               WebSite + Organization
 *   /us/en/magazine/*    Article (headline, image, author, datePublished)
 *   /us/en/adventures/*  TouristTrip (activity, price offer)
 *   any accordion-faq    FAQPage
 * Runs after sections load (lazy phase), so blocks are already decorated.
 */

const HOME = '/us/en';
const ORG_NAME = 'WKND';

const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');

function absolute(url) {
  try {
    return new URL(url, window.location.origin).href;
  } catch (e) {
    return undefined;
  }
}

function pageUrl() {
  const canonical = document.querySelector('link[rel="canonical"]')?.href;
  return canonical || `${window.location.origin}${window.location.pathname}`;
}

function organization() {
  return {
    '@type': 'Organization',
    '@id': `${window.location.origin}${HOME}#organization`,
    name: ORG_NAME,
    url: `${window.location.origin}${HOME}`,
    logo: `${window.location.origin}/icons/wknd-logo.svg`,
  };
}

function pageTitle(main) {
  return text(main.querySelector('h1')) || getMetadata('og:title') || document.title;
}

function breadcrumbs(main, path) {
  if (!path.startsWith(`${HOME}/`)) return null;
  const segments = path.slice(HOME.length + 1).split('/').filter(Boolean);
  const items = [{ name: 'Home', item: `${window.location.origin}${HOME}` }];
  segments.forEach((segment, i) => {
    const last = i === segments.length - 1;
    const name = last
      ? getMetadata('og:title') || pageTitle(main)
      : segment.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    items.push({ name, item: `${window.location.origin}${HOME}/${segments.slice(0, i + 1).join('/')}` });
  });
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, i) => ({ '@type': 'ListItem', position: i + 1, ...entry })),
  };
}

function website() {
  return {
    '@type': 'WebSite',
    '@id': `${window.location.origin}${HOME}#website`,
    name: ORG_NAME,
    url: `${window.location.origin}${HOME}`,
    publisher: { '@id': `${window.location.origin}${HOME}#organization` },
  };
}

function isoDate(value) {
  const date = value && new Date(value);
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : undefined;
}

function article(main) {
  // author: page metadata, else the author bio block's name, else a "By <name>" byline heading
  let author = getMetadata('author') || text(main.querySelector('.columns-author-bio :is(h2, h3, h4)'));
  if (!author) {
    const byline = [...main.querySelectorAll('h4, h5, h6, p')]
      .map(text).find((t) => /^by\s+\S/i.test(t));
    if (byline) author = byline.replace(/^by\s+/i, '');
  }
  const image = getMetadata('og:image');
  return {
    '@type': 'Article',
    headline: pageTitle(main),
    description: getMetadata('description') || undefined,
    image: image ? [absolute(image)] : undefined,
    author: author ? { '@type': 'Person', name: author } : undefined,
    datePublished: isoDate(getMetadata('publication-date')),
    publisher: organization(),
    mainEntityOfPage: pageUrl(),
  };
}

function facts(main) {
  const map = {};
  main.querySelectorAll('.adventure-fact .adventure-fact-item').forEach((item) => {
    const label = text(item.querySelector('dt')).toLowerCase();
    if (label) map[label] = text(item.querySelector('dd'));
  });
  return map;
}

function touristTrip(main) {
  const fact = facts(main);
  const image = getMetadata('og:image');
  const price = parseFloat((fact.price || '').replace(/[^0-9.]/g, ''));
  return {
    '@type': 'TouristTrip',
    name: getMetadata('og:title') || pageTitle(main),
    description: getMetadata('description') || undefined,
    image: image ? absolute(image) : undefined,
    url: pageUrl(),
    touristType: fact.difficulty ? `${fact.difficulty} level` : undefined,
    provider: { '@id': `${window.location.origin}${HOME}#organization` },
    offers: Number.isFinite(price) ? {
      '@type': 'Offer',
      price,
      priceCurrency: 'USD',
      url: pageUrl(),
    } : undefined,
  };
}

function faqPage(main) {
  const questions = [...main.querySelectorAll('.accordion-faq .accordion-faq-item')]
    .map((item) => ({
      name: text(item.querySelector('summary')),
      answer: text(item.querySelector('.accordion-faq-item-body')),
    }))
    .filter(({ name, answer }) => name && answer);
  if (!questions.length) return null;
  return {
    '@type': 'FAQPage',
    mainEntity: questions.map(({ name, answer }) => ({
      '@type': 'Question',
      name,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
}

export default function addStructuredData(doc = document) {
  const main = doc.querySelector('main');
  if (!main || window.isErrorPage) return;
  if (doc.querySelector('script[type="application/ld+json"][data-generated]')) return;
  // the local workspace preview serves pages under /content/
  const path = window.location.pathname
    .replace(/^\/content(?=\/us\/)/, '')
    .replace(/\.html$/, '')
    .replace(/\/$/, '') || '/';

  const graph = [];
  if (path === HOME) graph.push(website(), organization());
  else if (path.startsWith(`${HOME}/magazine/`)) graph.push(article(main));
  else if (path.startsWith(`${HOME}/adventures/`)) graph.push(touristTrip(main), organization());
  const faq = faqPage(main);
  if (faq) graph.push(faq);
  const crumbs = breadcrumbs(main, path);
  if (crumbs) graph.push(crumbs);
  if (!graph.length) return;

  const script = doc.createElement('script');
  script.type = 'application/ld+json';
  script.dataset.generated = '';
  // JSON.stringify drops the undefined optional fields
  script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
  doc.head.append(script);
}
