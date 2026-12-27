import { el } from './dom.js';
import { FEATURES, featureByPath } from './features.js';
import { createI18n, detectLang, loadLocale, normalizeLang } from './i18n.js';
import { createLocalizer } from './localize.js';
import { normalizeWorldstate } from './normalize.js';
import { applyClanWeeklyCache } from './clan-weekly-cache.js';
import { parseArbitrationCsv } from './arbitration.js';
import { icon } from './icons.js';
import { renderHome } from './pages/home.js';
import { createTodoPage } from './pages/todo.js';
import { createLivePage } from './pages/live.js';
import { createArbitrationPage } from './pages/arbitration.js';
import { createRivenPage } from './pages/riven.js';
import { createGlyphsPage } from './pages/glyphs.js';
import { createKimPage } from './pages/kim.js';
import { createPalettePage } from './pages/palette.js';
import { createDropsPage, DROPS_UPDATED_EVENT } from './pages/drops.js';
import { renderNotFound, renderPlaceholder } from './pages/placeholder.js';
import { loadSteelPathIncursions } from './steel-path-incursions.js';
import { loadVersionedJson } from './versioned-data.js';
import { getStaticWorldstateFreshness } from './worldstate-freshness.js';
import {
  applyCustomColorOverrides,
  contrastWarnings,
  CUSTOM_COLOR_ADVANCED_VARIABLES,
  CUSTOM_COLOR_AUTO_STORAGE_KEY,
  CUSTOM_COLOR_CORE_VARIABLES,
  CUSTOM_COLOR_GENERATED_STORAGE_KEY,
  CUSTOM_COLOR_GROUPS,
  CUSTOM_COLOR_LABELS,
  CUSTOM_COLOR_STORAGE_KEY,
  CUSTOM_COLOR_VARIABLES,
  customColorsFor,
  generateAdvancedColors,
  MIN_CONTRAST_RATIO,
  normalizeHexColor,
  parseCustomColorAuto,
  parseCustomColors,
} from './custom-colors.js';
import {
  initGreenScreenMode,
  isGreenScreenActive,
  subscribeGreenScreen,
} from './green-screen.js';

const THEME_KEY = 'wf-nexus-theme';
const COLOR_KEY = CUSTOM_COLOR_STORAGE_KEY;
const LANG_KEY = 'wf-nexus-lang';
const REGION_KEY = 'wf-nexus-region';
const REFRESH_MS = 5 * 60_000;
const FETCH_TIMEOUT_MS = 25_000;
const WORLDSTATE_API_TIMEOUT_MS = 8_000;
const STATIC_WORLDSTATE_STALE_CODE = 'static-worldstate-stale';

function normalizeRegion(value) {
  return value === 'cn' ? 'cn' : 'global';
}

function dataKey(lang, region) {
  return `${lang}:${region}`;
}

function buildWorldstateModel(raw, now, options = {}, region = 'global') {
  return applyClanWeeklyCache(normalizeWorldstate(raw, now, options), {
    region,
    now: now.getTime(),
  });
}

const state = {
  lang: 'zh',
  region: 'global',
  i18n: null,
  loc: null,
  terms: null,
  page: null,
  route: null,
  loading: false,
  data: new Map(),
  raw: new Map(),
  arbitration: null,
  pendingSection: null,
  renderToken: 0,
  refreshBlockedUntil: 0,
  refreshFailures: 0,
  expiryRefreshAfter: 0,
  customColors: {},
  autoAdvanced: true,
  generatedColors: {},
  effectiveColors: {},
};

const main = document.getElementById('main');
const navList = document.getElementById('nav-list');
const languageSwitch = document.getElementById('language-switch');
const themeSwitch = document.getElementById('theme-switch');
const colorCustomizeButton = document.getElementById('color-customize');
const nav = document.querySelector('.site-nav');
let colorDialog = null;

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage can be disabled; the site still works for this session.
  }
}

function readCustomColors() {
  return parseCustomColors(readStorage(COLOR_KEY));
}

function readCustomColorAuto() {
  return parseCustomColorAuto(readStorage(CUSTOM_COLOR_AUTO_STORAGE_KEY));
}

function readEffectiveCoreColors() {
  const styles = getComputedStyle(document.documentElement);
  const colors = {};
  for (const variable of CUSTOM_COLOR_CORE_VARIABLES) {
    colors[variable] = normalizeHexColor(styles.getPropertyValue(variable));
  }
  return colors;
}

function syncCustomColorButton() {
  if (!colorCustomizeButton) return;
  colorCustomizeButton.classList.toggle(
    'is-customized',
    Object.keys(state.customColors || {}).length > 0,
  );
}

function applyCurrentCustomColorOverrides() {
  applyCustomColorOverrides(
    document.documentElement,
    isGreenScreenActive() ? {} : state.effectiveColors,
  );
  syncCustomColorButton();
}

function applyCustomColorState(colors = readCustomColors()) {
  state.customColors = parseCustomColors(colors);
  state.autoAdvanced = readCustomColorAuto();
  const manualCore = customColorsFor(state.customColors, CUSTOM_COLOR_CORE_VARIABLES);
  if (state.autoAdvanced) {
    if (Object.keys(state.customColors).length > 0) {
      applyCustomColorOverrides(document.documentElement, manualCore);
      const generated = generateAdvancedColors(readEffectiveCoreColors());
      state.generatedColors = generated;
      state.effectiveColors = { ...manualCore, ...generated };
      writeStorage(CUSTOM_COLOR_GENERATED_STORAGE_KEY, JSON.stringify(generated));
    } else {
      state.generatedColors = {};
      state.effectiveColors = {};
      writeStorage(CUSTOM_COLOR_GENERATED_STORAGE_KEY, null);
    }
  } else {
    state.generatedColors = {};
    state.effectiveColors = state.customColors;
    writeStorage(CUSTOM_COLOR_GENERATED_STORAGE_KEY, null);
  }
  applyCurrentCustomColorOverrides();
}

function persistCustomColorState(colors) {
  state.customColors = parseCustomColors(colors);
  writeStorage(
    COLOR_KEY,
    Object.keys(state.customColors).length ? JSON.stringify(state.customColors) : null,
  );
  applyCustomColorState(state.customColors);
}

function setCustomColorAuto(autoAdvanced) {
  if (autoAdvanced) {
    writeStorage(CUSTOM_COLOR_AUTO_STORAGE_KEY, 'on');
    applyCustomColorState();
    return;
  }
  const effective = readEffectiveColors();
  const next = { ...state.customColors };
  if (Object.keys(state.generatedColors || {}).length > 0) {
    for (const variable of CUSTOM_COLOR_ADVANCED_VARIABLES) {
      if (!next[variable] && effective[variable]) next[variable] = effective[variable];
    }
  }
  state.customColors = parseCustomColors(next);
  writeStorage(
    COLOR_KEY,
    Object.keys(state.customColors).length ? JSON.stringify(state.customColors) : null,
  );
  writeStorage(CUSTOM_COLOR_AUTO_STORAGE_KEY, 'off');
  applyCustomColorState();
}

function currentTheme() {
  const value = readStorage(THEME_KEY);
  return value === 'light' || value === 'dark' ? value : 'auto';
}

