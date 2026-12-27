import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_GREEN_SCREEN_CONFIG,
  GREEN_SCREEN_MODE_KEY,
  greenScreenModuleAllowed,
  initGreenScreenMode,
  isGreenScreenActive,
  isGreenScreenQuery,
  normalizeGreenScreenConfig,
  setGreenScreenActive,
} from '../public/js/green-screen.js';

const indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const stylesCss = readFileSync(new URL('../public/assets/css/styles.css', import.meta.url), 'utf8');

test('green-screen URL mode only accepts bg=green', () => {
  assert.equal(isGreenScreenQuery('?bg=green'), true);
  assert.equal(isGreenScreenQuery('?bg=GREEN&foo=1'), true);
  assert.equal(isGreenScreenQuery('?bg=blue'), false);
  assert.equal(isGreenScreenQuery('?foo=green'), false);
  assert.equal(isGreenScreenQuery(''), false);
});

test('green-screen module selection is validated and deduplicated', () => {
  assert.deepEqual(normalizeGreenScreenConfig({
    onlySelected: true,
    modules: ['alerts', 'alerts', 'missing', 42, 'cycles'],
  }, ['alerts', 'cycles', 'events']), {
    onlySelected: true,
    modules: ['alerts', 'cycles'],
  });
  assert.deepEqual(normalizeGreenScreenConfig('not json', ['alerts']), {
    ...DEFAULT_GREEN_SCREEN_CONFIG,
    modules: [],
  });
});

test('the pre-paint boot script enters green mode before applying custom colors', () => {
  assert.ok(indexHtml.includes("get('bg')"));
  assert.ok(indexHtml.includes(`'${GREEN_SCREEN_MODE_KEY}'`));
  assert.ok(indexHtml.includes(`localStorage.getItem('${GREEN_SCREEN_MODE_KEY}') === 'on'`));
  assert.ok(indexHtml.includes("classList.add('green-screen')"));
  assert.ok(indexHtml.includes('if (!greenScreenRequested)'));
});

test('green-screen panels keep their theme border and rounded corners without shadows', () => {
  const greenStyles = stylesCss.slice(stylesCss.indexOf('/* Green-screen / OBS display mode. */'));
  const panelRule = greenStyles.match(/\.green-screen \.panel\s*\{([^}]*)\}/)?.[1] || '';
  assert.doesNotMatch(greenStyles, /--radius(?:-sm|-lg)?:\s*0\b/);
  assert.doesNotMatch(greenStyles, /\.green-screen \.panel\s*\{[^}]*border-radius:\s*0/);
  assert.doesNotMatch(panelRule, /\bborder(?:-width|-style|-color)?\s*:/);
  assert.match(panelRule, /box-shadow:\s*none !important;/);
  assert.match(
    greenStyles,
    /\.green-screen \.module\.has-custom-height\.has-overflow\.is-paged > \.module-scrollbar\s*\{[^}]*visibility:\s*visible;/,
  );
});

test('module selection only filters while green-screen mode is active', () => {
  const selected = { onlySelected: true, modules: ['alerts'] };
  assert.equal(greenScreenModuleAllowed('alerts', true, selected), true);
  assert.equal(greenScreenModuleAllowed('cycles', true, selected), false);
  assert.equal(greenScreenModuleAllowed('cycles', false, selected), true);
  assert.equal(greenScreenModuleAllowed('cycles', true, { onlySelected: false, modules: [] }), true);
});

test('green-screen mode restores and remembers its on/off state', () => {
  const storage = new Map();
  let clickListener = null;
  let dialogOpen = false;
  const previous = {
    localStorage: globalThis.localStorage,
    document: globalThis.document,
    window: globalThis.window,
  };
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  globalThis.document = {
    documentElement: {
      classList: {
        toggle() {},
      },
    },
    querySelector: () => (dialogOpen ? {} : null),
    addEventListener(type, listener) {
      if (type === 'click') clickListener = listener;
    },
  };
  globalThis.window = {
    location: { search: '' },
    addEventListener() {},
  };
  try {
    setGreenScreenActive(false);
    assert.equal(isGreenScreenActive(), false);
    setGreenScreenActive(true);
    assert.equal(storage.get(GREEN_SCREEN_MODE_KEY), 'on');
    setGreenScreenActive(false);
    assert.equal(storage.get(GREEN_SCREEN_MODE_KEY), 'off');

    storage.set(GREEN_SCREEN_MODE_KEY, 'on');
    assert.equal(initGreenScreenMode(''), true);
    assert.equal(isGreenScreenActive(), true);
    assert.equal(storage.get(GREEN_SCREEN_MODE_KEY), 'on');

    assert.equal(typeof clickListener, 'function');
    clickListener({ defaultPrevented: false, target: { closest: () => null } });
    assert.equal(isGreenScreenActive(), false);

    setGreenScreenActive(true);
    clickListener({ defaultPrevented: false, target: { closest: () => ({}) } });
    assert.equal(isGreenScreenActive(), true);

    dialogOpen = true;
    clickListener({ defaultPrevented: false, target: { closest: () => null } });
    assert.equal(isGreenScreenActive(), true);
  } finally {
    setGreenScreenActive(false);
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});
