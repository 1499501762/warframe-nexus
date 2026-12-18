import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorldstateClient } from '../electron/worldstate-client.mjs';

const WORLDSTATE = { timestamp: '2026-12-18T00:00:00.000Z' };

function renderPayload(region = 'global') {
  return {
    data: WORLDSTATE,
    meta: { region, fetchedAt: '2026-12-18T00:00:00.000Z', cacheStatus: 'fresh' },
  };
}

test('desktop worldstate requests Render first and passes through its data', async () => {
  const calls = [];
  let officialCalls = 0;
  const client = createWorldstateClient({
    fetchImpl: async (url) => {
      calls.push(String(url));
      return new Response(JSON.stringify(renderPayload()), { status: 200 });
    },
    loadOfficial: async () => { officialCalls += 1; return { data: WORLDSTATE }; },
    renderApiBase: 'https://render.example/',
    renderTimeoutMs: 200,
  });
  const result = await client.fetchWorldstate({ lang: 'zh', region: 'global', fresh: true });
  assert.equal(calls.length, 1);
  assert.equal(officialCalls, 0);
  assert.equal(calls[0], 'https://render.example/api/worldstate?lang=zh&region=global&fresh=1');
  assert.equal(result.meta.source, 'render');
  assert.deepEqual(result.data, WORLDSTATE);
});

test('desktop worldstate falls back to the official loader after a Render error', async () => {
  const officialCalls = [];
  const client = createWorldstateClient({
    fetchImpl: async () => new Response('unavailable', { status: 503 }),
    loadOfficial: async ({ region }) => {
      officialCalls.push(region);
      return { data: WORLDSTATE, upstream: 'https://api.warframe.com/cdn/worldState.php' };
    },
    renderApiBase: 'https://render.example',
    renderTimeoutMs: 200,
  });
  const result = await client.fetchWorldstate({ lang: 'en', region: 'global' });
  assert.deepEqual(officialCalls, ['global']);
  assert.equal(result.meta.source, 'official-direct');
  assert.equal(result.meta.fallbackFromRender, true);
  assert.equal(result.meta.region, 'global');
  assert.deepEqual(result.data, WORLDSTATE);
});

test('desktop worldstate falls back when Render times out', async () => {
  let officialCalls = 0;
  const client = createWorldstateClient({
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      const guard = setTimeout(() => reject(new Error('mock timeout signal did not fire')), 1000);
      options.signal.addEventListener('abort', () => {
        clearTimeout(guard);
        reject(options.signal.reason);
      }, { once: true });
    }),
    loadOfficial: async () => { officialCalls += 1; return { data: WORLDSTATE }; },
    renderApiBase: 'https://render.example',
    renderTimeoutMs: 20,
  });
  const result = await client.fetchWorldstate({ lang: 'zh', region: 'global' });
  assert.equal(officialCalls, 1);
  assert.equal(result.meta.source, 'official-direct');
  assert.match(result.meta.fallbackReason, /timed out/);
});

test('desktop worldstate keeps CN region metadata and reports both failures', async () => {
  let regions = [];
  const client = createWorldstateClient({
    fetchImpl: async () => new Response(JSON.stringify(renderPayload('global')), { status: 200 }),
    loadOfficial: async ({ region }) => {
      regions.push(region);
      return { data: WORLDSTATE };
    },
    renderApiBase: 'https://render.example',
    renderTimeoutMs: 200,
  });
  const result = await client.fetchWorldstate({ region: 'cn' });
  assert.deepEqual(regions, ['cn']);
  assert.equal(result.meta.region, 'cn');
  assert.equal(result.meta.source, 'official-direct');

  const failed = createWorldstateClient({
    fetchImpl: async () => { throw new Error('offline'); },
    loadOfficial: async () => { throw new Error('official offline'); },
    renderApiBase: 'https://render.example',
    renderTimeoutMs: 200,
  });
  await assert.rejects(
    failed.fetchWorldstate({ region: 'global' }),
    /official API fallback failed: official offline/,
  );
});

test('desktop worldstate falls back when Render returns malformed data or the wrong region', async () => {
  for (const fetchResult of [
    { data: {}, meta: { region: 'global' } },
    { data: WORLDSTATE, meta: { region: 'cn' } },
  ]) {
    let officialCalls = 0;
    const client = createWorldstateClient({
      fetchImpl: async () => new Response(JSON.stringify(fetchResult), { status: 200 }),
      loadOfficial: async () => { officialCalls += 1; return { data: WORLDSTATE }; },
      renderApiBase: 'https://render.example',
      renderTimeoutMs: 200,
    });
    const result = await client.fetchWorldstate({ region: 'global' });
    assert.equal(officialCalls, 1);
    assert.equal(result.meta.source, 'official-direct');
  }
});

test('desktop official fallback serializes Date timestamps for IPC', async () => {
  const client = createWorldstateClient({
    fetchImpl: async () => new Response('unavailable', { status: 503 }),
    loadOfficial: async () => ({
      data: { timestamp: new Date('2026-12-18T00:00:00.000Z'), alerts: [] },
    }),
    renderApiBase: 'https://render.example',
    renderTimeoutMs: 200,
  });
  const result = await client.fetchWorldstate({ region: 'global' });
  assert.equal(typeof result.data.timestamp, 'string');
  assert.equal(result.data.timestamp, '2026-12-18T00:00:00.000Z');
  assert.equal(result.meta.source, 'official-direct');
});