function applyTheme(theme) {
  const root = document.documentElement;
  const normalized = theme === 'light' || theme === 'dark' ? theme : 'auto';
  if (normalized === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', normalized);
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', normalized === 'auto' ? 'light dark' : normalized);
  syncThemeSwitch(normalized);
  if (normalized === 'auto') writeStorage(THEME_KEY, null);
  else writeStorage(THEME_KEY, normalized);
  applyCustomColorState();
  if (colorDialog?.open) renderColorDialog();
}

function applyStaticTranslations() {
  for (const node of document.querySelectorAll('[data-i18n]')) {
    const key = node.getAttribute('data-i18n');
    const value = state.i18n.t(key);
    if (value && value !== key) node.textContent = value;
  }
  for (const node of document.querySelectorAll('[data-i18n-title]')) {
    const key = node.getAttribute('data-i18n-title');
    const value = state.i18n.t(key);
    if (value && value !== key) node.setAttribute('title', value);
  }
  for (const node of document.querySelectorAll('[data-i18n-aria-label]')) {
    const key = node.getAttribute('data-i18n-aria-label');
    const value = state.i18n.t(key);
    if (value && value !== key) node.setAttribute('aria-label', value);
  }
}

function syncThemeSwitch(theme = currentTheme()) {
  if (!themeSwitch) return;
  for (const button of themeSwitch.querySelectorAll('[data-theme]')) {
    const active = button.dataset.theme === theme;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function syncLanguageSwitch() {
  if (!languageSwitch) return;
  for (const button of languageSwitch.querySelectorAll('[data-lang]')) {
    const active = button.dataset.lang === state.lang;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function syncControls() {
  syncLanguageSwitch();
  syncThemeSwitch(currentTheme());
}

function renderNav() {
  if (!navList) return;
  const items = [
    { route: 'home', href: '#/', label: state.i18n.t('nav.home') },
    ...FEATURES.filter((feature) => feature.available).map((feature) => ({
      route: feature.id,
      href: `#/${feature.path}`,
      label: state.i18n.t(`feature.${feature.id}.name`),
    })),
  ];
  navList.replaceChildren(
    ...items.map((item) => el('li', {},
      el('a', {
        href: item.href,
        dataset: { route: item.route },
        text: item.label,
      }),
    )),
    el('li', {},
      el('span', {
        class: 'nav-more',
        text: state.i18n.t('nav.more'),
        attrs: { 'aria-disabled': 'true' },
      }),
    ),
  );
  if (nav) nav.setAttribute('aria-label', state.i18n.t('nav.label'));
  scheduleNavScrollHints();
}

let navScrollFrame = 0;

function syncNavScrollHints() {
  navScrollFrame = 0;
  if (!nav) return;
  const shell = nav.closest('.site-nav-shell');
  if (!shell) return;
  const maxScroll = Math.max(0, nav.scrollWidth - nav.clientWidth);
  const canLeft = nav.scrollLeft > 2;
  const canRight = nav.scrollLeft < maxScroll - 2;
  shell.classList.toggle('can-scroll-left', canLeft);
  shell.classList.toggle('can-scroll-right', canRight);
  const left = shell.querySelector('.nav-scroll-hint--left');
  const right = shell.querySelector('.nav-scroll-hint--right');
  if (left) left.hidden = maxScroll <= 2 || !canLeft;
  if (right) right.hidden = maxScroll <= 2 || !canRight;
}

function scheduleNavScrollHints() {
  if (navScrollFrame) return;
  navScrollFrame = requestAnimationFrame(syncNavScrollHints);
}

function setupNavScrollHints() {
  if (!nav) return;
  nav.addEventListener('scroll', scheduleNavScrollHints, { passive: true });
  window.addEventListener('resize', scheduleNavScrollHints, { passive: true });
  if (typeof ResizeObserver === 'function' && navList) {
    new ResizeObserver(scheduleNavScrollHints).observe(navList);
  }
  scheduleNavScrollHints();
}

function updateNav(activeRoute) {
  for (const link of navList.querySelectorAll('a')) {
    if (link.dataset.route === activeRoute) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, section] = raw.split('/');
  const path = pathPart || '';
  if (!path) return { page: 'home', section: '' };
  return { page: path, section: section || '' };
}

function setDocumentMeta(title, description, { suffix = true } = {}) {
  document.title = suffix ? `${title} · ${state.i18n.t('app.name')}` : title;
  const meta = document.querySelector('meta[name="description"]');
  if (meta && description) meta.setAttribute('content', description);
}

function scrollToSection(section) {
  if (!section) return;
  const target = document.getElementById(section);
  if (!target) return;
  target.scrollIntoView({ block: 'start', behavior: 'auto' });
}

function focusMain() {
  if (!main) return;
  main.focus({ preventScroll: true });
}

function stopPage() {
  if (state.page && typeof state.page._cleanup === 'function') state.page._cleanup();
  state.page = null;
}

function setRouteView(node, options = {}) {
  main.replaceChildren(node);
  if (options.focus !== false) focusMain();
}

const softRerenderPages = new Set();
let softRerenderTimer = 0;
let detachSoftRerenderWatch = null;

function isSoftRerenderBlocked() {
  const active = document.activeElement;
  if (active && main?.contains(active)
    && active.matches('input, textarea, select, [contenteditable="true"]')) {
    return true;
  }
  if (document.querySelector('dialog[open]')) return true;
  if (document.body.classList.contains('layout-editing')) return true;
  return false;
}

function capturePageState() {
  const active = document.activeElement;
  const controls = [...main.querySelectorAll('input[id], textarea[id], select[id]')]
    .filter((control) => control.type !== 'file')
    .map((control) => ({
      id: control.id,
      type: control.type,
      value: control.value,
      checked: control.checked,
    }));
  const scrollables = [...main.querySelectorAll('[id]')]
    .filter((node) => node.scrollTop || node.scrollLeft)
    .map((node) => ({
      id: node.id,
      top: node.scrollTop,
      left: node.scrollLeft,
    }));
  let activeState = null;
  if (active && main.contains(active) && active.id) {
    activeState = {
      id: active.id,
      selectionStart: typeof active.selectionStart === 'number' ? active.selectionStart : null,
      selectionEnd: typeof active.selectionEnd === 'number' ? active.selectionEnd : null,
    };
  }
  return {
    left: window.scrollX,
    top: window.scrollY,
    controls,
    scrollables,
    active: activeState,
  };
}

function restoreControls(snapshot) {
  const changed = [];
  for (const control of snapshot.controls) {
    const node = document.getElementById(control.id);
    if (!node) continue;
    if (control.type === 'checkbox' || control.type === 'radio') {
      if (node.checked !== control.checked) {
        node.checked = control.checked;
        changed.push(node);
      }
    } else if (node.value !== control.value) {
      node.value = control.value;
      changed.push(node);
    }
  }
  for (const node of changed) {
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (snapshot.active) {
    const node = document.getElementById(snapshot.active.id);
    if (node) {
      try {
        node.focus({ preventScroll: true });
        if (snapshot.active.selectionStart != null
          && typeof node.setSelectionRange === 'function') {
          node.setSelectionRange(snapshot.active.selectionStart, snapshot.active.selectionEnd);
        }
      } catch {
        // Focus restoration is best effort.
      }
    }
  }
}

function restoreScrollAfterRerender(snapshot, page) {
  let stopped = false;
  let observer = null;
  const token = state.renderToken;
  const apply = () => {
    if (stopped || state.renderToken !== token) return;
    for (const item of snapshot.scrollables) {
      const node = document.getElementById(item.id);
      if (!node) continue;
      node.scrollTop = item.top;
      node.scrollLeft = item.left;
    }
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(snapshot.left, snapshot.top);
    if (previousBehavior) root.style.scrollBehavior = previousBehavior;
    else root.style.removeProperty('scroll-behavior');
  };
  const stop = () => {
    if (stopped) return;
    stopped = true;
    observer?.disconnect();
    window.clearTimeout(timer);
    window.removeEventListener('wheel', stop);
    window.removeEventListener('touchstart', stop);
    window.removeEventListener('pointerdown', stop);
    window.removeEventListener('keydown', stop);
  };
  observer = new MutationObserver(() => window.requestAnimationFrame(apply));
  observer.observe(main, { childList: true, subtree: true });
  apply();
  window.requestAnimationFrame(apply);
  page?.ready?.then(() => window.requestAnimationFrame(apply)).catch(() => {});
  const timer = window.setTimeout(stop, 2000);
  window.addEventListener('wheel', stop, { passive: true, once: true });
  window.addEventListener('touchstart', stop, { passive: true, once: true });
  window.addEventListener('pointerdown', stop, { passive: true, once: true });
  window.addEventListener('keydown', stop, { once: true });
}

function waitForSoftRerenderToUnblock() {
  if (detachSoftRerenderWatch) return;
  const retry = () => {
    if (!softRerenderPages.size) {
      detachSoftRerenderWatch?.();
      return;
    }
    if (isSoftRerenderBlocked()) return;
    detachSoftRerenderWatch?.();
    scheduleSoftRerender();
  };
  const onFocusOut = () => window.setTimeout(retry, 0);
  const onClose = () => retry();
  const observer = new MutationObserver(retry);
  document.addEventListener('focusout', onFocusOut, true);
  document.addEventListener('close', onClose, true);
  window.addEventListener('hashchange', retry);
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  detachSoftRerenderWatch = () => {
    if (!detachSoftRerenderWatch) return;
    detachSoftRerenderWatch = null;
    document.removeEventListener('focusout', onFocusOut, true);
    document.removeEventListener('close', onClose, true);
    window.removeEventListener('hashchange', retry);
    observer.disconnect();
  };
}

function performSoftRerender() {
  const page = parseHash().page;
  if (!softRerenderPages.has(page)) {
    softRerenderPages.clear();
    return;
  }
  const snapshot = capturePageState();
  softRerenderPages.clear();
  renderRoute({ focus: false, preserveScroll: true });
  restoreControls(snapshot);
  restoreScrollAfterRerender(snapshot, state.page);
}

function flushSoftRerender() {
  softRerenderTimer = 0;
  if (!softRerenderPages.size) return;
  if (isSoftRerenderBlocked()) {
    waitForSoftRerenderToUnblock();
    return;
  }
  performSoftRerender();
}

function scheduleSoftRerender() {
  if (softRerenderTimer) return;
  softRerenderTimer = window.setTimeout(flushSoftRerender, 80);
}

function requestSoftRerender(pages) {
  for (const page of pages) softRerenderPages.add(page);
  scheduleSoftRerender();
}

function showBootLoading() {
  if (!main || state.page) return;
  const text = state.i18n?.t('common.loading')
    || (state.lang === 'zh' ? '正在加载数据' : 'Loading data');
  main.replaceChildren(
    el('div', { class: 'loading-panel', attrs: { role: 'status' } },
      icon('refresh', 'icon icon--spin'),
      el('p', { text }),
    ),
  );
}

function renderRoute(options = {}) {
  const token = ++state.renderToken;
  const route = parseHash();
  const preserveScroll = options.preserveScroll === true;
  state.route = route;
  state.loading = false;
  stopPage();

  if (route.page === 'home') {
    updateNav('home');
    const node = renderHome({ i18n: state.i18n });
    state.page = node;
    setRouteView(node);
    setDocumentMeta(state.i18n.t('app.name'), state.i18n.t('app.description'), { suffix: false });
    state.pendingSection = null;
    return;
  }

  const feature = featureByPath(route.page);
  if (!feature) {
    updateNav('');
    const node = renderNotFound({ i18n: state.i18n });
    setRouteView(node);
    setDocumentMeta(state.i18n.t('notFound.title'), state.i18n.t('notFound.body'));
    state.pendingSection = null;
    return;
  }

  updateNav(feature.id);

  if (feature.id === 'todo') {
    const token = state.renderToken;
    const key = dataKey(state.lang, state.region);
    const cached = getUsableWorldstateCache(key);
    let page;
    const refreshTodoModel = async () => {
      const applyWorldstate = (raw, meta) => {
        if (token !== state.renderToken || state.page !== page) return null;
        const model = buildWorldstateModel(raw, new Date(), {
          arbitrationSchedule: state.arbitration,
        }, state.region);
        state.data.set(key, { model, meta, fetchedAt: Date.now() });
        return { model, meta };
      };
      const hasModel = Boolean(getUsableWorldstateCache(key)?.model);
      const { raw, meta } = await loadWorldstate(state.lang, {
        region: state.region,
        onStatic: hasModel
          ? undefined
          : (result) => {
            const applied = applyWorldstate(result.raw, result.meta);
            if (applied) page.update({ ...applied, error: null });
          },
      });
      const applied = applyWorldstate(raw, meta);
      if (!applied) throw new Error('Todo page is no longer active');
      return applied;
    };
    page = createTodoPage({
      i18n: state.i18n,
      loc: state.loc,
      model: cached?.model || null,
      meta: cached?.meta || null,
      error: cached?.model ? null : (cached?.error || null),
      onRefresh: refreshTodoModel,
    });
    state.page = page;
    setRouteView(page.node, { focus: false });
    setDocumentMeta(state.i18n.t('todo.title'), state.i18n.t('feature.todo.desc'));
    state.pendingSection = null;
    if (cached?.model) {
      if (options.focus !== false) focusMain();
      return;
    }
    refreshTodoModel().then(({ model, meta }) => {
      if (token !== state.renderToken || state.page !== page) return;
      page.update({ model, meta, error: null });
      if (options.focus !== false) focusMain();
    }).catch((error) => {
      if (token !== state.renderToken || state.page !== page) return;
      const message = error?.code === STATIC_WORLDSTATE_STALE_CODE
        ? state.i18n.t('common.snapshotExpired')
        : (error?.message || 'Network error');
      page.update({ error: message });
    });
    return;
  }

  if (feature.id === 'arbitration') {
    const token = state.renderToken;
    const page = createArbitrationPage({
      i18n: state.i18n,
      loc: state.loc,
      schedule: state.arbitration,
    });
    state.page = page;
    setRouteView(page.node, { focus: false });
    setDocumentMeta(state.i18n.t('arbitration.title'), state.i18n.t('feature.arbitration.desc'));
    state.pendingSection = null;
    if (state.arbitration) {
      if (options.focus !== false) focusMain();
      return;
    }
    loadArbitrationData().then((schedule) => {
      if (token !== state.renderToken || state.page !== page) return;
      page.update(schedule ? { schedule } : { error: 'arbitration_schedule_unavailable' });
      if (options.focus !== false) focusMain();
    });
    return;
  }

  if (feature.id === 'riven') {
    const page = createRivenPage({ i18n: state.i18n });
    state.page = page;
    setRouteView(page.node);
    setDocumentMeta(state.i18n.t('riven.title'), state.i18n.t('feature.riven.desc'));
    state.pendingSection = null;
    return;
  }

  if (feature.id === 'glyphs') {
    const page = createGlyphsPage({ i18n: state.i18n, lang: state.lang });
    state.page = page;
    setRouteView(page.node);
    setDocumentMeta(state.i18n.t('glyphs.title'), state.i18n.t('feature.glyphs.desc'));
    state.pendingSection = null;
    return;
  }

  if (feature.id === 'drops') {
    const page = createDropsPage({ i18n: state.i18n, lang: state.lang });
    state.page = page;
    setRouteView(page.node, { focus: options.focus !== false });
    setDocumentMeta(state.i18n.t('drops.title'), state.i18n.t('feature.drops.desc'));
    state.pendingSection = null;
    return;
  }

  if (feature.id === 'kim') {
    const page = createKimPage({ i18n: state.i18n, lang: state.lang });
    state.page = page;
    setRouteView(page.node);
    setDocumentMeta(state.i18n.t('kim.title'), state.i18n.t('feature.kim.desc'));
    state.pendingSection = null;
    return;
  }

  if (feature.id === 'palette') {
    const page = createPalettePage({ i18n: state.i18n, lang: state.lang });
    state.page = page;
    setRouteView(page.node);
    setDocumentMeta(state.i18n.t('palette.title'), state.i18n.t('feature.palette.desc'));
    state.pendingSection = null;
    return;
  }

  if (feature.id !== 'live') {
    const node = renderPlaceholder({ i18n: state.i18n, feature });
    setRouteView(node);
    setDocumentMeta(state.i18n.t(`feature.${feature.id}.name`), state.i18n.t(`feature.${feature.id}.desc`));
    state.pendingSection = null;
    return;
  }

  const cached = getUsableWorldstateCache(dataKey(state.lang, state.region));
  const hasModel = Boolean(cached?.model);
  state.pendingSection = preserveScroll ? null : (route.section || null);
  const page = createLivePage({
    i18n: state.i18n,
    loc: state.loc,
    model: cached?.model || null,
    meta: cached?.meta || null,
    error: cached?.error || null,
    region: state.region,
    onRefresh: () => refreshLive(true),
    onRegionChange: (region) => setRegion(region),
  });
  state.page = page;
  setRouteView(page.node, { focus: false });
  if (!hasModel) {
    refreshLive(false, token);
  } else {
    if (state.pendingSection) {
      requestAnimationFrame(() => {
        scrollToSection(state.pendingSection);
        state.pendingSection = null;
      });
    }
  }
  setDocumentMeta(state.i18n.t('live.title'), state.i18n.t('feature.live.desc'));
  if (options.focus !== false) focusMain();
}

async function fetchJson(url, timeoutMs = FETCH_TIMEOUT_MS) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.status = response.status;
    error.retryAfter = response.headers.get('retry-after') || '';
    throw error;
  }
  return await response.json();
}

async function fetchText(url, timeoutMs = FETCH_TIMEOUT_MS) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
    headers: { Accept: 'text/plain' },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.text();
}

function applyArbitrationBundle(bundle) {
  state.arbitration = {
    entries: parseArbitrationCsv(bundle.schedule || ''),
    nodes: bundle.nodes || {},
    nodeMeta: bundle.nodeMeta || {},
  };
  return state.arbitration;
}

function refreshModelsWithArbitration(schedule) {
  for (const [key, raw] of state.raw.entries()) {
    const existing = getUsableWorldstateCache(key);
    if (!existing?.model) continue;
    try {
      const model = buildWorldstateModel(
        raw,
        new Date(),
        { arbitrationSchedule: schedule },
        existing.meta?.region || state.region,
      );
      state.data.set(key, { ...existing, model });
    } catch (error) {
      console.warn('Could not apply refreshed arbitration schedule:', error);
    }
  }
}

async function loadArbitrationData() {
  if (state.arbitration) return state.arbitration;
  const embedded = globalThis.__WF_NEXUS_EMBEDDED__;
  if (embedded?.arbitration?.csv) {
    state.arbitration = {
      entries: parseArbitrationCsv(embedded.arbitration.csv),
      nodes: embedded.arbitration.nodes || {},
      nodeMeta: embedded.arbitration.nodeMeta || {},
    };
    return state.arbitration;
  }

  try {
    const bundle = await loadVersionedJson({
      cacheKey: 'arbitration',
      dataPath: './data/arbitration.json',
      versionsKey: 'arbitration',
      onUpdate: (nextBundle) => {
        const schedule = applyArbitrationBundle(nextBundle);
        refreshModelsWithArbitration(schedule);
        requestSoftRerender(['live', 'todo', 'arbitration']);
      },
    });
    return applyArbitrationBundle(bundle);
  } catch (error) {
    console.warn('Could not load arbitration schedule:', error);
    return null;
  }
}

function externalApiBase() {
  const value = document.querySelector('meta[name="wf-nexus-api"]')?.content?.trim();
  if (!value) return null;
  return new URL(value, document.baseURI);
}

function assertFreshStaticWorldstate(result) {
  const freshness = getStaticWorldstateFreshness(result.meta, result.raw);
  if (freshness.fresh) return result;
  const error = new Error('Static worldstate snapshot is stale');
  error.code = STATIC_WORLDSTATE_STALE_CODE;
  error.ageMs = freshness.ageMs;
  throw error;
}

function isStaticWorldstateCacheFresh(entry, now = Date.now()) {
  if (!entry?.meta?.static) return true;
  return getStaticWorldstateFreshness(entry.meta, null, now).fresh;
}

function getUsableWorldstateCache(key, now = Date.now()) {
  const entry = state.data.get(key);
  if (!entry) return null;
  return isStaticWorldstateCacheFresh(entry, now) ? entry : null;
}

function purgeExpiredStaticWorldstate(now = Date.now()) {
  for (const [key, entry] of state.data) {
    if (!entry?.meta?.static || isStaticWorldstateCacheFresh(entry, now)) continue;
    state.data.delete(key);
    state.raw.delete(key);
  }
}

function expireStaleStaticWorldstateView(now = Date.now()) {
  const route = parseHash().page;
  const key = dataKey(state.lang, state.region);
  const cached = state.data.get(key);
  const expiredCurrent = (route === 'live' || route === 'todo')
    && Boolean(cached?.meta?.static)
    && !isStaticWorldstateCacheFresh(cached, now);
  purgeExpiredStaticWorldstate(now);
  if (!expiredCurrent) return;
  if (!state.page) return;
  if (route === 'live') {
    state.page.update?.({ model: null, meta: null, error: null, loading: true });
    if (!state.loading) refreshLive(false);
  } else {
    renderRoute({ focus: false });
  }
}

async function readStaticWorldstate(lang, region) {
  const payload = await fetchJson(new URL(
    `data/${region === 'cn' ? 'worldstate-cn.json' : 'worldstate.json'}`,
    document.baseURI,
  ));
  if (!payload || !payload.data) throw new Error('Malformed static worldstate snapshot');
  return assertFreshStaticWorldstate({
    raw: payload.data,
    meta: {
      ...(payload.meta || {}),
      lang,
      region,
      stale: false,
      static: true,
    },
  });
}

async function loadWorldstate(lang, { fresh = false, region = 'global', onStatic = null } = {}) {
  const embedded = globalThis.__WF_NEXUS_EMBEDDED__;
  const staticMode = document.querySelector('meta[name="wf-nexus-mode"]')?.content === 'static'
    || Boolean(embedded);
  const embeddedSnapshot = embedded?.snapshots?.[region]
    || (region === 'global' ? embedded?.snapshot : null);
  if (embeddedSnapshot) {
    return assertFreshStaticWorldstate({
      raw: embeddedSnapshot.data,
      meta: {
        ...(embeddedSnapshot.meta || {}),
        lang,
        region,
        stale: false,
        static: true,
      },
    });
  }

  const desktop = globalThis.wfNexusDesktop;
  const apiBase = desktop ? null : externalApiBase();
  const hasLiveSource = typeof desktop?.fetchWorldstate === 'function'
    || Boolean(apiBase)
    || (!staticMode && !desktop);
  let staticResult = null;
  let staticError = null;
  let staticAttempted = false;
  const preloadStatic = async () => {
    staticAttempted = true;
    try {
      staticResult = await readStaticWorldstate(lang, region);
      return staticResult;
    } catch (error) {
      staticError = error;
      return null;
    }
  };

  if (onStatic && hasLiveSource) {
    const initial = await preloadStatic();
    if (initial) {
      try {
        onStatic(initial);
      } catch (error) {
        console.warn('Could not display static worldstate snapshot:', error);
      }
    }
  }

  let externalError = null;
  if (typeof desktop?.fetchWorldstate === 'function') {
    try {
      const payload = await desktop.fetchWorldstate({ lang, region, fresh });
      if (!payload || !payload.data) throw new Error('Malformed desktop worldstate response');
      if (region === 'cn' && payload.meta?.region !== 'cn') {
        throw new Error('Desktop API did not return China worldstate');
      }
      return {
        raw: payload.data,
        meta: {
          ...(payload.meta || {}),
          lang,
          region,
          static: false,
        },
      };
    } catch (error) {
      // The main process already tried Render and the official API. Falling
      // through to the bundled snapshot keeps the desktop app useful offline.
      externalError = error;
    }
  }
  if (apiBase) {
    try {
      const base = apiBase.href.endsWith('/') ? apiBase.href : `${apiBase.href}/`;
      const url = new URL('api/worldstate', base);
      url.searchParams.set('lang', lang);
      url.searchParams.set('region', region);
      if (fresh) url.searchParams.set('fresh', '1');
      const payload = await fetchJson(url, WORLDSTATE_API_TIMEOUT_MS);
      if (!payload || !payload.data) throw new Error('Malformed external worldstate response');
      if (region === 'cn' && payload.meta?.region !== 'cn') {
        throw new Error('External API did not return China worldstate');
      }
      return {
        raw: payload.data,
        meta: {
          ...(payload.meta || {}),
          lang,
          region,
          static: false,
        },
      };
    } catch (error) {
      externalError = error;
    }
  }

  let serverError = null;
  if (!staticMode && !desktop) {
    try {
      const url = new URL(`api/worldstate?lang=${encodeURIComponent(lang)}`, document.baseURI);
      url.searchParams.set('region', region);
      if (fresh) url.searchParams.set('fresh', '1');
      const payload = await fetchJson(url, WORLDSTATE_API_TIMEOUT_MS);
      if (!payload || !payload.data) throw new Error('Malformed worldstate response');
      return { raw: payload.data, meta: payload.meta || { lang, fetchedAt: new Date().toISOString() } };
    } catch (error) {
      serverError = error;
    }
  }

  // GitHub Pages is static and cannot proxy the official feed (the official
  // endpoint does not send CORS headers). Use the build-time official
  // snapshot generated by `npm run build:pages`.
  if (staticResult) {
    try {
      assertFreshStaticWorldstate(staticResult);
    } catch (error) {
      staticResult = null;
      staticError = error;
      staticAttempted = true;
    }
  }
  if (!staticResult && !staticAttempted) await preloadStatic();
  if (staticResult) {
    return {
      raw: staticResult.raw,
      meta: {
        ...staticResult.meta,
        serverStarting: !desktop && Boolean(externalError),
      },
    };
  }
  if (staticError?.code === STATIC_WORLDSTATE_STALE_CODE) throw staticError;
  throw externalError || serverError || staticError || new Error('Could not load worldstate');
}

function retryAfterMs(value) {
  if (!value) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 0;
}

async function refreshLive(manual = false, renderToken = state.renderToken) {
  if (state.loading) return;
  if (parseHash().page !== 'live') return;
  if (Date.now() < state.refreshBlockedUntil) return;
  if (manual) state.refreshBlockedUntil = Date.now() + 5_000;
  const lang = state.lang;
  const region = state.region;
  if (lang === 'zh' && !hasTerms(state.terms)) {
    const recovered = await recoverChineseTerms();
    if (renderToken !== state.renderToken || lang !== state.lang || region !== state.region) return;
    if (recovered) {
      state.refreshBlockedUntil = 0;
      renderRoute({ focus: false });
      return;
    }
  }
  state.loading = true;
  state.page?.setLoading(true);
  try {
    const cacheKey = dataKey(lang, region);
    const cached = getUsableWorldstateCache(cacheKey);
    const applyWorldstate = (result, loading) => {
      if (renderToken !== state.renderToken || lang !== state.lang || region !== state.region) return null;
      state.raw.set(cacheKey, result.raw);
      const model = buildWorldstateModel(result.raw, new Date(), {
        arbitrationSchedule: state.arbitration,
      }, region);
      state.data.set(cacheKey, { model, meta: result.meta, fetchedAt: Date.now() });
      state.page?.update({ model, meta: result.meta, error: null, loading });
      return { model, meta: result.meta };
    };
    const arbitrationPromise = state.arbitration ? null : loadArbitrationData();
    const { raw, meta } = await loadWorldstate(lang, {
      fresh: manual,
      region,
      onStatic: cached?.model
        ? undefined
        : (result) => {
          applyWorldstate(result, true);
        },
    });
    if (!applyWorldstate({ raw, meta }, false)) return;
    state.refreshFailures = 0;
    arbitrationPromise?.then((arbitrationSchedule) => {
      if (!arbitrationSchedule
        || renderToken !== state.renderToken
        || lang !== state.lang
        || region !== state.region) return;
      const latestRaw = state.raw.get(cacheKey);
      const latest = getUsableWorldstateCache(cacheKey);
      if (!latestRaw || !latest) return;
      const refreshed = buildWorldstateModel(latestRaw, new Date(), { arbitrationSchedule }, region);
      state.data.set(cacheKey, { ...latest, model: refreshed });
      state.page?.update({ model: refreshed });
    }).catch(() => {});
    if (state.pendingSection) {
      requestAnimationFrame(() => {
        scrollToSection(state.pendingSection);
        state.pendingSection = null;
      });
    }
  } catch (error) {
    if (renderToken !== state.renderToken) return;
    state.refreshFailures += 1;
    const retryAfter = retryAfterMs(error?.retryAfter);
    const backoff = Math.min(300_000, 15_000 * 2 ** Math.min(state.refreshFailures - 1, 5));
    state.refreshBlockedUntil = Date.now() + Math.max(retryAfter, backoff);
    const cacheKey = dataKey(lang, region);
    const previous = state.data.get(cacheKey);
    const previousStaticExpired = Boolean(previous?.meta?.static)
      && !isStaticWorldstateCacheFresh(previous, Date.now());
    const showSnapshotExpired = previousStaticExpired
      || (error?.code === STATIC_WORLDSTATE_STALE_CODE && !previous?.model);
    const message = showSnapshotExpired
      ? state.i18n.t('common.snapshotExpired')
      : (error?.message || 'Network error');
    if (previousStaticExpired) {
      state.data.delete(cacheKey);
      state.raw.delete(cacheKey);
    } else {
      state.data.set(cacheKey, { ...(previous || {}), error: message });
    }
    state.page?.update({
      ...(previousStaticExpired ? { model: null, meta: null } : {}),
      error: message,
      loading: false,
    });
  } finally {
    state.loading = false;
  }
}

function hasTerms(terms) {
  return Boolean(terms && typeof terms === 'object' && Object.keys(terms).length > 0);
}

async function loadChineseTerms() {
  const terms = await loadVersionedJson({
    cacheKey: 'terms',
    dataPath: './data/terms.zh.json',
    versionsKey: 'terms',
    onCacheMiss: showBootLoading,
    onUpdate: (nextTerms) => {
      if (!hasTerms(nextTerms)) return;
      state.terms = nextTerms;
      if (state.lang !== 'zh') return;
      state.loc = createLocalizer('zh', state.terms);
      requestSoftRerender(['live', 'todo', 'arbitration']);
    },
  });
  if (!hasTerms(terms)) throw new Error('Chinese terms were empty');
  state.terms = terms;
  return terms;
}

async function recoverChineseTerms() {
  try {
    await loadChineseTerms();
  } catch (error) {
    console.warn('Could not recover Chinese terms:', error);
  }
  if (!hasTerms(state.terms)) return false;
  state.loc = createLocalizer('zh', state.terms);
  return true;
}

async function ensureLocaleAndTerms(lang) {
  state.lang = normalizeLang(lang);
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  const messages = await loadLocale(state.lang);
  state.i18n = createI18n(state.lang, messages);

  if (state.lang === 'zh') {
    const embedded = globalThis.__WF_NEXUS_EMBEDDED__;
    if (!hasTerms(state.terms)) {
      if (hasTerms(embedded?.terms)) {
        state.terms = embedded.terms;
      } else {
        try {
          await loadChineseTerms();
        } catch (error) {
          console.warn('Could not load Chinese terms:', error);
          state.terms = state.terms || {};
        }
      }
    }
    state.loc = createLocalizer('zh', state.terms);
  } else {
    state.loc = createLocalizer('en', null);
  }
}

async function setLanguage(lang) {
  const next = normalizeLang(lang);
  if (next === state.lang) return;
  writeStorage(LANG_KEY, next);
  try {
    await ensureLocaleAndTerms(next);
    applyStaticTranslations();
    syncControls();
    renderNav();
    renderRoute({ focus: false });
  } catch (error) {
    console.error('Language switch failed:', error);
  }
}

function setRegion(region) {
  const next = normalizeRegion(region);
  if (next === state.region) return;
  writeStorage(REGION_KEY, next);
  state.region = next;
  state.refreshBlockedUntil = 0;
  state.refreshFailures = 0;
  renderRoute({ focus: false });
}

function parseHexInput(value) {
  const text = String(value ?? '').trim();
  return normalizeHexColor(text.startsWith('#') ? text : `#${text}`);
}

function readEffectiveColors() {
  const styles = getComputedStyle(document.documentElement);
  const colors = {};
  for (const variable of CUSTOM_COLOR_VARIABLES) {
    colors[variable] = normalizeHexColor(styles.getPropertyValue(variable));
  }
  return colors;
}

function colorDialogId(variable, suffix) {
  return `color-${variable.replace(/^--/, '')}-${suffix}`;
}

function renderColorDialog() {
  if (!colorDialog || !state.i18n) return;
  const i18n = state.i18n;
  const effective = readEffectiveColors();
  const contrastHost = el('div', { class: 'color-contrast', attrs: { role: 'status' } });
  let contrastSignature = null;
  const updateContrast = () => {
    const warnings = contrastWarnings(readEffectiveColors());
    const signature = warnings
      .map((warning) => `${warning.foreground}:${warning.background}:${warning.ratio.toFixed(2)}`)
      .join('|');
    if (signature === contrastSignature) return;
    contrastSignature = signature;
    contrastHost.classList.toggle('is-warning', warnings.length > 0);
    contrastHost.classList.toggle('is-ok', warnings.length === 0);
    if (!warnings.length) {
      contrastHost.replaceChildren(el('p', {
        class: 'color-contrast__message',
        text: i18n.t('colors.contrastOk', { minimum: MIN_CONTRAST_RATIO.toFixed(1) }),
      }));
      return;
    }
    contrastHost.replaceChildren(
      el('h3', { class: 'color-contrast__title', text: i18n.t('colors.contrastTitle') }),
      el('p', {
        class: 'color-contrast__note',
        text: i18n.t('colors.contrastNote', { minimum: MIN_CONTRAST_RATIO.toFixed(1) }),
      }),
      el('ul', { class: 'color-contrast__list' },
        ...warnings.map((warning) => el('li', {
          text: i18n.t('colors.contrastPair', {
            foreground: i18n.t(CUSTOM_COLOR_LABELS[warning.foreground]),
            background: i18n.t(CUSTOM_COLOR_LABELS[warning.background]),
            ratio: warning.ratio.toFixed(2),
          }),
        })),
      ),
    );
  };

  const applyColor = (variable, color) => {
    if (!color || state.customColors[variable] === color) return;
    persistCustomColorState({ ...state.customColors, [variable]: color });
    updateContrast();
  };

  const createColorField = (variable) => {
    const label = i18n.t(CUSTOM_COLOR_LABELS[variable]);
    const initial = normalizeHexColor(effective[variable]) || '#000000';
    const picker = el('input', {
      type: 'color',
      class: 'color-field__picker',
      id: colorDialogId(variable, 'picker'),
      value: initial,
      dataset: { colorVariable: variable },
      attrs: {
        'aria-label': i18n.t('colors.pickerFor', { name: label }),
        'aria-describedby': colorDialogId(variable, 'error'),
      },
    });
    const hex = el('input', {
      type: 'text',
      class: 'color-field__hex',
      id: colorDialogId(variable, 'hex'),
      value: initial,
      dataset: { colorVariable: variable },
      attrs: {
        'aria-label': i18n.t('colors.hexFor', { name: label }),
        'aria-describedby': colorDialogId(variable, 'error'),
        spellcheck: 'false',
        autocomplete: 'off',
        maxlength: '7',
        placeholder: '#69d5d0',
      },
    });
    const error = el('span', {
      class: 'color-field__error',
      id: colorDialogId(variable, 'error'),
      text: i18n.t('colors.invalidHex'),
      hidden: true,
    });
    const clearError = () => {
      hex.removeAttribute('aria-invalid');
      error.hidden = true;
    };
    const showError = () => {
      hex.setAttribute('aria-invalid', 'true');
      error.hidden = false;
    };
    const commit = (color) => {
      if (!color) return;
      picker.value = color;
      hex.value = color;
      clearError();
      applyColor(variable, color);
    };
    picker.addEventListener('input', () => {
      const color = normalizeHexColor(picker.value);
      if (color) commit(color);
    });
    hex.addEventListener('input', () => {
      const color = parseHexInput(hex.value);
      if (color) commit(color);
    });
    hex.addEventListener('change', () => {
      const color = parseHexInput(hex.value);
      if (color) commit(color);
      else showError();
    });
    return el('div', { class: 'color-field' },
      el('div', { class: 'color-field__label' },
        el('span', { class: 'color-field__name', text: label }),
        el('code', { class: 'color-field__var', text: variable }),
      ),
      el('div', { class: 'color-field__controls' }, picker, hex),
      error,
    );
  };

  const renderColorGroup = (group, headingTag = 'h3') => el('section', {
    class: 'color-dialog__group',
  },
    el(headingTag, {
      class: 'color-dialog__group-title',
      text: i18n.t(group.labelKey),
    }),
    el('div', { class: 'color-grid' },
      ...group.variables.map((variable) => createColorField(variable)),
    ),
  );

  const closeButton = el('button', {
    type: 'button',
    class: 'color-dialog__close',
    attrs: { 'aria-label': i18n.t('colors.close') },
  }, icon('close', 'icon'));
  closeButton.addEventListener('click', () => colorDialog.close());

  const autoInput = el('input', {
    type: 'checkbox',
    id: 'color-auto-advanced',
    class: 'color-auto__input',
    checked: state.autoAdvanced,
    attrs: {
      role: 'switch',
      'aria-describedby': 'color-auto-hint',
    },
  });
  autoInput.addEventListener('change', () => {
    setCustomColorAuto(autoInput.checked);
    renderColorDialog();
    colorDialog.querySelector('#color-auto-advanced')?.focus({ preventScroll: true });
  });
  const autoControl = el('label', {
    class: 'color-auto__control',
    attrs: { for: 'color-auto-advanced' },
  },
    autoInput,
    el('span', { class: 'color-auto__switch', attrs: { 'aria-hidden': 'true' } }),
    el('span', { class: 'color-auto__label', text: i18n.t('colors.autoAdvanced') }),
  );
  const advanced = el('section', { class: 'color-advanced' },
    el('div', { class: 'color-auto' },
      el('div', { class: 'color-auto__copy' },
        el('h3', {
          class: 'color-dialog__group-title',
          text: i18n.t('colors.advanced'),
        }),
        el('p', {
          class: 'color-auto__hint',
          id: 'color-auto-hint',
          text: i18n.t('colors.autoAdvancedHint'),
        }),
      ),
      autoControl,
    ),
    state.autoAdvanced
      ? null
      : el('div', { class: 'color-advanced__content' },
          ...CUSTOM_COLOR_GROUPS.slice(1).map((group) => renderColorGroup(group, 'h4')),
        ),
  );

  const restoreButton = el('button', {
    type: 'button',
    class: 'button button--ghost',
    text: i18n.t('colors.restore'),
  });
  restoreButton.addEventListener('click', () => {
    persistCustomColorState({});
    renderColorDialog();
    colorDialog.querySelector('input[type="color"]')?.focus({ preventScroll: true });
  });
  const doneButton = el('button', {
    type: 'button',
    class: 'button button--primary',
    text: i18n.t('colors.done'),
  });
  doneButton.addEventListener('click', () => colorDialog.close());

  colorDialog.replaceChildren(
    el('div', { class: 'color-dialog__layout' },
      el('div', { class: 'color-dialog__head' },
        el('div', { class: 'color-dialog__heading' },
          el('div', { class: 'color-dialog__title' },
            icon('colors', 'icon'),
            el('h2', { id: 'color-dialog-title', text: i18n.t('colors.title') }),
          ),
          el('p', {
            class: 'color-dialog__description',
            id: 'color-dialog-description',
            text: i18n.t('colors.description'),
          }),
        ),
        closeButton,
      ),
      el('div', { class: 'color-dialog__body' },
        contrastHost,
        renderColorGroup(CUSTOM_COLOR_GROUPS[0]),
        advanced,
      ),
      el('div', { class: 'color-dialog__footer' },
        restoreButton,
        doneButton,
      ),
    ),
  );
  updateContrast();
}

function setupColorControls() {
  if (!colorCustomizeButton) return;
  if (!colorCustomizeButton.querySelector('.icon')) {
    colorCustomizeButton.prepend(icon('colors', 'icon'));
  }
  colorCustomizeButton.setAttribute('aria-expanded', 'false');
  colorCustomizeButton.addEventListener('click', () => {
    if (isGreenScreenActive()) return;
    if (!colorDialog) {
      colorDialog = el('dialog', {
        id: 'color-dialog',
        class: 'color-dialog',
        attrs: {
          'aria-labelledby': 'color-dialog-title',
          'aria-describedby': 'color-dialog-description',
        },
      });
      colorDialog.addEventListener('close', () => {
        colorCustomizeButton.setAttribute('aria-expanded', 'false');
      });
      colorDialog.addEventListener('click', (event) => {
        if (event.target === colorDialog) colorDialog.close();
      });
      document.body.append(colorDialog);
    }
    if (colorDialog.open) return;
    renderColorDialog();
    colorDialog.showModal();
    colorCustomizeButton.setAttribute('aria-expanded', 'true');
    colorDialog.querySelector('input[type="color"]')?.focus({ preventScroll: true });
  });
  window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change', () => {
    if (currentTheme() !== 'auto') return;
    applyCustomColorState();
    if (colorDialog?.open) renderColorDialog();
  });
  syncCustomColorButton();
}

function setupControls() {
  languageSwitch?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-lang]');
    if (button) setLanguage(button.dataset.lang);
  });
  themeSwitch?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-theme]');
    if (button) applyTheme(button.dataset.theme);
  });
  syncControls();
}

