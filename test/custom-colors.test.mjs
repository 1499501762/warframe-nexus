import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  applyCustomColorOverrides,
  CUSTOM_COLOR_VARIABLES,
  contrastRatio,
  contrastWarnings,
  normalizeHexColor,
  parseCustomColors,
  relativeLuminance,
} from '../public/js/custom-colors.js';

const indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

test('hex colors are normalized and malformed values are rejected', () => {
  assert.equal(normalizeHexColor(' #69D5D0 '), '#69d5d0');
  assert.equal(normalizeHexColor('#fff'), null);
  assert.equal(normalizeHexColor('red'), null);
  assert.equal(normalizeHexColor('url(javascript:alert(1))'), null);
  assert.equal(normalizeHexColor('#69d5d0; color: red'), null);
});

test('custom color parsing only keeps allowed variables with valid colors', () => {
  assert.deepEqual(parseCustomColors(JSON.stringify({
    '--accent': '#69D5D0',
    '--bg': '#101010',
    '--unknown': '#ffffff',
    '--surface': 'red; background: url(evil)',
    '--border': '#abcdef',
  })), {
    '--bg': '#101010',
    '--accent': '#69d5d0',
    '--border': '#abcdef',
  });
  assert.deepEqual(parseCustomColors('not json'), {});
  assert.deepEqual(parseCustomColors(null), {});
});

test('color overrides use CSSOM property setters and remove missing values', () => {
  const calls = [];
  const root = {
    style: {
      setProperty(name, value) {
        calls.push(['set', name, value]);
      },
      removeProperty(name) {
        calls.push(['remove', name]);
      },
    },
  };
  applyCustomColorOverrides(root, {
    '--accent': '#112233',
    '--bg': '#bad',
    '--text': 'not a color',
  });
  assert.deepEqual(calls, CUSTOM_COLOR_VARIABLES.map((variable) => (
    variable === '--accent'
      ? ['set', '--accent', '#112233']
      : ['remove', variable]
  )));
  assert.equal(JSON.stringify(calls).includes('not a color'), false);
  assert.equal(JSON.stringify(calls).includes(';'), false);
});

test('WCAG contrast helpers match known reference values', () => {
  assert.equal(relativeLuminance('#000000'), 0);
  assert.equal(relativeLuminance('#ffffff'), 1);
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#ffffff', '#000000'), 21);
  assert.equal(contrastRatio('#ffffff', '#ffffff'), 1);
  assert.equal(contrastRatio('not-a-color', '#ffffff'), null);
});

test('the pre-paint boot script knows every custom color variable', () => {
  for (const variable of CUSTOM_COLOR_VARIABLES) {
    assert.ok(indexHtml.includes(`'${variable}'`), `missing ${variable} from early color overrides`);
  }
  assert.ok(indexHtml.includes('wf-nexus-custom-colors'));
});

test('contrast warnings flag low contrast pairs without blocking defaults', () => {
  const low = contrastWarnings({
    '--bg': '#ffffff',
    '--bg-elevated': '#ffffff',
    '--surface': '#ffffff',
    '--text': '#cccccc',
    '--text-muted': '#dddddd',
    '--text-faint': '#eeeeee',
    '--accent': '#dddddd',
    '--accent-contrast': '#ffffff',
  });
  assert.ok(low.some((warning) => warning.foreground === '--text' && warning.background === '--bg'));
  assert.ok(low.some((warning) => warning.foreground === '--accent' && warning.background === '--surface'));
  assert.ok(low.every((warning) => warning.ratio < 4.5));

  assert.deepEqual(contrastWarnings({
    '--bg': '#f3f1ea',
    '--bg-elevated': '#fbfaf7',
    '--surface': '#ffffff',
    '--text': '#1c2429',
    '--text-muted': '#586269',
    '--text-faint': '#646d74',
    '--accent': '#0d6e72',
    '--accent-contrast': '#ffffff',
  }), []);
});
