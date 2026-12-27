import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  fetchRivenTradePresetPage,
  fetchRivenTradeText,
  OFFICIAL_RIVEN_TRADE_URL,
} from '../electron/riven-trade-client.mjs';
import { createWorldstateClient } from '../electron/worldstate-client.mjs';
import { fetchRivenTradeData } from '../public/js/riven-trade.js';

const SAMPLE = `[
  {
    itemType: 'Rifle Riven Mod',
    compatibility: null,
    rerolled: false,
    avg: 1,
    stddev: 0,
    min: 1,
    max: 1,
    pop: 1,
    median: 1
  }
]`;

test('desktop main process fetches the official weekly Riven payload', async () => {
  const calls = [];
  const result = await fetchRivenTradeText({
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(SAMPLE, {
        status: 200,
        headers: { 'Last-Modified': 'Mon, 14 Dec 2026 01:00:03 GMT' },
      });
    },
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, OFFICIAL_RIVEN_TRADE_URL);
  assert.equal(calls[0].options.cache, 'no-store');
  assert.equal(result.text, SAMPLE);
  assert.equal(result.updatedAt, '2026-12-14T01:00:03.000Z');
  assert.equal(result.source, OFFICIAL_RIVEN_TRADE_URL);
});

test('desktop main process requests server-presorted Riven pages from Render', async () => {
  const calls = [];
  const payload = {
    data: {
      rows: [],
      total: 130,
      presetId: 9,
      lang: 'zh',
      offset: 100,
      limit: 100,
    },
    meta: { cacheStatus: 'hit' },
  };
  const result = await fetchRivenTradePresetPage({
    preset: 9,
    lang: 'zh',
    offset: 100,
    limit: 100,
    renderApiBase: 'https://render.example',
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify(payload), { status: 200 });
    },
  });
  assert.equal(
    calls[0].url,
    'https://render.example/api/riven-trade?preset=9&lang=zh&offset=100&limit=100',
  );
  assert.equal(calls[0].options.cache, 'no-store');
  assert.equal(result.data.total, 130);
  assert.equal(result.meta.cacheStatus, 'hit');
});

test('desktop main process fetches weapon stores from the same Render service', async () => {
  const calls = [];
  const client = createWorldstateClient({
    renderApiBase: 'https://render.example',
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify({
        data: {
          tenet: { offers: [{ en: 'Tenet Ferrox', element: 'Heat', bonus: 31 }] },
          coda: { offers: [{ en: 'Coda Bubonico', element: 'Impact', bonus: 56.4 }] },
        },
        meta: { source: 'wiki.warframe.com', stale: false },
      }), { status: 200 });
    },
    loadOfficial: async () => { throw new Error('not used'); },
  });
  const payload = await client.fetchWeaponStores();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://render.example/api/weapon-stores');
  assert.equal(calls[0].options.cache, 'no-store');
  assert.equal(payload.data.coda.offers[0].en, 'Coda Bubonico');
});

test('desktop weapon stores fall back to the local service when Render times out', async () => {
  let localCalls = 0;
  let disposeCalls = 0;
  const localPayload = {
    data: {
      tenet: { offers: [{ en: 'Tenet Ferrox', element: 'Heat', bonus: 31 }] },
      coda: { offers: [{ en: 'Coda Bubonico', element: 'Impact', bonus: 56.4 }] },
    },
    meta: {
      source: 'vendor-rotation',
      sources: { tenet: 'vendor-rotation', coda: 'vendor-rotation' },
      stale: false,
    },
  };
  const client = createWorldstateClient({
    renderApiBase: 'https://render.example',
    renderTimeoutMs: 20,
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      const guard = setTimeout(() => reject(new Error('mock timeout signal did not fire')), 1000);
      options.signal.addEventListener('abort', () => {
        clearTimeout(guard);
        reject(options.signal.reason);
      }, { once: true });
    }),
    loadOfficial: async () => { throw new Error('not used'); },
    weaponStoreService: {
      getEnvelope: async () => {
        localCalls += 1;
        return localPayload;
      },
      dispose: () => { disposeCalls += 1; },
    },
  });

  const payload = await client.fetchWeaponStores();
  assert.equal(localCalls, 1);
  assert.deepEqual(payload.data, localPayload.data);
  assert.equal(payload.meta.source, 'vendor-rotation');
  assert.equal(payload.meta.desktopSource, 'local');
  assert.equal(payload.meta.fallbackFromRender, true);
  assert.match(payload.meta.fallbackReason, /timed out after 20ms/);

  client.dispose();
  assert.equal(disposeCalls, 1);
});

test('desktop weapon stores fall back to the local service after a Render error', async () => {
  let localCalls = 0;
  const client = createWorldstateClient({
    renderApiBase: 'https://render.example',
    fetchImpl: async () => new Response('unavailable', { status: 503 }),
    loadOfficial: async () => { throw new Error('not used'); },
    weaponStoreService: {
      getEnvelope: async () => {
        localCalls += 1;
        return {
          data: {
            tenet: { offers: [{ en: 'Tenet Ferrox', element: 'Heat', bonus: 31 }] },
            coda: { offers: [{ en: 'Coda Bubonico', element: 'Impact', bonus: 56.4 }] },
          },
          meta: { source: 'vendor-rotation' },
        };
      },
      dispose: () => {},
    },
  });

  const payload = await client.fetchWeaponStores();
  assert.equal(localCalls, 1);
  assert.equal(payload.meta.desktopSource, 'local');
  assert.match(payload.meta.fallbackReason, /HTTP 503/);
});

test('desktop main process reports official Riven HTTP and timeout errors', async () => {
  await assert.rejects(
    fetchRivenTradeText({
      fetchImpl: async () => new Response('unavailable', { status: 503 }),
    }),
    /HTTP 503/,
  );
  await assert.rejects(
    fetchRivenTradeText({
      fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
        const guard = setTimeout(() => reject(new Error('mock timeout signal did not fire')), 1000);
        options.signal.addEventListener('abort', () => {
          clearTimeout(guard);
          reject(options.signal.reason);
        }, { once: true });
      }),
      timeoutMs: 20,
    }),
    /timed out after 20ms/,
  );
});

test('desktop Riven trade data is parsed from the official IPC text, not a package snapshot', async () => {
  const previous = globalThis.wfNexusDesktop;
  let rendererNetworkCalls = 0;
  globalThis.wfNexusDesktop = {
    getRivenTradeData: async () => ({
      text: SAMPLE,
      updatedAt: '2026-12-14T01:00:03.000Z',
    }),
  };
  try {
    const result = await fetchRivenTradeData(async () => {
      rendererNetworkCalls += 1;
      throw new Error('renderer must not fetch Riven trade data in Electron');
    });
    assert.equal(rendererNetworkCalls, 0);
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].itemType, 'Rifle Riven Mod');
    assert.equal(result.updatedAt.toISOString(), '2026-12-14T01:00:03.000Z');
  } finally {
    if (previous === undefined) delete globalThis.wfNexusDesktop;
    else globalThis.wfNexusDesktop = previous;
  }
});

test('the Riven trade snapshot is not bundled in the package', () => {
  assert.equal(fs.existsSync('public/data/riven-trade.json'), false);
  assert.equal(fs.existsSync('docs/data/riven-trade.json'), false);
});