function updateCountdowns() {
  if (!state.i18n) return;
  const now = Date.now();
  expireStaleStaticWorldstateView(now);
  for (const node of document.querySelectorAll('[data-expiry]')) {
    const end = Date.parse(node.dataset.expiry);
    if (!Number.isFinite(end)) continue;
    const remaining = end - now;
    node.textContent = state.i18n.formatCountdown(remaining);
    node.classList.toggle('is-ended', remaining <= 0);
  }

  const hasEndedCycle = [...document.querySelectorAll('#cycles [data-expiry]')]
    .some((node) => {
      const end = Date.parse(node.dataset.expiry);
      return Number.isFinite(end) && end <= now;
    });
  if (!hasEndedCycle || parseHash().page !== 'live' || document.visibilityState !== 'visible') return;

  const cached = getUsableWorldstateCache(dataKey(state.lang, state.region));
  if (!cached || cached.meta?.static) return;
  if (now < state.expiryRefreshAfter) return;

  state.expiryRefreshAfter = now + 30_000;
  window.setTimeout(() => refreshLive(false), 50);
}

function setupAutoHideHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lastY = window.scrollY;
  let frame = 0;
  let focusWithin = false;

  const show = () => header.classList.remove('is-hidden');
  const update = () => {
    frame = 0;
    if (reducedMotion.matches || focusWithin) {
      show();
      lastY = window.scrollY;
      return;
    }
    const y = Math.max(0, window.scrollY);
    const delta = y - lastY;
    if (y <= 4 || delta < -6) {
      show();
    } else if (delta > 6 && y > header.offsetHeight) {
      header.classList.add('is-hidden');
    }
    lastY = y;
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('hashchange', show);
  header.addEventListener('focusin', () => {
    focusWithin = true;
    show();
  });
  header.addEventListener('focusout', (event) => {
    if (!header.contains(event.relatedTarget)) focusWithin = false;
  });
  document.addEventListener('visibilitychange', show);
  if (typeof reducedMotion.addEventListener === 'function') {
    reducedMotion.addEventListener('change', show);
  } else {
    reducedMotion.addListener(show);
  }
}

