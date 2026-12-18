import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const source = fs.readFileSync(
  new URL('../public/js/pages/riven.js', import.meta.url),
  'utf8',
);

test('Riven image handling does not reference the removed viewerOpen variable', () => {
  assert.equal(/\bviewerOpen\b/.test(source), false);
});
