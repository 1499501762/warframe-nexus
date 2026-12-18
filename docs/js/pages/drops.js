import { el } from '../dom.js';
import { icon } from '../icons.js';
import { loadVersionedJson } from '../versioned-data.js';
import { chooseDropResultMode, searchDrops } from '../drops-search.js';

const MAX_ITEMS = 30;

export const DROPS_UPDATED_EVENT = 'wf-nexus-drops-updated';
let dropsCache = null;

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

const RARITY_LABEL_KEYS = {
  common: 'drops.rarity.common',
  'very common': 'drops.rarity.veryCommon',
  uncommon: 'drops.rarity.uncommon',
  rare: 'drops.rarity.rare',
  legendary: 'drops.rarity.legendary',
  'ultra rare': 'drops.rarity.ultraRare',
};

function rarityLabel(i18n, rarity) {
  const key = RARITY_LABEL_KEYS[String(rarity || '').toLowerCase()];
  return key ? i18n.t(key) : (rarity || '—');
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

function resultCard(item, i18n, lang, sources = item.sources) {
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
        text: i18n.t('drops.sources', { count: sources.length }),
      }),
    ),
    el('ul', { class: 'drops-sources' },
      sources.map((source) => sourceRow(source, i18n, lang)),
    ),
  );
}

function locationView(title, entries, i18n, lang) {
  const rows = entries.flatMap(({ item, sources }) => sources.map((source) => ({ item, source })));
  const table = el('table', { class: 'drops-table' },
    el('caption', {
      class: 'visually-hidden',
      text: i18n.t('drops.locationCaption', { location: title }),
    }),
    el('thead', {},
      el('tr', {},
        el('th', { attrs: { scope: 'col' }, text: i18n.t('drops.columnItem') }),
        el('th', { attrs: { scope: 'col' }, text: i18n.t('drops.columnSource') }),
        el('th', { attrs: { scope: 'col' }, text: i18n.t('drops.columnChance') }),
        el('th', { attrs: { scope: 'col' }, text: i18n.t('drops.columnRarity') }),
      ),
    ),
    el('tbody', {},
      rows.map(({ item, source }) => {
        const name = displayName(item, lang);
        const secondary = lang === 'zh' && item.en !== name ? item.en : '';
        const sourceRate = formatChance(source.dropChance ?? 100);
        const tooltip = [
          `${i18n.t('drops.sourceRate')}：${sourceRate}`,
          `${i18n.t('drops.itemRate')}：${formatChance(source.chance)}`,
        ].join('\n');
        return el('tr', {},
          el('th', { class: 'drops-table__item', attrs: { scope: 'row' } },
            el('span', { class: 'drops-table__item-name', text: name }),
            secondary ? el('span', { class: 'drops-table__item-en', text: secondary }) : null,
          ),
          el('td', { class: 'drops-table__source' },
            el('span', { class: 'drops-table__source-name', text: displaySource(source, lang) }),
            el('span', {
              class: 'drops-table__category',
              text: lang === 'zh' ? source.categoryZh : source.category,
            }),
          ),
          el('td', { class: 'drops-table__chance-cell' },
            el('span', {
              class: `drops-table__chance drops-table__chance--${rarityClass(source.rarity)}`,
              title: tooltip,
              text: formatChance(trueDropChance(source)),
            }),
          ),
          el('td', {
            class: `drops-table__rarity drops-table__rarity--${rarityClass(source.rarity)}`,
            text: rarityLabel(i18n, source.rarity),
          }),
        );
      }),
    ),
  );
  return el('section', {
    class: 'drops-location',
    attrs: { 'aria-labelledby': 'drops-location-title' },
  },
    el('header', { class: 'drops-location__head' },
      el('p', { class: 'eyebrow', text: i18n.t('drops.locationEyebrow') }),
      el('h2', { class: 'drops-location__title', id: 'drops-location-title', text: title }),
      el('p', {
        class: 'drops-location__summary',
        text: i18n.t('drops.locationSummary', { items: entries.length, records: rows.length }),
      }),
    ),
    el('div', {
      class: 'drops-table-scroll',
      attrs: {
        role: 'region',
        tabindex: '0',
        'aria-label': i18n.t('drops.locationRegion', { location: title }),
      },
    }, table),
  );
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
      forcedMode = null;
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
  const modeItemsButton = el('button', {
    class: 'drops-mode-button',
    type: 'button',
    attrs: { 'aria-pressed': 'false' },
  });
  const modeLocationsButton = el('button', {
    class: 'drops-mode-button',
    type: 'button',
    attrs: { 'aria-pressed': 'false' },
  });
  const modeBar = el('div', {
    class: 'drops-result-modes',
    hidden: true,
    attrs: { role: 'group', 'aria-label': i18n.t('drops.resultModes') },
  }, modeItemsButton, modeLocationsButton);
  modeItemsButton.addEventListener('click', () => {
    forcedMode = 'items';
    render();
  });
  modeLocationsButton.addEventListener('click', () => {
    forcedMode = 'location';
    render();
  });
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
    modeBar,
    results,
  );

  let data = null;
  let query = '';
  let forcedMode = null;
  let renderTimer = 0;
  let loading = true;

  function setStatus(message) {
    status.textContent = message;
  }

  function render() {
    if (!data) return;
    const result = searchDrops(data, query, MAX_ITEMS);
    clearButton.hidden = !input.value;
    if (!result.query) {
      results.replaceChildren();
      results.setAttribute('aria-busy', 'false');
      empty.hidden = false;
      modeBar.hidden = true;
      setStatus('');
      return;
    }
    empty.hidden = true;

    if (!result.itemResults.length && !result.locationMatches) {
      results.replaceChildren();
      results.setAttribute('aria-busy', 'false');
      modeBar.hidden = true;
      setStatus(i18n.t('drops.noResults'));
      return;
    }

    const hasItems = result.itemResults.length > 0;
    const hasLocations = result.locationMatches > 0;
    modeBar.hidden = !(hasItems && hasLocations);
    if (!modeBar.hidden) {
      modeItemsButton.textContent = i18n.t('drops.modeItems', { count: result.itemResults.length });
      modeLocationsButton.textContent = i18n.t('drops.modeLocations', { count: result.locationItems.length });
    }
    let mode = forcedMode;
    if (mode === 'items' && !hasItems) mode = null;
    if (mode === 'location' && !hasLocations) mode = null;
    if (!mode) mode = chooseDropResultMode(result);
    modeItemsButton.classList.toggle('is-active', mode === 'items');
    modeLocationsButton.classList.toggle('is-active', mode === 'location');
    modeItemsButton.setAttribute('aria-pressed', String(mode === 'items'));
    modeLocationsButton.setAttribute('aria-pressed', String(mode === 'location'));

    if (mode === 'location') {
      results.replaceChildren(locationView(query.trim(), result.locationItems, i18n, lang));
      results.setAttribute('aria-busy', 'false');
      setStatus(i18n.t('drops.resultCount', { count: result.locationItems.length }));
      return;
    }

    results.replaceChildren(...result.itemResults.map(({ item, sources }) => resultCard(item, i18n, lang, sources)));
    results.setAttribute('aria-busy', 'false');
    setStatus(result.itemTruncated
      ? i18n.t('drops.tooMany', { count: MAX_ITEMS })
      : i18n.t('drops.resultCount', { count: result.itemResults.length }));
  }

  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = window.setTimeout(render, 80);
  }

  input.addEventListener('input', () => {
    query = input.value;
    forcedMode = null;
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
