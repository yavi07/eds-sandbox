import { toClassName } from '../../scripts/aem.js';

/**
 * search-ai: AI-powered search UI. Results come from the site's query index (every published
 * page except /nav, /footer and noindex pages), matched client-side against the query; the
 * authored Result rows are the fallback when the index can't be loaded. The AI summary stays
 * look-only: no AI service is called.
 *
 * Rows are identified by the first cell (case-insensitive key), value in cell 2:
 *   Placeholder      | input placeholder text
 *   Toggle           | label of the AI summary switch
 *   Summary          | AI-generated summary content (rich text)
 *   Disclaimer       | disclaimer shown under the summary
 *   Result           | one result item (title link + description); repeat per item
 *   Try Again        | label of the "Try again" button
 *   Load More        | label of the "Load more results" button
 *   Page Size        | number of results shown before "Load more" (default 5)
 *   Index            | query index to search (default /query-index.json)
 * Rows with an unknown key (or a single cell) are treated as result items.
 */

const KEYS = {
  placeholder: 'placeholder',
  toggle: 'toggle',
  'toggle-label': 'toggle',
  'summary-toggle': 'toggle',
  summary: 'summary',
  'ai-summary': 'summary',
  disclaimer: 'disclaimer',
  result: 'result',
  results: 'result',
  'try-again': 'tryAgain',
  'load-more': 'loadMore',
  'load-more-results': 'loadMore',
  'page-size': 'pageSize',
  'results-per-page': 'pageSize',
  index: 'index',
  'query-index': 'index',
  source: 'index',
};

const DEFAULTS = {
  placeholder: 'Search',
  toggle: 'Show AI-generated summary',
  tryAgain: 'Try again',
  loadMore: 'Load more results',
  pageSize: 5,
  index: '/query-index.json',
};

function readConfig(block) {
  const config = { results: [] };
  [...block.children].forEach((row) => {
    const cells = [...row.children];
    if (!row.textContent.trim() && !row.querySelector('picture, img')) return;
    const key = cells.length > 1 ? KEYS[toClassName(cells[0].textContent)] : undefined;
    if (!key || key === 'result') {
      const source = key === 'result' ? cells.slice(1) : cells;
      const item = document.createElement('div');
      source.forEach((cell) => item.append(...cell.childNodes));
      if (item.textContent.trim() || item.querySelector('picture, img')) config.results.push(item);
      return;
    }
    const value = cells.slice(1);
    if (key === 'summary' || key === 'disclaimer') {
      const holder = document.createElement('div');
      value.forEach((cell) => holder.append(...cell.childNodes));
      config[key] = holder;
    } else {
      config[key] = value.map((c) => c.textContent.trim()).join(' ').trim();
    }
  });
  const size = parseInt(config.pageSize, 10);
  config.pageSize = Number.isFinite(size) && size > 0 ? size : DEFAULTS.pageSize;
  ['placeholder', 'toggle', 'tryAgain', 'loadMore', 'index'].forEach((k) => {
    if (!config[k]) config[k] = DEFAULTS[k];
  });
  return config;
}

function button(className, label) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `button ${className}`;
  btn.textContent = label;
  return btn;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/**
 * Splits authored summary content into the source's card parts: a title paragraph
 * (only bold text, e.g. "Generative answer"), an attribution paragraph ("Powered by ...")
 * and the answer text (everything else).
 */
