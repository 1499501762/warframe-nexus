import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  RequestStatsStore,
  normalizeStatsApi,
  normalizeStatsIp,
  normalizeStatsResource,
  normalizeStatsVersion,
  statsAuthorized,
} from '../src/request-stats.mjs';

const DAY1 = Date.UTC(2026, 11, 27, 2);
const DAY_MS = 24 * 60 * 60 * 1000;

test('request stats dimensions are normalized and bounded', () => {
  assert.equal(normalizeStatsApi('/api/worldstate'), '/api/worldstate');
  assert.equal(normalizeStatsApi('/api/weapon-stores'), '/api/weapon-stores');
  assert.equal(normalizeStatsApi('/api/health'), null);
  assert.equal(normalizeStatsApi('/api/scanner-probe'), '/api/*');
  assert.equal(normalizeStatsApi('/api/stats'), null);
  assert.equal(normalizeStatsApi('/assets/styles.css'), null);
  assert.equal(normalizeStatsIp('::ffff:203.0.113.9'), '203.0.113.9');
  assert.equal(normalizeStatsIp('203.0.113.9:54321'), '203.0.113.9');
  assert.equal(normalizeStatsIp('2001:db8::1'), '2001:db8::1');
  assert.equal(normalizeStatsIp('2001:db8::1%eth0'), '2001:db8::1');
  assert.equal(normalizeStatsIp('not-an-ip'), 'unknown');
  assert.equal(normalizeStatsVersion(undefined), 'unknown');
  assert.equal(normalizeStatsVersion(''), 'unknown');
  assert.equal(normalizeStatsVersion('1.3.5'), '1.3.5');
  assert.equal(normalizeStatsVersion('1.4.0-beta.1'), '1.4.0-beta.1');
  assert.equal(normalizeStatsVersion('<script>alert(1)</script>'), 'invalid');
  assert.equal(normalizeStatsResource('/api/health'), 'system:health');
  assert.equal(normalizeStatsResource('/api/stats'), null);
  assert.equal(normalizeStatsResource('/'), 'web:document');
  assert.equal(normalizeStatsResource('/sw.js'), 'web:sw.js');
  assert.equal(normalizeStatsResource('/js/app.js'), 'web:js');
  assert.equal(normalizeStatsResource('/assets/css/styles.css'), 'web:css');
  assert.equal(normalizeStatsResource('/data/versions.json'), 'web:data');
  assert.equal(normalizeStatsResource('/assets/icons/icon-192.png'), 'web:image');
  assert.equal(normalizeStatsResource('/robots.txt'), 'web:other');
});

test('request statistics endpoint accepts only the configured bearer token', () => {
  const request = (authorization) => ({ headers: { authorization } });
  assert.equal(statsAuthorized(request('Bearer correct-secret'), 'correct-secret'), true);
  assert.equal(statsAuthorized(request('bearer correct-secret'), 'correct-secret'), true);
  assert.equal(statsAuthorized(request('Bearer wrong-secret'), 'correct-secret'), false);
  assert.equal(statsAuthorized(request(''), 'correct-secret'), false);
  assert.equal(statsAuthorized(request('Bearer correct-secret'), ''), false);
});

