import { el } from '../dom.js';
import { icon } from '../icons.js';
import { loadVersionedJson } from '../versioned-data.js';
import {
  closestColors,
  filterPalettes,
  hexToRgb,
  normalizeHex,
  paletteScore,
  preparePaletteData,
  rankPalettes,
  readableTextColor,
  rgbSimilarity,
  similarityPercent,
} from '../palette.js';

const DEFAULT_TARGET = '#d7a546';
const TOP_MATCH_COUNT = 8;

function paletteName(name, lang) {
  return name?.[lang] || name?.en || name?.zh || '';
}

function applyColorStyle(node, hex) {
  node.style.setProperty('--swatch-color', hex);
  node.style.setProperty('--swatch-text', readableTextColor(hex));
}

export function createPalettePage({ i18n, lang }) {
  let data = null;
  let initialized = false;
  let alive = true;
  let target = DEFAULT_TARGET;
  let currentRanked = [];
  let selectedId = null;
  let embeddedData = null;
  let copyTimer = 0;
  const paletteIconBase = globalThis.__WF_NEXUS_EMBEDDED__?.paletteIconBase
    || './assets/icons/palettes/';

  const loadingPanel = el('div', { class: 'panel palette-loading', attrs: { role: 'status' } },
    el('span', { class: 'palette-loading__mark', attrs: { 'aria-hidden': 'true' } }),
    el('p', { text: i18n.t('common.loading') }),
  );
  const errorPanel = el('div', { class: 'panel palette-error', attrs: { role: 'alert' }, hidden: true });
  const retryButton = el('button', {
    type: 'button',
    class: 'button button--primary',
    text: i18n.t('common.retry'),
    onClick: () => loadData(),
  });

  const colorInput = el('input', {
    id: 'palette-color-input',
    type: 'color',
    class: 'palette-color-input',
    value: target,
    attrs: { 'aria-label': i18n.t('palette.target.pickerLabel') },
  });
  const hexInput = el('input', {
    id: 'palette-hex-input',
    type: 'text',
    class: 'palette-hex-input',
    value: target.toUpperCase(),
    maxLength: 7,
    spellcheck: false,
    autocomplete: 'off',
    autoCapitalize: 'characters',
    attrs: {
      'aria-describedby': 'palette-target-error',
      inputmode: 'text',
    },
  });
  const targetError = el('p', {
    id: 'palette-target-error',
    class: 'palette-target-error',
    hidden: true,
    attrs: { role: 'alert' },
  });
  const targetPreview = el('div', {
    class: 'palette-target-preview',
    attrs: { 'aria-hidden': 'true' },
  }, el('span', { class: 'palette-target-preview__hex' }));
  const targetPreviewHex = targetPreview.querySelector('.palette-target-preview__hex');
  const copyButton = el('button', { type: 'button', class: 'button button--ghost palette-copy', hidden: false });
  const copyStatus = el('p', { class: 'palette-copy-status', attrs: { role: 'status', 'aria-live': 'polite' } });

  const targetPanel = el('section', {
    class: 'panel palette-target-panel',
    attrs: { 'aria-labelledby': 'palette-target-title' },
  },
    el('div', { class: 'palette-panel-head' },
      el('h2', { id: 'palette-target-title', text: i18n.t('palette.target.title') }),
    ),
    el('div', { class: 'palette-target-controls' },
      el('label', { for: 'palette-color-input', class: 'visually-hidden', text: i18n.t('palette.target.pickerLabel') }),
      colorInput,
      el('div', { class: 'palette-hex-field' },
        el('label', { for: 'palette-hex-input', text: i18n.t('palette.target.hexLabel') }),
        hexInput,
      ),
      targetPreview,
    ),
    targetError,
    el('div', { class: 'palette-target-actions' }, copyButton, copyStatus),
  );

  const searchInput = el('input', {
    id: 'palette-search-input',
    type: 'search',
    class: 'palette-search__input',
    placeholder: i18n.t('palette.search.placeholder'),
    autocomplete: 'off',
    spellcheck: false,
    attrs: { 'aria-label': i18n.t('palette.search.label') },
  });
  const clearSearch = el('button', {
    type: 'button',
    class: 'palette-search__clear',
    hidden: true,
    attrs: { 'aria-label': i18n.t('palette.search.clear') },
  }, icon('close'));
  const includeLegacy = el('input', {
    id: 'palette-include-legacy',
    type: 'checkbox',
    checked: true,
  });
  const paletteCount = el('p', { class: 'palette-list-count', attrs: { 'aria-live': 'polite' } });
  const paletteList = el('div', {
    class: 'palette-list',
    attrs: { role: 'group', 'aria-label': i18n.t('palette.list.label') },
  });
  const libraryPanel = el('section', {
    class: 'panel palette-library-panel',
    attrs: { 'aria-labelledby': 'palette-library-title' },
  },
    el('div', { class: 'palette-panel-head' },
      el('h2', { id: 'palette-library-title', text: i18n.t('palette.library.title') }),
    ),
    el('div', { class: 'palette-search' },
      icon('search', 'icon palette-search__icon'),
      searchInput,
      clearSearch,
    ),
    el('label', { class: 'palette-check', for: 'palette-include-legacy' },
      includeLegacy,
      i18n.t('palette.includeLegacy'),
    ),
    paletteCount,
    paletteList,
  );

  const selectedTitle = el('h2', { id: 'palette-selected-title' });
  const selectedLegacy = el('span', { class: 'badge badge--gold palette-selected-legacy', hidden: true, text: i18n.t('palette.legacy') });
  const matchBanner = el('div', { class: 'palette-match-banner', attrs: { 'aria-live': 'polite' } });
  const swatchGrid = el('div', {
    class: 'palette-grid',
    attrs: { role: 'group', 'aria-label': i18n.t('palette.view.gridLabel') },
  });
  const matchesLede = el('p', { class: 'palette-matches-lede', text: i18n.t('palette.matches.lede') });
  const matchesList = el('ol', { class: 'palette-matches', attrs: { 'aria-label': i18n.t('palette.matches.label') } });
  const viewPanel = el('section', {
    class: 'panel palette-view-panel',
    attrs: { 'aria-labelledby': 'palette-selected-title' },
  },
    el('div', { class: 'palette-view-head' },
      el('div', {},
        el('div', { class: 'palette-selected-title-line' }, selectedTitle, selectedLegacy),
      ),
    ),
    matchBanner,
    el('div', { class: 'palette-view-body' },
      el('div', { class: 'palette-grid-wrap' }, swatchGrid),
      el('aside', { class: 'palette-matches-panel', attrs: { 'aria-labelledby': 'palette-matches-title' } },
        el('h3', { id: 'palette-matches-title', text: i18n.t('palette.matches.title') }),
        matchesLede,
        matchesList,
      ),
    ),
  );

  const header = el('header', { class: 'page-heading palette-heading' },
    el('p', { class: 'eyebrow', text: i18n.t('palette.eyebrow') }),
    el('div', { class: 'page-heading__title' },
      el('h1', { text: i18n.t('palette.title') }),
    ),
  );

  const sidebar = el('aside', {
    class: 'palette-sidebar',
    attrs: { 'aria-label': i18n.t('palette.sidebarLabel') },
  }, targetPanel, libraryPanel);
  const layout = el('div', { class: 'palette-layout', hidden: true }, sidebar, viewPanel);
  const root = el('div', { class: 'palette-page' }, header, loadingPanel, errorPanel, layout);

  function paletteIconUrl(file) {
    const version = data?.meta?.version ? `?v=${encodeURIComponent(data.meta.version)}` : '';
    return new URL(`${paletteIconBase}${encodeURIComponent(file)}${version}`, document.baseURI).href;
  }

  function updateTargetPreview() {
    applyColorStyle(targetPreview, target);
    targetPreviewHex.textContent = target.toUpperCase();
    colorInput.value = target;
  }

  function setTarget(value, { focusSwatchIndex = null, keepInput = false } = {}) {
    const normalized = normalizeHex(value);
    if (!normalized) return false;
    target = normalized;
    if (!keepInput) hexInput.value = target.toUpperCase();
    hexInput.removeAttribute('aria-invalid');
    targetError.hidden = true;
    targetError.textContent = '';
    updateTargetPreview();
    refreshAll({ focusSwatchIndex });
    return true;
  }

  copyButton.textContent = i18n.t('palette.target.copy');

  function refreshAll({ focusSwatchIndex = null } = {}) {
    if (!data) return;
    currentRanked = rankPalettes(data, target);
    const visible = filterPalettes(currentRanked, {
      query: searchInput.value,
      includeLegacy: includeLegacy.checked,
    });
    if (!visible.some(({ palette }) => palette.id === selectedId)) {
      selectedId = visible[0]?.palette.id || data.palettes[0]?.id || null;
    }
    renderPaletteList(visible);
    renderPaletteView({ focusSwatchIndex });
  }

  function renderPaletteList(visible) {
    clearSearch.hidden = !searchInput.value;
    paletteCount.textContent = i18n.t('palette.list.count', {
      shown: visible.length,
      total: data.palettes.length,
    });
    if (!visible.length) {
      paletteList.replaceChildren(el('p', { class: 'palette-list-empty', text: i18n.t('palette.list.empty') }));
      return;
    }
    paletteList.replaceChildren(...visible.map(({ palette, similarity }) => {
      const card = el('button', {
        type: 'button',
        class: 'palette-card',
        attrs: { 'aria-pressed': String(palette.id === selectedId) },
        onClick: () => selectPalette(palette.id),
      });
      card.dataset.paletteId = palette.id;
      const thumb = el('img', {
        class: 'palette-card__icon',
        src: paletteIconUrl(palette.icon),
        alt: '',
        width: '52',
        height: '52',
        loading: 'lazy',
        decoding: 'async',
      });
      card.append(
        thumb,
        el('span', { class: 'palette-card__copy' },
          el('span', { class: 'palette-card__name-line' },
            el('span', { class: 'palette-card__name', text: paletteName(palette.name, lang) }),
            palette.isLegacy ? el('span', { class: 'palette-card__legacy', text: i18n.t('palette.legacy') }) : null,
          ),
        ),
        el('span', { class: 'palette-card__score', text: similarityPercent(similarity) }),
      );
      return card;
    }));
  }

  function selectPalette(id) {
    if (!data?.palettes.some((palette) => palette.id === id)) return;
    selectedId = id;
    for (const button of paletteList.querySelectorAll('.palette-card')) {
      const active = button.dataset.paletteId === id;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    renderPaletteView();
  }

  function makeMatchCard(hex, label, extra = '') {
    const swatch = el('span', { class: 'palette-match-card__swatch', attrs: { 'aria-hidden': 'true' } });
    applyColorStyle(swatch, hex);
    return el('div', { class: 'palette-match-card' },
      swatch,
      el('div', { class: 'palette-match-card__copy' },
        el('span', { class: 'palette-match-card__label', text: label }),
        el('strong', { class: 'palette-match-card__hex', text: hex.toUpperCase() }),
        extra ? el('span', { class: 'palette-match-card__extra', text: extra }) : null,
      ),
    );
  }

  function renderPaletteView({ focusSwatchIndex = null } = {}) {
    if (!data) return;
    const palette = data.palettes.find((entry) => entry.id === selectedId);
    if (!palette) return;
    const name = paletteName(palette.name, lang);
    const targetRgb = hexToRgb(target);
    const score = paletteScore(palette, targetRgb);
    selectedTitle.textContent = name;
    selectedLegacy.hidden = !palette.isLegacy;
    matchBanner.replaceChildren(
      makeMatchCard(target, i18n.t('palette.view.target')),
      el('span', { class: 'palette-match-banner__arrow', attrs: { 'aria-hidden': 'true' }, text: '→' }),
      makeMatchCard(score.hex, i18n.t('palette.view.closest'), i18n.t('palette.view.match', {
        score: similarityPercent(score.similarity),
      })),
    );
    swatchGrid.replaceChildren(...palette.colors.map((hex, index) => {
      const similarity = rgbSimilarity(palette.rgb[index], targetRgb);
      const closest = index === score.bestIndex;
      const scoreText = similarityPercent(similarity);
      const button = el('button', {
        type: 'button',
        class: `palette-swatch${closest ? ' is-closest' : ''}`,
        attrs: {
          'aria-label': [
            i18n.t('palette.swatch.label', {
              palette: name,
              index: index + 1,
              hex,
              score: scoreText,
            }),
            closest ? i18n.t('palette.swatch.closest') : null,
          ].filter(Boolean).join(' '),
        },
        onClick: () => {
          hexInput.value = hex.toUpperCase();
          hexInput.removeAttribute('aria-invalid');
          targetError.hidden = true;
          target = hex;
          updateTargetPreview();
          refreshAll({ focusSwatchIndex: index });
        },
      });
      applyColorStyle(button, hex);
      button.append(el('span', { class: 'palette-swatch__score', text: scoreText }));
      if (closest) {
        button.append(el('span', { class: 'palette-swatch__star', attrs: { 'aria-hidden': 'true' }, text: '★' }));
      }
      button.dataset.swatchIndex = String(index);
      return button;
    }));
    matchesList.replaceChildren(...closestColors(data, target, TOP_MATCH_COUNT).map((match) => {
      const item = el('li', {},
        el('button', {
          type: 'button',
          class: 'palette-match',
          onClick: () => selectPalette(match.paletteId),
        },
          (() => {
            const swatch = el('span', { class: 'palette-match__swatch', attrs: { 'aria-hidden': 'true' } });
            applyColorStyle(swatch, match.hex);
            return swatch;
          })(),
          el('span', { class: 'palette-match__copy' },
            el('span', { class: 'palette-match__name', text: paletteName(match.paletteName, lang) }),
            el('span', { class: 'palette-match__hex', text: match.hex.toUpperCase() }),
          ),
          el('span', { class: 'palette-match__score', text: similarityPercent(match.similarity) }),
        ),
      );
      return item;
    }));
    if (focusSwatchIndex != null) {
      requestAnimationFrame(() => {
        swatchGrid.querySelector(`[data-swatch-index="${focusSwatchIndex}"]`)?.focus({ preventScroll: true });
      });
    }
  }

  colorInput.addEventListener('input', () => {
    setTarget(colorInput.value);
  });
  hexInput.addEventListener('input', () => {
    const normalized = normalizeHex(hexInput.value);
    if (!normalized) {
      hexInput.setAttribute('aria-invalid', 'true');
      targetError.textContent = i18n.t('palette.target.invalid');
      targetError.hidden = false;
      return;
    }
    setTarget(normalized, { keepInput: true });
  });
  hexInput.addEventListener('blur', () => {
    if (normalizeHex(hexInput.value)) {
      hexInput.value = target.toUpperCase();
      hexInput.removeAttribute('aria-invalid');
      targetError.hidden = true;
    } else {
      hexInput.value = target.toUpperCase();
      hexInput.removeAttribute('aria-invalid');
      targetError.hidden = true;
      targetError.textContent = '';
    }
  });
  copyButton.addEventListener('click', async () => {
    window.clearTimeout(copyTimer);
    try {
      await navigator.clipboard.writeText(target.toUpperCase());
      copyStatus.textContent = i18n.t('palette.target.copied', { hex: target.toUpperCase() });
    } catch {
      copyStatus.textContent = i18n.t('palette.target.copyError');
    }
    copyTimer = window.setTimeout(() => {
      copyStatus.textContent = '';
    }, 3000);
  });
  searchInput.addEventListener('input', () => refreshAll());
  searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && searchInput.value) {
      searchInput.value = '';
      refreshAll();
      searchInput.focus();
    }
  });
  clearSearch.addEventListener('click', () => {
    searchInput.value = '';
    refreshAll();
    searchInput.focus();
  });
  includeLegacy.addEventListener('change', () => refreshAll());

  function applyData(payload) {
    data = preparePaletteData(payload);
    if (!initialized) {
      initialized = true;
      loadingPanel.hidden = true;
      errorPanel.hidden = true;
      layout.hidden = false;
      updateTargetPreview();
    }
    refreshAll();
  }

  function showError(error) {
    if (!alive) return;
    console.warn('Could not load palette data:', error);
    loadingPanel.hidden = true;
    errorPanel.hidden = false;
    errorPanel.replaceChildren(
      el('p', { text: i18n.t('palette.loadError') }),
      el('div', { class: 'button-row' }, retryButton),
    );
  }

  async function loadData() {
    errorPanel.hidden = true;
    if (!initialized) loadingPanel.hidden = false;
    const embedded = globalThis.__WF_NEXUS_EMBEDDED__;
    if (embedded?.palette) {
      embeddedData ||= preparePaletteData(embedded.palette);
      applyData(embeddedData);
      return;
    }
    try {
      const payload = await loadVersionedJson({
        cacheKey: 'palette',
        dataPath: './data/palette.json',
        versionsKey: 'palette',
        onUpdate: (fresh) => {
          if (alive) applyData(fresh);
        },
      });
      if (alive && payload) applyData(payload);
    } catch (error) {
      showError(error);
    }
  }

  updateTargetPreview();
  loadData();

  return {
    node: root,
    _cleanup() {
      alive = false;
      window.clearTimeout(copyTimer);
    },
  };
}