function buildSummaryCard(content) {
  const header = el('div', 'search-ai-summary-header');
  const heading = el('div', 'search-ai-summary-heading');
  header.append(el('span', 'search-ai-summary-icon'), heading);
  header.firstChild.setAttribute('aria-hidden', 'true');
  const text = el('div', 'search-ai-summary-text');
  let title;
  let attribution;
  [...content.children].forEach((child) => {
    const value = child.textContent.trim();
    const strong = child.querySelector(':scope > strong, :scope > b');
    if (!title && child.tagName === 'P' && strong && strong.textContent.trim() === value) {
      title = el('p', 'search-ai-summary-title', value);
    } else if (!attribution && child.tagName === 'P' && /^powered by\b/i.test(value)) {
      attribution = el('p', 'search-ai-summary-attribution', value);
    } else {
      text.append(child);
    }
  });
  if (!text.children.length && content.textContent.trim()) text.append(...content.childNodes);
  if (title) heading.append(title);
  if (attribution) heading.append(attribution);
  const parts = [];
  if (title || attribution) parts.push(header);
  if (text.childNodes.length) parts.push(text);
  return parts;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Loads the query index once per URL: published pages with a title, minus noindex pages and the
 * search page itself. Resolves to null when the index can't be loaded.
 */
const indexCache = {};
function loadIndex(url) {
  if (!indexCache[url]) {
    indexCache[url] = fetch(url)
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((json) => (json && Array.isArray(json.data) ? json.data : null))
      .then((rows) => rows && rows
        .filter((row) => row.path && row.title && !/noindex/i.test(row.robots || ''))
        .filter((row) => row.path !== window.location.pathname
          .replace(/^\/content(?=\/)/, '') // local workspace preview
          .replace(/\.html$/, '')))
      .catch(() => null);
  }
  return indexCache[url];
}

/** One result, in the same markup as an authored result: an H2 title link and a description. */
function indexResult(row) {
  const item = el('li', 'search-ai-result');
  const title = el('h2');
  const link = el('a', '', row.title);
  link.href = row.path;
  title.append(link);
  item.append(title);
  const date = row.date && new Date(row.date);
  if (date && !Number.isNaN(date.getTime())) {
    // source date style: "Thursday, 9 Jul 2020" (fixed month names: some locales write "Sept")
    const weekday = date.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long' });
    const label = `${weekday}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
    const time = el('time', '', label);
    time.dateTime = date.toISOString().slice(0, 10);
    const line = el('p', 'search-ai-result-date');
    line.append(time);
    item.append(line);
  }
  if (row.description) item.append(el('p', '', row.description));
  // match on the path too (e.g. "adventures", "magazine"), ranked below title matches
  item.dataset.search = `${row.title} ${row.description || ''} ${row.author || ''} ${row.path.replace(/[/-]/g, ' ')}`.toLowerCase();
  item.dataset.title = row.title.toLowerCase();
  return item;
}

let searchId = 0;

export default function decorate(block) {
  searchId += 1;
  const id = `search-ai-${searchId}`;
  const config = readConfig(block);

  // search form
  const form = el('form', 'search-ai-form');
  form.setAttribute('role', 'search');
  const field = el('div', 'search-ai-field');
  const label = el('label', 'search-ai-label', 'Search');
  label.htmlFor = `${id}-input`;
  const icon = el('span', 'search-ai-icon');
  icon.setAttribute('aria-hidden', 'true');
  const input = el('input', 'search-ai-input');
  input.type = 'search';
  input.id = `${id}-input`;
  input.name = 'q';
  input.placeholder = config.placeholder;
  input.autocomplete = 'off';
  const clear = el('button', 'search-ai-clear');
  clear.type = 'button';
  clear.setAttribute('aria-label', 'Clear');
  clear.hidden = true;
  clear.append(el('span', 'search-ai-clear-icon'));
  clear.firstChild.setAttribute('aria-hidden', 'true');
  field.append(label, icon, input, clear);

  // AI summary switch
  const toggle = el('label', 'search-ai-toggle');
  const toggleInput = el('input', 'search-ai-toggle-input');
  toggleInput.type = 'checkbox';
  toggleInput.setAttribute('role', 'switch');
  toggleInput.checked = true;
  toggleInput.setAttribute('aria-controls', `${id}-summary`);
  toggle.append(toggleInput, el('span', 'search-ai-toggle-label', config.toggle));
  form.append(field, toggle);

  // summary panel: card with header, answer, sources, disclaimer
  const summary = el('section', 'search-ai-summary');
  summary.id = `${id}-summary`;
  const card = el('div', 'search-ai-summary-card');
  if (config.summary) card.append(...buildSummaryCard(config.summary));
  const sources = el('div', 'search-ai-sources-section');
  const sourcesList = el('ul', 'search-ai-sources');
  sources.append(el('p', 'search-ai-sources-label', 'Sources'), sourcesList);
  card.append(sources);
  if (config.disclaimer) {
    config.disclaimer.className = 'search-ai-disclaimer';
    card.append(config.disclaimer);
  }
  const tryAgain = button('search-ai-try-again', config.tryAgain);
  card.append(tryAgain);
  summary.append(card);

  // results toolbar (list / cards layout)
  const toolbar = el('div', 'search-ai-results-toolbar');
  const layoutToggle = el('div', 'search-ai-layout-toggle');
  layoutToggle.setAttribute('role', 'group');
  layoutToggle.setAttribute('aria-label', 'Results layout');
  const layouts = ['card', 'list'].map((layout) => {
    const btn = el('button', 'search-ai-layout-btn', layout === 'card' ? 'Cards' : 'List');
    btn.type = 'button';
    btn.dataset.layout = layout;
    btn.setAttribute('aria-pressed', layout === 'list');
    return btn;
  });
  layoutToggle.append(...layouts);
  toolbar.append(layoutToggle);
  block.classList.add('search-ai-list');
  layoutToggle.addEventListener('click', (e) => {
    const btn = e.target.closest('.search-ai-layout-btn');
    if (!btn) return;
    layouts.forEach((b) => b.setAttribute('aria-pressed', b === btn));
    block.classList.toggle('search-ai-list', btn.dataset.layout === 'list');
    block.classList.toggle('search-ai-card', btn.dataset.layout === 'card');
  });

  // results
  const list = el('ul', 'search-ai-results');
  list.setAttribute('aria-label', 'Search results');
  config.results.forEach((item) => {
    const li = el('li', 'search-ai-result');
    li.append(...item.childNodes);
    // result titles sit directly under the page H1: make them H2 (styles are level-agnostic)
    li.querySelectorAll('h3, h4, h5, h6').forEach((heading) => {
      const h2 = el('h2');
      [...heading.attributes].forEach(({ name, value }) => h2.setAttribute(name, value));
      h2.append(...heading.childNodes);
      heading.replaceWith(h2);
    });
    li.querySelectorAll('a.button').forEach((a) => a.classList.remove('button', 'primary', 'secondary'));
    li.querySelectorAll('.button-container, .button-wrapper').forEach((p) => p.classList.remove('button-container', 'button-wrapper'));
    list.append(li);
  });
  const empty = el('p', 'search-ai-empty', 'No results match your search.');
  empty.hidden = true;
  const loadMore = button('search-ai-load-more', config.loadMore);

  // one polite status region, present (and empty) from page load so screen readers
  // pick it up, announces what each search, "load more" or "try again" did
  const status = el('p', 'search-ai-status visually-hidden');
  status.setAttribute('role', 'status');
  let statusTimer;
  const announce = (message) => {
    status.textContent = '';
    clearTimeout(statusTimer);
    // set after a tick so a repeated message is announced again
    statusTimer = setTimeout(() => { status.textContent = message; }, 100);
  };
  const resultsMessage = (shown, total) => {
    if (!total) return empty.textContent;
    const count = `${total} ${total === 1 ? 'result' : 'results'}`;
    return shown < total ? `${count}, showing ${shown}.` : `${count}.`;
  };

  let visible = config.pageSize;
  let matchCount = 0;
  const render = () => {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const score = (li) => terms.filter((t) => (li.dataset.title || '').includes(t)).length;
    const matches = [...list.children].filter((li) => {
      const text = li.dataset.search || li.textContent.toLowerCase();
      return terms.every((t) => text.includes(t));
    }).sort((a, b) => score(b) - score(a));
    // keep the list in ranked order so "load more" continues the ranking
    list.append(...matches, ...[...list.children].filter((li) => !matches.includes(li)));
    matchCount = matches.length;
    [...list.children].forEach((li) => { li.hidden = true; });
    matches.slice(0, visible).forEach((li) => { li.hidden = false; });
    empty.hidden = matches.length > 0 || !list.children.length;
    loadMore.hidden = matches.length <= visible;
    // sources: titles of the top matches, as chips
    sourcesList.replaceChildren(...matches.slice(0, 6).map((li) => {
      const titleLink = li.querySelector('h1 a, h2 a, h3 a, h4 a, h5 a, h6 a, a');
      const chip = el(titleLink ? 'a' : 'span', 'search-ai-source-chip');
      chip.textContent = (titleLink || li.firstElementChild || li).textContent.trim();
      if (titleLink) chip.href = titleLink.href;
      const chipItem = el('li');
      chipItem.append(chip);
      return chipItem;
    }));
    sources.hidden = !sourcesList.children.length;
  };

  // as on the source, the summary and results only appear once a search has been made
  const results = el('div', 'search-ai-body');
  results.hidden = true;
  // index results replace the authored ones the first time they're needed (prefetched on focus)
  let indexReady;
  const useIndex = () => {
    if (!indexReady) {
      indexReady = loadIndex(config.index).then((rows) => {
        if (rows && rows.length) list.replaceChildren(...rows.map(indexResult));
      });
    }
    return indexReady;
  };
  input.addEventListener('focus', useIndex, { once: true });

  const search = async () => {
    if (input.value.trim()) {
      results.setAttribute('aria-busy', 'true');
      await useIndex();
      results.removeAttribute('aria-busy');
    }
    visible = config.pageSize;
    results.hidden = !input.value.trim();
    render();
    if (results.hidden) announce('');
    else announce(resultsMessage(Math.min(visible, matchCount), matchCount));
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    search();
  });
  input.addEventListener('search', search);
  input.addEventListener('input', () => {
    clear.hidden = !input.value;
  });
  clear.addEventListener('click', () => {
    input.value = '';
    clear.hidden = true;
    search();
    input.focus();
  });
  loadMore.addEventListener('click', () => {
    const firstNew = [...list.children].filter((li) => !li.hidden).length;
    visible += config.pageSize;
    render();
    announce(resultsMessage(Math.min(visible, matchCount), matchCount));
    // keep keyboard users in place: move focus to the first newly shown result
    const next = [...list.children].filter((li) => !li.hidden)[firstNew];
    const target = next?.querySelector('a[href]');
    if (target) target.focus();
    else if (loadMore.hidden) input.focus();
  });
  toggleInput.addEventListener('change', () => {
    summary.hidden = !toggleInput.checked;
  });
  tryAgain.addEventListener('click', () => {
    // client-side only: replay a short "regenerating" state
    summary.setAttribute('aria-busy', 'true');
    announce('Regenerating summary.');
    setTimeout(() => {
      summary.removeAttribute('aria-busy');
      announce('Summary updated.');
    }, 600);
  });

  const resultsSection = el('div', 'search-ai-results-section');
  resultsSection.append(toolbar, list, empty, loadMore);
  const hasSummary = config.summary || config.disclaimer;
  if (hasSummary) results.append(summary);
  results.append(resultsSection);

  block.replaceChildren(form, status, results);
  if (!hasSummary) toggle.hidden = true;
  render();

  // a query in the URL (?q=, e.g. from the 404 page's search box) runs right away
  const query = new URLSearchParams(window.location.search).get('q');
  if (query && query.trim()) {
    input.value = query.trim();
    clear.hidden = false;
    search();
  }
}