function setupAutoRefresh() {
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (parseHash().page !== 'live') return;
    const cached = getUsableWorldstateCache(dataKey(state.lang, state.region));
    const refreshAfter = cached?.meta?.static ? 5 * 60_000 : REFRESH_MS;
    if (cached && Date.now() - cached.fetchedAt < refreshAfter) return;
    refreshLive(false);
  }, 15_000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (parseHash().page !== 'live') return;
    const cached = getUsableWorldstateCache(dataKey(state.lang, state.region));
    const refreshAfter = cached?.meta?.static ? 5 * 60_000 : REFRESH_MS;
    if (!cached || Date.now() - cached.fetchedAt >= refreshAfter) refreshLive(false);
  });
}

function setupServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (!/^https?:$/.test(window.location.protocol)) return;
  if (window.location.hostname !== 'localhost'
    && window.location.hostname !== '127.0.0.1'
    && window.location.protocol !== 'https:') return;

  let updateBanner = null;
  let updateDismissed = false;
  let updateRequested = false;
  let registration = null;
  let lastUpdateCheck = 0;

  const showUpdatePrompt = (workerRegistration) => {
    if (updateDismissed || !workerRegistration?.waiting || !navigator.serviceWorker.controller) {
      return;
    }
    if (updateBanner && !updateBanner.hidden) return;

    const updateButton = el('button', {
      class: 'button button--primary',
      type: 'button',
      text: state.i18n.t('pwa.updateNow'),
    });
    const laterButton = el('button', {
      class: 'button button--ghost',
      type: 'button',
      text: state.i18n.t('pwa.updateLater'),
    });

    updateBanner = el('section', {
      class: 'update-banner',
      attrs: {
        role: 'region',
        'aria-label': state.i18n.t('pwa.updateRegion'),
      },
    },
      el('div', {
        class: 'update-banner__copy',
        attrs: { role: 'status', 'aria-live': 'polite' },
      },
        el('strong', { text: state.i18n.t('pwa.updateTitle') }),
        el('p', { text: state.i18n.t('pwa.updateDescription') }),
      ),
      el('div', { class: 'update-banner__actions' }, updateButton, laterButton),
    );

    updateButton.addEventListener('click', () => {
      updateRequested = true;
      updateButton.disabled = true;
      updateButton.textContent = state.i18n.t('pwa.updating');
      workerRegistration.waiting?.postMessage({ type: 'SKIP_WAITING' });
    });
    laterButton.addEventListener('click', () => {
      updateDismissed = true;
      updateBanner.hidden = true;
    });

    document.body.append(updateBanner);
  };

  const watchWorker = (worker) => {
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') showUpdatePrompt(registration);
    });
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updateRequested) window.location.reload();
  });

  const register = async () => {
    try {
      registration = await navigator.serviceWorker.register(
        new URL('./sw.js', document.baseURI),
        { scope: './' },
      );
      registration.addEventListener('updatefound', () => {
        if (registration.installing) watchWorker(registration.installing);
      });
      if (registration.waiting) showUpdatePrompt(registration);
    } catch (error) {
      console.warn('Service worker registration failed:', error);
    }
  };

  const checkForUpdate = () => {
    if (!registration || document.visibilityState !== 'visible') return;
    if (Date.now() - lastUpdateCheck < 60_000) return;
    lastUpdateCheck = Date.now();
    registration.update().catch(() => {});
  };

  document.addEventListener('visibilitychange', checkForUpdate);
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

