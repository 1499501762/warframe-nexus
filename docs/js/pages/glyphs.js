import { el } from '../dom.js';
import { icon } from '../icons.js';

const PAGE_SIZE = 96;
const TIERS = ['all', 'free', 'resource', 'platinum', 'paid', 'unknown'];
const CHANNELS = [
  'code', 'market', 'vendor', 'voidTrader', 'nightwave', 'activity',
  'mission', 'starter', 'creator', 'prime', 'bundle', 'exclusive', 'other',
];
let glyphCache = null;

function normalizeSearch(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

function prepareGlyphs(payload, imageBase) {
  const glyphs = (payload.glyphs || []).map((glyph) => {
    const ways = (glyph.ways || []).map((way) => ({ ...way }));
    const search = normalizeSearch([
      glyph.name,
      glyph.en,
      glyph.uniqueName,
      ...ways.flatMap((way) => [
        way.channel, way.tier, way.code,
      ]),
    ].filter(Boolean).join(' '));
    return { ...glyph, ways, search };
  });
  return {
    glyphs,
    updated: payload.updated || '',
    total: glyphs.length,
    imageBase,
  };
}

async function loadGlyphs() {
  if (glyphCache) return glyphCache;
  const embedded = globalThis.__WF_NEXUS_EMBEDDED__;
  if (embedded?.glyphs?.glyphs) {
    glyphCache = prepareGlyphs(embedded.glyphs, embedded.glyphBase || './public/assets/glyphs/');
    return glyphCache;
  }
  const response = await fetch(new URL('data/glyphs.json', document.baseURI), { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Glyph data request failed: ${response.status}`);
  const payload = await response.json();
  glyphCache = prepareGlyphs(payload, new URL('assets/glyphs/', document.baseURI).href);
  return glyphCache;
}

function tierLabel(i18n, key) {
  return i18n.t(`glyphs.tier.${key}`);
}

function channelLabel(i18n, key) {
  return i18n.t(`glyphs.channel.${key}`);
}

function displayName(glyph, lang) {
  return lang === 'en' ? glyph.en : glyph.name;
}

function promoUrl(code, lang) {
  const locale = lang === 'en' ? 'en' : 'zh-hans';
  return `https://www.warframe.com/${locale}/promocode?code=${encodeURIComponent(code)}`;
}

function issueUrl(glyph, lang) {
  const title = lang === 'en'
    ? `[Glyph data] ${glyph.en}`
    : `[浮印反馈] ${glyph.name}`;
  const body = lang === 'en'
    ? `Glyph: ${glyph.en}\nChinese name: ${glyph.name}\nuniqueName: ${glyph.uniqueName}\n\nDescribe the incorrect acquisition data:\n`
    : `浮印：${glyph.name}\nEnglish name: ${glyph.en}\nuniqueName: ${glyph.uniqueName}\n\n请描述错误的获取方式：\n`;
  return `https://github.com/zjm960929/warframe-nexus/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

function missingGlyphIssueUrl(lang) {
  const title = lang === 'en' ? '[Glyph data] Missing glyph' : '[浮印反馈] 未收录浮印';
  const body = lang === 'en'
    ? 'Please add the following glyph:\n\nGlyph name:\nEnglish name:\nSource:\nScreenshot or reference:\n'
    : '请补充以下浮印：\n\n浮印名称：\nEnglish name：\n获取渠道：\n截图或参考链接：\n';
  return `https://github.com/zjm960929/warframe-nexus/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

function imageNode(glyph, base, eager = false, alt = '') {
  const image = el('img', {
    src: `${base}${glyph.id}.webp`,
    width: 256,
    height: 256,
    alt,
    loading: eager ? 'eager' : 'lazy',
    decoding: 'async',
  });
  image.addEventListener('error', () => {
    image.hidden = true;
    image.parentElement?.classList.add('is-missing');
  });
  return image;
}

function createWay(i18n, way, lang, index, total) {
  const copy = way.code ? el('button', {
    class: 'glyph-copy',
    type: 'button',
    text: i18n.t('glyphs.copy'),
    attrs: { 'aria-label': `${i18n.t('glyphs.copy')} ${way.code}` },
  }) : null;
  if (copy) {
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(way.code);
        copy.textContent = i18n.t('glyphs.copied');
        window.setTimeout(() => { copy.textContent = i18n.t('glyphs.copy'); }, 1800);
      } catch {
        copy.textContent = way.code;
      }
    });
  }

  return el('article', { class: 'glyph-way' },
    total > 1
      ? el('div', { class: 'glyph-way__head' },
        el('span', { class: 'glyph-way__index', text: String(index + 1).padStart(2, '0') }),
      )
      : null,
    el('dl', { class: 'glyph-way__meta' },
      el('div', { class: 'glyph-way__field' },
        el('dt', { text: i18n.t('glyphs.filterChannel') }),
        el('dd', { text: channelLabel(i18n, way.channel) }),
      ),
      el('div', { class: 'glyph-way__field' },
        el('dt', { text: i18n.t('glyphs.priceType') }),
        el('dd', { text: tierLabel(i18n, way.tier) }),
      ),
    ),
    way.code ? el('div', { class: 'glyph-code' },
      el('div', { class: 'glyph-code__value' },
        el('span', { class: 'glyph-code__label', text: i18n.t('glyphs.code') }),
        el('code', { text: way.code }),
      ),
      el('div', { class: 'glyph-code__actions' },
        copy,
        el('a', {
          class: 'glyph-redeem',
          href: promoUrl(way.code, lang),
          target: '_blank',
          rel: 'noopener noreferrer',
          text: i18n.t('glyphs.redeem'),
        }),
      ),
    ) : null,
  );
}

export function createGlyphsPage({ i18n, lang }) {
  const page = el('div', { class: 'glyph-page', attrs: { 'aria-busy': 'true' } });
  let data = null;
  let disposed = false;
  let state = { query: '', tier: 'all', channel: 'all', limit: PAGE_SIZE };

  const searchInput = el('input', {
    id: 'glyph-search',
    class: 'search-input glyph-search__input',
    type: 'search',
    name: 'q',
    autocomplete: 'off',
    attrs: { 'aria-label': i18n.t('glyphs.searchLabel') },
  });
  const clearSearch = el('button', {
    class: 'glyph-search__clear',
    type: 'button',
    text: '×',
    hidden: true,
    attrs: { 'aria-label': i18n.t('glyphs.clearSearch') },
  });
  const tierGroup = el('div', {
    class: 'glyph-tier-filter',
    attrs: { role: 'group', 'aria-label': i18n.t('glyphs.filterTier') },
  });
  const channelGroup = el('div', {
    class: 'glyph-channel-filter',
    attrs: { role: 'group', 'aria-label': i18n.t('glyphs.filterChannel') },
  });
  const reset = el('button', {
    class: 'button button--ghost glyph-reset',
    type: 'button',
    text: i18n.t('glyphs.reset'),
  });
  const missingFeedback = el('a', {
    class: 'button button--ghost glyph-reset',
    href: missingGlyphIssueUrl(lang),
    target: '_blank',
    rel: 'noopener noreferrer',
    text: i18n.t('glyphs.feedbackMissing'),
  });
  const grid = el('div', { class: 'glyph-grid' });
  const empty = el('div', { class: 'glyph-empty', hidden: true },
    el('p', { text: i18n.t('glyphs.empty') }),
    el('button', {
      class: 'button button--ghost',
      type: 'button',
      text: i18n.t('glyphs.reset'),
      onclick: () => resetFilters(),
    }),
  );
  const more = el('button', {
    class: 'button button--primary glyph-more',
    type: 'button',
    text: i18n.t('glyphs.loadMore'),
    hidden: true,
  });
  const errorPanel = el('div', {
    class: 'glyph-empty glyph-error',
    hidden: true,
    attrs: { role: 'alert' },
  });
  const dialogTitle = el('h2', { id: 'glyph-dialog-title', class: 'glyph-dialog__title' });
  const dialogEnglish = el('p', { class: 'glyph-dialog__en', lang: 'en' });
  const dialogArt = el('div', { class: 'glyph-dialog__art' });
  const dialogWays = el('div', { class: 'glyph-ways' });
  const dialogFeedback = el('a', {
    class: 'glyph-feedback__link',
    href: '#',
    target: '_blank',
    rel: 'noopener noreferrer',
    text: i18n.t('glyphs.feedback'),
  });
  const dialog = el('dialog', {
    class: 'glyph-dialog',
    id: 'glyph-dialog',
    attrs: { 'aria-labelledby': 'glyph-dialog-title', closedby: 'any' },
  },
    el('div', { class: 'glyph-dialog__panel' },
      el('form', { method: 'dialog', class: 'glyph-dialog__close' },
        el('button', {
          class: 'glyph-dialog__close-button',
          type: 'submit',
          attrs: { 'aria-label': i18n.t('glyphs.close') },
        }, icon('close')),
      ),
      el('div', { class: 'glyph-dialog__layout' },
        el('div', { class: 'glyph-dialog__visual' }, dialogArt),
        el('div', { class: 'glyph-dialog__copy' },
          el('header', { class: 'glyph-dialog__header' },
            el('p', { class: 'eyebrow', text: i18n.t('glyphs.dialogEyebrow') }),
            dialogTitle,
            dialogEnglish,
            lang === 'en' ? el('p', { class: 'glyph-dialog__note', text: i18n.t('glyphs.detailNote') }) : null,
          ),
          dialogWays,
          el('div', { class: 'glyph-feedback' }, dialogFeedback),
        ),
      ),
    ),
  );

  const searchForm = el('form', {
    class: 'glyph-search',
    attrs: { role: 'search', 'aria-label': i18n.t('glyphs.searchLabel') },
    onsubmit: (event) => event.preventDefault(),
  },
    el('span', { class: 'glyph-search__icon' }, icon('search')),
    searchInput,
    clearSearch,
  );

  const hero = el('header', { class: 'glyph-hero' },
    el('div', { class: 'glyph-hero__copy' },
      el('p', { class: 'eyebrow', text: i18n.t('glyphs.eyebrow') }),
      el('h1', { class: 'glyph-hero__title', text: i18n.t('glyphs.title') }),
    ),
  );

  const controls = el('section', {
    class: 'glyph-controls',
    attrs: { 'aria-label': i18n.t('glyphs.controlsLabel') },
  },
    searchForm,
    el('div', { class: 'glyph-filter-block' },
      el('div', { class: 'glyph-filter-row' }, tierGroup),
    ),
    el('div', { class: 'glyph-filter-block' },
      el('div', { class: 'glyph-filter-row' }, channelGroup),
    ),
    el('div', { class: 'glyph-filter-block glyph-filter-block--actions' },
      el('div', { class: 'glyph-filter-actions' }, missingFeedback, reset),
    ),
  );

  page.append(
    hero,
    controls,
    grid,
    empty,
    errorPanel,
    el('div', { class: 'glyph-more-row' }, more),
    dialog,
  );

  function syncChannelButtons() {
    for (const button of channelGroup.querySelectorAll('button')) {
      const active = button.dataset.channel === state.channel;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }

  function setTier(tier) {
    state.tier = tier;
    for (const button of tierGroup.querySelectorAll('button')) {
      const active = button.dataset.tier === tier;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    state.limit = PAGE_SIZE;
    render();
  }

  function setChannel(channel) {
    state.channel = channel;
    state.limit = PAGE_SIZE;
    syncChannelButtons();
    render();
  }

  function resetFilters() {
    state = { query: '', tier: 'all', channel: 'all', limit: PAGE_SIZE };
    searchInput.value = '';
    clearSearch.hidden = true;
    syncChannelButtons();
    setTier('all');
  }

  function filteredGlyphs() {
    const query = normalizeSearch(state.query);
    return data.glyphs.filter((glyph) => {
      const ways = glyph.ways;
      if (state.tier !== 'all' && !ways.some((way) => way.tier === state.tier)) return false;
      if (state.channel !== 'all' && !ways.some((way) => way.channel === state.channel)) return false;
      return !query || glyph.search.includes(query);
    });
  }

  function render() {
    if (!data) return;
    const results = filteredGlyphs();
    const visible = results.slice(0, state.limit);
    const fragment = document.createDocumentFragment();
    for (const [index, glyph] of visible.entries()) {
      const name = displayName(glyph, lang);
      const card = el('button', {
        class: 'glyph-card',
        type: 'button',
        dataset: { glyph: glyph.id },
      },
        el('span', { class: 'glyph-card__art' },
          imageNode(glyph, data.imageBase, index < 8, ''),
        ),
        el('span', { class: 'glyph-card__body' },
          el('span', { class: 'glyph-card__name', text: name }),
        ),
      );
      card.addEventListener('click', () => openGlyph(glyph));
      fragment.append(card);
    }
    grid.replaceChildren(fragment);
    empty.hidden = results.length > 0;
    more.hidden = visible.length >= results.length;
    more.textContent = i18n.t('glyphs.loadMore');
  }

  function openGlyph(glyph) {
    const name = displayName(glyph, lang);
    dialogTitle.textContent = name;
    dialogEnglish.textContent = lang === 'en' ? glyph.name : glyph.en;
    dialogEnglish.setAttribute('lang', lang === 'en' ? 'zh-CN' : 'en');
    dialogArt.replaceChildren(imageNode(glyph, data.imageBase, true, name));
    dialogWays.replaceChildren(...glyph.ways.map((way, index) => (
      createWay(i18n, way, lang, index, glyph.ways.length)
    )));
    dialogFeedback.href = issueUrl(glyph, lang);
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  searchInput.addEventListener('input', () => {
    state.query = searchInput.value;
    state.limit = PAGE_SIZE;
    clearSearch.hidden = !state.query;
    render();
  });
  clearSearch.addEventListener('click', () => {
    searchInput.value = '';
    state.query = '';
    state.limit = PAGE_SIZE;
    clearSearch.hidden = true;
    searchInput.focus();
    render();
  });
  reset.addEventListener('click', resetFilters);
  more.addEventListener('click', () => {
    state.limit += PAGE_SIZE;
    render();
  });

  function populateControls() {
    tierGroup.replaceChildren(...TIERS.map((tier) => {
      const button = el('button', {
        class: `glyph-chip${tier === 'all' ? ' is-active' : ''}`,
        type: 'button',
        text: tier === 'all' ? i18n.t('glyphs.all') : tierLabel(i18n, tier),
        dataset: { tier },
        attrs: { 'aria-pressed': String(tier === 'all') },
      });
      button.addEventListener('click', () => setTier(tier));
      return button;
    }));
    channelGroup.replaceChildren(
      ...[['all', i18n.t('glyphs.allChannels')], ...CHANNELS.map((channel) => (
        [channel, channelLabel(i18n, channel)]
      ))].map(([channel, label]) => {
        const button = el('button', {
          class: `glyph-chip${channel === 'all' ? ' is-active' : ''}`,
          type: 'button',
          text: label,
          dataset: { channel },
          attrs: { 'aria-pressed': String(channel === 'all') },
        });
        button.addEventListener('click', () => setChannel(channel));
        return button;
      }),
    );
  }

  function applyData(result) {
    data = result;
    page.setAttribute('aria-busy', 'false');
    populateControls();
    render();
  }

  loadGlyphs().then((result) => {
    if (disposed) return;
    applyData(result);
  }).catch((error) => {
    if (disposed) return;
    console.error(error);
    page.setAttribute('aria-busy', 'false');
    errorPanel.hidden = false;
    errorPanel.replaceChildren(
      el('p', { text: i18n.t('glyphs.error') }),
      el('button', {
        class: 'button button--ghost',
        type: 'button',
        text: i18n.t('glyphs.retry'),
        onclick: () => {
          glyphCache = null;
          errorPanel.hidden = true;
          loadGlyphs().then((result) => {
            if (disposed) return;
            applyData(result);
          }).catch((retryError) => {
            console.error(retryError);
            errorPanel.hidden = false;
          });
        },
      }),
    );
  });

  return {
    node: page,
    _cleanup() {
      disposed = true;
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    },
  };
}
