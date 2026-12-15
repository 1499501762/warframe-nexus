import assert from 'node:assert/strict';
import test from 'node:test';
import { computeTermsVersion } from '../scripts/terms-version.mjs';

test('terms version is content based and ignores metadata', () => {
  const terms = { strings: { earth: '地球' }, nodes: { earth: '地球' } };
  const first = computeTermsVersion({ meta: { generatedAt: 'first' }, ...terms });
  const second = computeTermsVersion({ meta: { generatedAt: 'second' }, ...terms });
  assert.equal(first, second);
  assert.equal(first.length, 16);
  assert.notEqual(first, computeTermsVersion({ ...terms, strings: { earth: '地面' } }));
});