function setupStorageSync() {
  window.addEventListener('storage', (event) => {
    if (event.key === LANG_KEY && event.newValue && event.newValue !== state.lang) {
      setLanguage(event.newValue);
    }
    if (event.key === THEME_KEY) {
      applyTheme(event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : 'auto');
    }
    if (event.key === COLOR_KEY) {
      applyCustomColorState();
      if (colorDialog?.open) renderColorDialog();
    }
    if (event.key === CUSTOM_COLOR_AUTO_STORAGE_KEY) {
      applyCustomColorState();
      if (colorDialog?.open) renderColorDialog();
    }
  });
}

function refreshSteelPathViews() {
  const page = parseHash().page;
  if (page !== 'live' && page !== 'todo') return;
  state.page?.refreshDerived?.();
}

async function init() {
  initGreenScreenMode();
  subscribeGreenScreen((active) => {
    applyCurrentCustomColorOverrides();
    if (active && colorDialog?.open) colorDialog.close();
  });
  applyTheme(currentTheme());
  applyCustomColorState();
  state.lang = normalizeLang(readStorage(LANG_KEY) || detectLang());
  state.region = normalizeRegion(readStorage(REGION_KEY));
  await ensureLocaleAndTerms(state.lang);
  window.addEventListener(DROPS_UPDATED_EVENT, () => requestSoftRerender(['drops']));
  void loadSteelPathIncursions(() => refreshSteelPathViews())
    .then((data) => {
      if (data) refreshSteelPathViews();
    })
    .catch((error) => {
      console.warn('Could not prepare Steel Path incursion data:', error);
    });
  applyStaticTranslations();
  syncControls();
  renderNav();
  setupNavScrollHints();
  setupControls();
  setupColorControls();
  setupStorageSync();
  setupServiceWorker();
  setupAutoHideHeader();
  setupAutoRefresh();
  renderRoute({ focus: false });
  setInterval(updateCountdowns, 1000);
  window.addEventListener('hashchange', () => renderRoute());
}

init().catch((error) => {
  console.error('Warframe Nexus failed to start:', error);
  if (main) {
    const zh = /^zh/i.test(navigator.language || '');
    main.replaceChildren(el('div', { class: 'error-panel', attrs: { role: 'alert' } },
      icon('alert', 'icon'),
      el('div', {},
        el('h1', { text: zh ? 'Warframe 星际枢纽' : 'Warframe Nexus' }),
        el('p', {
          text: zh
            ? '应用未能启动。请检查浏览器控制台，然后刷新页面。'
            : 'The application did not start. Check the browser console and refresh the page.',
        }),
      ),
    ));
  }
});
