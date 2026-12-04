/* eslint-disable */
/* global WebImporter */

// Original WKND magazine articles (no wknd.site source). Each article is a draft source page in
// tools/importer/drafts/articles/<slug>.html (the drafts are the articles' source of truth: edit
// them, then re-import), served by the local preview and imported with
//   run-bulk-import.js --import-script tools/importer/import-original-article.bundle.js \
//     --urls tools/importer/drafts/articles/urls.txt --force
// The draft is plain semantic HTML:
//   head: title, description, og:image, eds-path, publication-date, author
//   body: figure.hero img | article (h1, p.byline, p, blockquote, section > h2/figure/p/ul,
//         p.credits) | aside.author-bio (img, h2, p) | nav.related ul > li (a, time[datetime])
// The output matches the migrated articles: hero section, breadcrumb section, then an
// "aside, aside-inset" section with the story, the author bio block and the related-story list.

const SOCIAL = [
  ['Facebook', 'https://www.facebook.com/'],
  ['Twitter', 'https://x.com/'],
  ['Instagram', 'https://www.instagram.com/'],
];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// source date style: "Thursday, 9 Jul 2020"
function formatDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const weekday = date.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long' });
  return `${weekday}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function el(document, tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function imageParagraph(document, img) {
  const p = el(document, 'p');
  const copy = el(document, 'img');
  copy.src = img.getAttribute('src');
  copy.alt = img.getAttribute('alt') || '';
  p.append(copy);
  return p;
}

// the story body: paragraphs, quote, titled sections with an image, copy and lists
function appendBody(document, target, article) {
  [...article.children].forEach((node) => {
    const tag = node.tagName.toLowerCase();
    if (tag === 'h1' || node.classList.contains('byline')) return;
    if (tag === 'section') {
      [...node.children].forEach((child) => {
        if (child.tagName === 'FIGURE') {
          const img = child.querySelector('img');
          if (img) target.append(imageParagraph(document, img));
        } else {
          target.append(child.cloneNode(true));
        }
      });
      return;
    }
    if (node.classList.contains('credits')) {
      // photo credits as a small italic line
      const p = el(document, 'p');
      const em = el(document, 'em');
      em.append(...[...node.childNodes].map((n) => n.cloneNode(true)));
      p.append(em);
      target.append(p);
      return;
    }
    target.append(node.cloneNode(true));
  });
}

export default {
  transform: ({ document, params }) => {
    const meta = (name) => document.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute('content') || '';
    const main = el(document, 'div');
    const article = document.querySelector('article');
    const title = document.querySelector('title')?.textContent.trim() || '';

    // 1. hero image
    const hero = document.querySelector('figure.hero img');
    if (hero) main.append(imageParagraph(document, hero));
    main.append(el(document, 'hr'));

    // 2. breadcrumb
    main.append(WebImporter.Blocks.createBlock(document, { name: 'Section Metadata', cells: { style: 'breadcrumb' } }));
    const crumbs = el(document, 'ul');
    const magazine = el(document, 'a', 'Magazine');
    magazine.href = '/us/en/magazine';
    const crumbMagazine = el(document, 'li');
    crumbMagazine.append(magazine);
    crumbs.append(crumbMagazine, el(document, 'li', title));
    main.append(crumbs);
    main.append(el(document, 'hr'));

    // 3. story with sidebar
    main.append(WebImporter.Blocks.createBlock(document, { name: 'Section Metadata', cells: { style: 'aside, aside-inset' } }));
    main.append(el(document, 'h1', article.querySelector('h1').textContent.trim()));
    const byline = article.querySelector('.byline');
    if (byline) main.append(el(document, 'h4', byline.textContent.trim()));
    appendBody(document, main, article);

    const bio = document.querySelector('aside.author-bio');
    if (bio) {
      const photo = el(document, 'img');
      photo.src = bio.querySelector('img').getAttribute('src');
      photo.alt = bio.querySelector('img').getAttribute('alt') || '';
      const name = el(document, 'div');
      name.append(el(document, 'h2', bio.querySelector('h2').textContent.trim()), el(document, 'p', bio.querySelector('p').textContent.trim()));
      const links = el(document, 'div');
      SOCIAL.forEach(([label, href]) => {
        const p = el(document, 'p');
        const a = el(document, 'a', label);
        a.href = href;
        p.append(a);
        links.append(p);
      });
      main.append(WebImporter.Blocks.createBlock(document, { name: 'Columns Author Bio', cells: [[photo, name, links]] }));
    }

    main.append(el(document, 'h5', 'SHARE THIS STORY'));
    const related = el(document, 'ul');
    document.querySelectorAll('nav.related li').forEach((item) => {
      const link = item.querySelector('a');
      const li = el(document, 'li');
      const a = el(document, 'a', link.textContent.trim());
      a.href = link.getAttribute('href');
      li.append(a, el(document, 'br'), document.createTextNode(formatDate(item.querySelector('time')?.getAttribute('datetime'))));
      related.append(li);
    });
    main.append(related);
    main.append(el(document, 'hr'));

    // page metadata, including the card / social image
    const metadata = { Title: title, Description: meta('description') };
    const image = meta('og:image');
    if (image) {
      const img = el(document, 'img');
      img.src = image;
      img.alt = title;
      metadata.Image = img;
    }
    if (meta('publication-date')) metadata['Publication Date'] = meta('publication-date');
    if (meta('author')) metadata.Author = meta('author');
    main.append(WebImporter.Blocks.getMetadataBlock(document, metadata));

    return [{
      element: main,
      path: meta('eds-path') || new URL(params.originalURL).pathname.replace(/\.html$/, ''),
      report: { title, template: 'original-article', blocks: ['columns-author-bio'] },
    }];
  },
};
