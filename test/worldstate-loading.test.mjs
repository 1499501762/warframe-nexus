import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(ROOT, 'public/js/app.js'), 'utf8');

test('live worldstate APIs use the shorter timeout while static data keeps 25s', () => {
  assert.match(source, /const FETCH_TIMEOUT_MS = 25_000;/);
  assert.match(source, /const WORLDSTATE_API_TIMEOUT_MS = 8_000;/);
  assert.equal((source.match(/fetchJson\(url, WORLDSTATE_API_TIMEOUT_MS\)/g) || []).length, 2);

  const staticLoader = source.slice(
    source.indexOf('async function readStaticWorldstate'),
    source.indexOf('async function loadWorldstate'),
  );
  assert.match(staticLoader, /fetchJson\(new URL\(/);
  assert.doesNotMatch(staticLoader, /WORLDSTATE_API_TIMEOUT_MS/);
});

test('worldstate loading can render the static snapshot before requesting live data', () => {
  const loader = source.slice(
    source.indexOf('async function loadWorldstate'),
    source.indexOf('function retryAfterMs'),
  );
  const staticCallback = loader.indexOf('onStatic(initial)');
  assert.ok(staticCallback > 0);
  assert.ok(staticCallback < loader.indexOf('desktop.fetchWorldstate({'));
  assert.ok(staticCallback < loader.indexOf('fetchJson(url, WORLDSTATE_API_TIMEOUT_MS)'));
  assert.match(loader, /if \(onStatic && hasLiveSource\)/);
});

test('initial live and todo loads request a static-first render only without a cached model', () => {
  assert.match(source, /onStatic: cached\?\.model\s*\? undefined/);
  assert.match(source, /const hasModel = Boolean\(getUsableWorldstateCache\(key\)\?\.model\);/);
  assert.match(source, /onStatic: hasModel\s*\? undefined/);
});

test('static worldstate snapshots are checked for freshness before display and while cached', () => {
  assert.match(source, /import \{ getStaticWorldstateFreshness \} from '\.\/worldstate-freshness\.js';/);
  const staticLoader = source.slice(
    source.indexOf('async function readStaticWorldstate'),
    source.indexOf('async function loadWorldstate'),
  );
  assert.match(staticLoader, /assertFreshStaticWorldstate\(/);
  assert.match(source, /expireStaleStaticWorldstateView\(now\);/);
  assert.match(source, /error\?\.code === STATIC_WORLDSTATE_STALE_CODE && !previous\?\.model/);
});
