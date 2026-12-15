import { el } from '../dom.js';
import { icon } from '../icons.js';
import { loadVersionedJson } from '../versioned-data.js';

const MAX_ITEMS = 30;

export const DROPS_UPDATED_EVENT = 'wf-nexus-drops-updated';
let dropsCache = null;

function normalizeSearch(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/×/g, 'x')
    .replace(/[\s_\-'"]/g, '');
}

function displayName(item, lang) {
  return lang === 'zh' ? (item.zh || item.en) : item.en;
}

function displaySource(source, lang) {
  return lang === 'zh' ? (source.sourceZh || source.source) : source.source;
}

function formatUpdateDate(value, lang) {
  if (lang !== 'zh' || !value) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

function formatChance(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return `${number.toFixed(2)}%`;
}

function rarityClass(value) {
  const rarity = String(value || '').toLowerCase();
  if (rarity.includes('legendary') || rarity.includes('ultra')) return 'legendary';
  if (rarity.includes('rare')) return 'rare';
  if (rarity.includes('uncommon')) return 'uncommon';
  return 'common';
}

async function loadDrops() {
  if (dropsCache) return dropsCache;
  const embedded = globalThis.__WF_NEXUS_EMBEDDED__?.drops;
  if (embedded?.items) {
    dropsCache = embedded;
    return dropsCache;
  }
  dropsCache = await loadVersionedJson({
    cacheKey: 'drops',
    dataPath: './data/drops.json',
    versionsKey: 'drops',
    onUpdate: (next) => {
      dropsCache = next;
      window.dispatchEvent(new CustomEvent(DROPS_UPDATED_EVENT));
    },
  });
  return dropsCache;
}

function trueDropChance(source) {
  const chance = Number(source.chance);
  const sourceChance = Number(source.dropChance);
  if (!Number.isFinite(chance)) return chance;
  if (!Number.isFinite(sourceChance) || sourceChance <= 0) return chance;
  return (chance * sourceChance) / 100;
}

function sourceRow(source, i18n, lang) {
  const chance = formatChance(trueDropChance(source));
  const sourceRate = formatChance(source.dropChance ?? 100);
  const tooltip = [
    `${i18n.t('drops.sourceRate')}：${sourceRate}`,
    `${i18n.t('drops.itemRate')}：${formatChance(source.chance)}`,
  ].join('\n');
  return el('li', { class: 'drops-source' },
    el('div', { class: 'drops-source__copy' },
      el('span', { class: 'drops-source__name', text: displaySource(source, lang) }),
      el('span', { class: 'drops-source__meta' },
        lang === 'zh' ? source.categoryZh : source.category,
      ),
    ),
    el('span', {
      class: `drops-source__chance drops-source__chance--${rarityClass(source.rarity)}`,
      title: tooltip,
      text: chance,
    }),
  );
}

function resultCard(item, i18n, lang) {
  const name = displayName(item, lang);
  const secondary = lang === 'zh' && item.en !== name ? item.en : '';
  return el('article', { class: 'drops-item' },
    el('div', { class: 'drops-item__head' },
      el('div', { class: 'drops-item__identity' },
        el('h2', { class: 'drops-item__name', text: name }),
        secondary ? el('p', { class: 'drops-item__en', text: secondary }) : null,
      ),
      el('span', {
        class: 'drops-item__count',
        text: i18n.t('drops.sources', { count: item.sources.length }),
      }),
    ),
    el('ul', { class: 'drops-sources' },
      item.sources.map((source) => sourceRow(source, i18n, lang)),
    ),
  );
}

function matchItem(item, query) {
  const en = normalizeSearch(item.en);
  const zh = normalizeSearch(item.zh);
  return {
    exact: en === query || zh === query,
    starts: en.startsWith(query) || zh.startsWith(query),
    contains: en.includes(query) || zh.includes(query),
  };
}

export function createDropsPage({ i18n, lang }) {
  let resolveReady;
  const ready = new Promise((resolve) => {
    resolveReady = resolve;
  });
  const input = el('input', {
    id: 'drops-search-input',
    class: 'search-input',
    type: 'search',
    placeholder: i18n.t('drops.searchPlaceholder'),
    autocomplete: 'off',
    spellcheck: 'false',
    attrs: {
      'aria-label': i18n.t('drops.searchLabel'),
      'aria-controls': 'drops-results',
    },
  });
  const clearButton = el('button', {
    class: 'search-clear button button--ghost',
    type: 'button',
    hidden: true,
    attrs: { 'aria-label': i18n.t('drops.clearSearch') },
    onClick: () => {
      input.value = '';
      query = '';
      clearButton.hidden = true;
      input.focus();
      render();
    },
  }, icon('close'));
  const searchForm = el('form', {
    class: 'search-form drops-search',
    attrs: { role: 'search', 'aria-label': i18n.t('drops.searchLabel') },
    onSubmit: (event) => event.preventDefault(),
  },
    el('span', { class: 'search-form__icon' }, icon('search')),
    input,
    clearButton,
  );

  const status = el('p', { class: 'drops-status', attrs: { role: 'status', 'aria-live': 'polite' } });
  const results = el('div', {
    class: 'drops-results',
    id: 'drops-results',
    attrs: { 'aria-busy': 'true' },
  });
  const meta = el('p', { class: 'drops-meta' });
  const empty = el('div', { class: 'drops-empty', hidden: true },
    el('span', { class: 'drops-empty__icon' }, icon('search')),
    el('h2', { text: i18n.t('drops.emptyTitle') }),
    el('p', { text: i18n.t('drops.emptyBody') }),
  );

  const page = el('div', { class: 'drops-page' },
    el('div', { class: 'page-heading drops-heading' },
      el('p', { class: 'eyebrow', text: i18n.t('drops.eyebrow') }),
      el('div', { class: 'page-heading__title' },
        el('h1', { text: i18n.t('drops.title') }),
      ),
    ),
    searchForm,
    meta,
    empty,
    status,
    results,
  );

  let data = null;
  let query = '';
  let renderTimer = 0;
  let loading = true;

  function setStatus(message) {
    status.textContent = message;
  }

  function render() {
    if (!data) return;
    const normalized = normalizeSearch(query);
    clearButton.hidden = !input.value;
    if (!normalized) {
      results.replaceChildren();
      results.setAttribute('aria-busy', 'false');
      empty.hidden = false;
      setStatus('');
      return;
    }
    empty.hidden = true;

    const matches = data.items
      .map((item) => ({ item, match: matchItem(item, normalized) }))
      .filter(({ match }) => match.contains)
      .sort((a, b) => (
        Number(b.match.exact) - Number(a.match.exact)
        || Number(b.match.starts) - Number(a.match.starts)
        || a.item.en.localeCompare(b.item.en, 'en')
      ));

    if (!matches.length) {
      results.replaceChildren();
      results.setAttribute('aria-busy', 'false');
      setStatus(i18n.t('drops.noResults'));
      return;
    }

    // When the query is an exact item name, show that item only instead of
    // flooding the page with every item that merely contains the same text.
    const exactMatches = matches.filter(({ match }) => match.exact);
    const candidates = exactMatches.length ? exactMatches : matches;
    const visible = candidates.slice(0, MAX_ITEMS);
    results.replaceChildren(...visible.map(({ item }) => resultCard(item, i18n, lang)));
    results.setAttribute('aria-busy', 'false');
    setStatus(candidates.length > MAX_ITEMS
      ? i18n.t('drops.tooMany', { count: MAX_ITEMS })
      : i18n.t('drops.resultCount', { count: candidates.length }));
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = window.setTimeout(render, 80);
  }

  input.addEventListener('input', () => {
    query = input.value;
    clearButton.hidden = !input.value;
    scheduleRender();
  });

  async function init() {
    try {
      data = await loadDrops();
      loading = false;
      results.setAttribute('aria-busy', 'false');
      const lastUpdate = data.meta?.lastUpdate
        ? ` ${formatUpdateDate(data.meta.lastUpdate, lang)}`
        : '';
      meta.replaceChildren(
        el('span', { text: `${i18n.t('drops.updated')}${lastUpdate}` }),
        el('span', { text: ' · ' }),
        el('a', {
          href: data.meta?.source || 'https://www.warframe.com/droptables',
          target: '_blank',
          rel: 'noreferrer noopener',
          text: i18n.t('drops.officialSource'),
        }),
      );
      render();
    } catch {
      loading = false;
      results.replaceChildren();
      results.setAttribute('aria-busy', 'false');
      setStatus(i18n.t('drops.error'));
      const retry = el('button', {
        class: 'button button--ghost drops-retry',
        type: 'button',
        text: i18n.t('drops.retry'),
        onClick: () => {
          retry.remove();
          setStatus(i18n.t('drops.loading'));
          init();
        },
      });
      results.append(retry);
    } finally {
      resolveReady();
    }
  }

  if (loading) setStatus(i18n.t('drops.loading'));
  // Let the heading, search field and metadata paint before fetching and
  // parsing the large drop index, keeping the initial route responsive.
  requestAnimationFrame(init);

  return { node: page, ready };
}
