/* eslint-disable */
/* global WebImporter */

import carouselGalleryParser from './parsers/carousel-gallery.js';
import heroTeaserParser from './parsers/hero-teaser.js';
import cardsArticleParser from './parsers/cards-article.js';
import wkndCleanupTransformer from './transformers/wknd-cleanup.js';
import wkndSectionsTransformer from './transformers/wknd-sections.js';
import wkndPageCorrectionsTransformer from './transformers/wknd-page-corrections.js';

const PAGE_TEMPLATE = {
  "name": "homepage",
  "urls": [
    "https://wknd.site/us/en.html"
  ],
  "description": "Homepage with hero carousel, featured teasers, recent article card grid and destination callouts",
  "blocks": [
    {
      "name": "carousel-gallery",
      "instances": [
        "div.carousel.cmp-carousel--hero"
      ],
      "pageInstances": {
        "https://wknd.site/us/en.html": [
          "#container-0e03d6e9bb > div > div.carousel.panelcontainer.cmp-carousel--hero.aem-GridColumn.aem-GridColumn--default--12"
        ]
      }
    },
    {
      "name": "hero-teaser",
      "instances": [
        "div.teaser.cmp-teaser--featured",
        "div.teaser.cmp-teaser--hero.cmp-teaser--imagebottom"
      ],
      "pageInstances": {
        "https://wknd.site/us/en.html": [
          "#container-9c4899b718 > div > div.teaser.cmp-teaser--featured.aem-GridColumn.aem-GridColumn--default--12",
          "#container-0e03d6e9bb > div > div.teaser.cmp-teaser--hero.cmp-teaser--imagebottom.aem-GridColumn.aem-GridColumn--default--12"
        ]
      }
    },
    {
      "name": "cards-article",
      "instances": [
        "div.image-list.list"
      ],
      "pageInstances": {
        "https://wknd.site/us/en.html": [
          "#container-9c4899b718 > div > div.image-list.list.aem-GridColumn.aem-GridColumn--default--12",
          "#container-4d3fed64ff > div > div.image-list.list.aem-GridColumn.aem-GridColumn--default--12"
        ]
      }
    }
  ],
  "sections": [
    {
      "id": "hero-carousel",
      "name": "Hero carousel",
      "selector": [
        "div.carousel.cmp-carousel--hero"
      ],
      "style": null,
      "blocks": [
        "carousel-gallery"
      ],
      "defaultContent": []
    },
    {
      "id": "featured-and-recent",
      "name": "Featured article and recent articles",
      "selector": [
        ".cmp-layout-container--fixed:has(.cmp-teaser--featured)"
      ],
      "style": null,
      "blocks": [
        "hero-teaser",
        "cards-article"
      ],
      "defaultContent": [
        "div.title",
        "div.button"
      ]
    },
    {
      "id": "separator-next-adventures",
      "name": "Separator and Next Adventures title",
      "selector": [
        ".cmp-layout-container--fixed:has(.cmp-teaser--featured) div.separator"
      ],
      "style": "separator",
      "nested": true,
      "blocks": [],
      "defaultContent": [
        "div.title"
      ]
    },
    {
      "id": "next-adventure",
      "name": "Next adventure teaser",
      "selector": [
        "div.teaser.cmp-teaser--hero.cmp-teaser--imagebottom"
      ],
      "style": null,
      "blocks": [
        "hero-teaser"
      ],
      "defaultContent": []
    },
    {
      "id": "destinations",
      "name": "Where do you want to go",
      "selector": [
        ".cmp-layout-container--fixed:has(.image-list):not(:has(.cmp-teaser--featured))"
      ],
      "style": null,
      "blocks": [
        "cards-article"
      ],
      "defaultContent": [
        "div.title",
        "div.button"
      ]
    },
    {
      "id": "separator-end",
      "name": "Closing separator",
      "selector": [
        ".cmp-layout-container--fixed:has(.image-list):not(:has(.cmp-teaser--featured)) div.separator"
      ],
      "style": "separator",
      "nested": true,
      "blocks": [],
      "defaultContent": []
    }
  ]
};

const parsers = {
  'carousel-gallery': carouselGalleryParser,
  'hero-teaser': heroTeaserParser,
  'cards-article': cardsArticleParser,
};
// Late transformers change the DOM (section <hr> markers, shared fragments), so their beforeTransform
// runs after block discovery.
const sectionTransformers = [wkndSectionsTransformer];
const fragmentTransformers = [];
const lateTransformers = [...sectionTransformers, ...fragmentTransformers];
const correctionTransformers = [wkndPageCorrectionsTransformer];
const transformers = [wkndCleanupTransformer, ...lateTransformers, ...correctionTransformers];
const earlyTransformers = transformers.filter((fn) => !lateTransformers.includes(fn));
// Catalog selectors (pageInstances, pageCleanup) count the <script> and <hr> elements the importer
// removes before transform, so a catalog template finds its targets in preprocess.
const CATALOG = Boolean(PAGE_TEMPLATE.pageCleanup || PAGE_TEMPLATE.blocks.some((b) => b.pageInstances));

