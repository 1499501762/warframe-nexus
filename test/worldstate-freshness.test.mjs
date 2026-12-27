import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STATIC_WORLDSTATE_MAX_AGE_MS,
  getStaticWorldstateFreshness,
  staticWorldstateSourceTimestamp,
} from '../public/js/worldstate-freshness.js';

const NOW = Date.parse('2026-12-26T00:30:00.000Z');

test('static worldstate snapshots are fresh only within the live refresh window', () => {
  assert.equal(STATIC_WORLDSTATE_MAX_AGE_MS, 5 * 60_000);
  const fresh = getStaticWorldstateFreshness(
    { fetchedAt: '2026-12-26T00:25:00.000Z' },
    null,
    NOW,
  );
  assert.equal(fresh.fresh, true);
  assert.equal(fresh.ageMs, STATIC_WORLDSTATE_MAX_AGE_MS);

  const stale = getStaticWorldstateFreshness(
    { fetchedAt: '2026-12-26T00:24:59.999Z' },
    null,
    NOW,
  );
  assert.equal(stale.fresh, false);
  assert.ok(stale.ageMs > STATIC_WORLDSTATE_MAX_AGE_MS);
});

test('static snapshot freshness uses the older of metadata and data timestamps', () => {
  const meta = { fetchedAt: '2026-12-26T00:29:00.000Z' };
  const data = { timestamp: '2026-12-26T00:20:00.000Z' };
  assert.equal(
    staticWorldstateSourceTimestamp(meta, data),
    Date.parse(data.timestamp),
  );
  assert.equal(getStaticWorldstateFreshness(meta, data, NOW).fresh, false);
});

test('static snapshots without a valid timestamp are not treated as fresh', () => {
  assert.equal(getStaticWorldstateFreshness({}, null, NOW).fresh, false);
  assert.equal(
    getStaticWorldstateFreshness({ fetchedAt: 'not-a-date' }, { timestamp: '' }, NOW).fresh,
    false,
  );
});
