import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_GREEN_SCREEN_CONFIG,
  greenScreenModuleAllowed,
  isGreenScreenQuery,
  normalizeGreenScreenConfig,
} from '../public/js/green-screen.js';

const indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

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
  assert.ok(indexHtml.includes("classList.add('green-screen')"));
  assert.ok(indexHtml.includes('if (!greenScreenRequested)'));
});

test('module selection only filters while green-screen mode is active', () => {
  const selected = { onlySelected: true, modules: ['alerts'] };
  assert.equal(greenScreenModuleAllowed('alerts', true, selected), true);
  assert.equal(greenScreenModuleAllowed('cycles', true, selected), false);
  assert.equal(greenScreenModuleAllowed('cycles', false, selected), true);
  assert.equal(greenScreenModuleAllowed('cycles', true, { onlySelected: false, modules: [] }), true);
});