function executeTransformers(hookName, element, payload, list = transformers) {
  const enhancedPayload = { ...payload, template: payload.params?.targets?.template || PAGE_TEMPLATE };
  list.forEach((fn) => {
    try { fn(hookName, element, enhancedPayload); }
    catch (e) { console.error(`Transformer failed at ${hookName}:`, e); }
  });
}

function findBlocksOnPage(document, template, url) {
  const pageBlocks = [];
  const pageKey = (u) => {
    try { const { origin, pathname } = new URL(u); return `${origin}${pathname.replace(/\/$/, '')}`; }
    catch { return u; }
  };
  const key = pageKey(url);
  const claim = (blockDef, selector) => {
    let matches = [];
    try { matches = document.querySelectorAll(selector); } catch { return; }
    matches.forEach((element) => {
      if (pageBlocks.some((b) => b.element === element || b.element.contains(element) || element.contains(b.element))) return;
      pageBlocks.push({ name: blockDef.name, selector, element });
    });
  };
  template.blocks.forEach((blockDef) => {
    const entry = Object.entries(blockDef.pageInstances || {}).find(([u]) => pageKey(u) === key);
    (entry ? entry[1] : []).forEach((selector) => claim(blockDef, selector));
  });
  template.blocks.forEach((blockDef) => (blockDef.instances || []).forEach((selector) => claim(blockDef, selector)));
  return pageBlocks;
}

// Runs the early transformers, then marks each block and section target with an attribute: the
// importer re-creates the body before transform, so only attributes survive, not element references.
function markPageTargets(payload) {
  const { document, params } = payload;
  executeTransformers('beforeTransform', document.body, payload, earlyTransformers);
  const blocks = findBlocksOnPage(document, PAGE_TEMPLATE, params.originalURL).map(({ name, selector, element }, i) => {
    element.setAttribute('data-excat-block', String(i));
    return { name, selector };
  });
  const sections = (PAGE_TEMPLATE.sections || []).map((section, i) => {
    const target = (section.selector || []).map((s) => { try { return document.querySelector(s); } catch { return null; } }).find(Boolean);
    if (!target) return section;
    target.setAttribute('data-excat-section', String(i));
    return { ...section, selector: [`[data-excat-section="${i}"]`] };
  });
  params.targets = { blocks, template: { ...PAGE_TEMPLATE, sections } };
}

export default {
  preprocess: (payload) => {
    if (CATALOG) markPageTargets(payload);
  },
  transform: (payload) => {
    const { document, url, params } = payload;
    const main = document.body;
    params.fragments = [];

    if (!params.targets) markPageTargets(payload);
    const pageBlocks = params.targets.blocks
      .map((block, i) => ({ ...block, element: document.querySelector(`[data-excat-block="${i}"]`) }))
      .filter((block) => block.element);
    executeTransformers('beforeTransform', main, { ...payload, pageBlocks }, lateTransformers);

    pageBlocks.forEach((block) => {
      if (!main.contains(block.element)) return;
      const parser = parsers[block.name];
      if (!parser) return;
      try { parser(block.element, { document, url, params }); }
      catch (e) { console.error(`Failed to parse ${block.name} (${block.selector}):`, e); }
    });

    executeTransformers('afterTransform', main, payload);

    main.appendChild(document.createElement('hr'));
    WebImporter.rules.createMetadata(main, document);
    WebImporter.rules.transformBackgroundImages(main, document);
    WebImporter.rules.adjustImageUrls(main, url, params.originalURL);

    // A fragment's nodes left `main` before afterTransform: finalize it the same way, without the
    // page-only section breaks and metadata.
    params.fragments.forEach(({ element }) => {
      executeTransformers('afterTransform', element, payload, earlyTransformers);
      WebImporter.rules.transformBackgroundImages(element, document);
      WebImporter.rules.adjustImageUrls(element, url, params.originalURL);
    });

    const rawPath = new URL(params.originalURL).pathname
      .replace(/\/$/, '')
      .replace(/\.html?$/, '');
    const path = WebImporter.FileUtils.sanitizePath(rawPath === '' ? '/index' : rawPath);

    return [{
      element: main,
      path,
      report: { title: document.title, template: PAGE_TEMPLATE.name, blocks: pageBlocks.map((b) => b.name) },
    }, ...params.fragments];
  },
};