test('request statistics aggregate by IP, API, version, date and combination', () => {
  const store = new RequestStatsStore({ now: () => DAY1 });
  store.record({ ip: '203.0.113.9', api: '/api/worldstate', version: '1.3.5', at: DAY1 });
  store.record({ ip: '203.0.113.9', api: '/api/worldstate', version: '1.3.5', at: DAY1 + 1000 });
  store.record({ ip: '198.51.100.4', api: '/api/weapon-stores', version: '1.3.4', at: DAY1 + 2000 });
  store.record({ ip: '::ffff:203.0.113.9', api: '/api/weapon-stores', version: '1.3.5', at: DAY1 + 3000 });
  store.record({ ip: '203.0.113.9', api: '/api/not-tracked', version: '1.3.5', at: DAY1 + 4000 });
  assert.equal(store.record({ ip: '203.0.113.9', api: '/api/stats', version: 'admin' }), null);

  const result = store.snapshot();
  assert.equal(result.timezone, 'UTC');
  assert.equal(result.requests, 5);
  assert.equal(result.apiRequests, 5);
  assert.equal(result.uniqueIps, 2);
  assert.equal(result.uniqueVersions, 2);
  assert.equal(result.combinationCount, 4);
  assert.deepEqual(result.byApi.find((item) => item.api === '/api/worldstate'), {
    api: '/api/worldstate',
    requests: 2,
    uniqueIps: 1,
  });
  assert.equal(result.byApi.find((item) => item.api === '/api/*').requests, 1);
  assert.equal(result.byVersion.find((item) => item.version === '1.3.5').requests, 4);
  assert.equal(result.byVersion.find((item) => item.version === '1.3.4').requests, 1);
  assert.equal(result.byIp.find((item) => item.ip === '203.0.113.9').requests, 4);
  assert.deepEqual(result.byIp.find((item) => item.ip === '203.0.113.9').versions, ['1.3.5']);
  assert.equal(result.byDate[0].date, '2026-12-27');
  assert.equal(result.byDate[0].requests, 5);
  assert.equal(result.combinations.find((item) => item.api === '/api/worldstate').count, 2);

  const filtered = store.snapshot({ version: '1.3.4', api: '/api/weapon-stores' });
  assert.equal(filtered.requests, 1);
  assert.equal(filtered.uniqueIps, 1);
  assert.equal(filtered.combinations[0].ip, '198.51.100.4');
  const limited = store.snapshot({ api: '/api/health', limit: 1 });
  assert.equal(limited.requests, 0);
  assert.deepEqual(limited.combinations, []);
});

test('request statistics include static and health traffic without mixing it into API totals', () => {
  const store = new RequestStatsStore({ now: () => DAY1 });
  store.record({ ip: '203.0.113.9', api: '/api/worldstate', version: '1.3.5' });
  store.record({ ip: '203.0.113.10', api: '/', version: 'unknown' });
  store.record({ ip: '203.0.113.10', api: '/js/app.js', version: 'unknown' });
  store.record({ ip: '10.0.0.5', api: '/api/health', version: 'unknown' });
  const result = store.snapshot();
  assert.equal(result.requests, 4);
  assert.equal(result.apiRequests, 1);
  assert.equal(result.uniqueApis, 1);
  assert.equal(result.uniqueResources, 4);
  assert.deepEqual(result.byApi, [{ api: '/api/worldstate', requests: 1, uniqueIps: 1 }]);
  assert.equal(result.byResource.find((item) => item.resource === 'system:health').requests, 1);
  assert.equal(result.byResource.find((item) => item.resource === 'web:js').requests, 1);
  assert.equal(result.byResource.find((item) => item.resource === 'web:document').requests, 1);
});

test('request statistics prune old days and persist a reloadable snapshot', async () => {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'wf-nexus-stats-'));
  const file = path.join(dir, 'nested', 'request-stats.json');
  const clock = { now: DAY1 };
  try {
    const store = new RequestStatsStore({
      filePath: file,
      retentionDays: 2,
      flushDelayMs: 10_000,
      now: () => clock.now,
    });
    store.record({ ip: '203.0.113.9', api: '/api/worldstate', version: '1.3.5' });
    store.record({ ip: '203.0.113.9', api: '/api/worldstate', version: '1.3.5' });
    await store.flush();
    assert.equal(fs.existsSync(file), true);

    const reloaded = new RequestStatsStore({ filePath: file, retentionDays: 2, now: () => clock.now });
    await reloaded.load();
    assert.equal(reloaded.snapshot().requests, 2);
    assert.equal(reloaded.snapshot().byIp[0].ip, '203.0.113.9');

    clock.now = DAY1 + 2 * DAY_MS;
    reloaded.record({ ip: '198.51.100.4', api: '/api/weapon-stores', version: '1.3.5' });
    assert.equal(reloaded.snapshot().requests, 1);
    await reloaded.close();

    const afterRestart = new RequestStatsStore({ filePath: file, retentionDays: 2, now: () => clock.now });
    await afterRestart.load();
    assert.equal(afterRestart.snapshot().requests, 1);
    assert.equal(afterRestart.snapshot().byApi[0].api, '/api/weapon-stores');
    await store.close();
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
});
