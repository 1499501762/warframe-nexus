import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchRivenTradeFullPage,
  fetchRivenTradePresetPage,
} from '../public/js/riven-trade.js';

const row = {
  itemType: 'Rifle Riven Mod',
  compatibility: 'Soma',
  rerolled: false,
  avg: 200,
  stddev: 1,
  min: 120,
  max: 300,
  pop: 50,
  median: 180,
};

const pagePayload = {
  data: {
    rows: [row],
    total: 123,
    presetId: 9,
    lang: 'zh',
    offset: 100,
    limit: 100,
    updatedAt: '2026-12-21T01:00:03.000Z',
    source: 'https://www-static.warframe.com/repos/weeklyRivensPC.json',
    revision: 'abc123',
  },
  meta: { cacheStatus: 'hit' },
};

const OFFICIAL_SAMPLE = `[
  {
    itemType: 'Rifle Riven Mod',
    compatibility: 'Soma',
    rerolled: false,
    avg: 200,
    stddev: 1,
    min: 120,
    max: 300,
    pop: 50,
    median: 180
  }
]`;

function jsonResponse(payload) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('Riven preset requests carry the preset id and language', async () => {
  let request;
  const result = await fetchRivenTradePresetPage({
    presetId: 9,
    lang: 'zh',
    offset: 100,
    limit: 100,
    apiBase: 'https://render.example/',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return jsonResponse(pagePayload);
    },
  });
  assert.equal(request.url.origin, 'https://render.example');
  assert.equal(request.url.pathname, '/api/riven-trade');
  assert.equal(request.url.searchParams.get('preset'), '9');
  assert.equal(request.url.searchParams.get('lang'), 'zh');
  assert.equal(request.url.searchParams.get('offset'), '100');
  assert.equal(request.url.searchParams.get('limit'), '100');
  assert.equal(request.options.cache, 'default');
  assert.equal(result.total, 123);
  assert.equal(result.presetId, 9);
  assert.equal(result.rows[0].compatibility, 'Soma');
  assert.equal(result.updatedAt.toISOString(), '2026-12-21T01:00:03.000Z');
});

test('desktop Riven preset requests use the IPC bridge', async () => {
  const previous = globalThis.wfNexusDesktop;
  let received;
  let fetched = false;
  globalThis.wfNexusDesktop = {
    getRivenTradePreset: async (options) => {
      received = options;
      return pagePayload;
    },
  };
  try {
    const result = await fetchRivenTradePresetPage({
      presetId: 3,
      lang: 'en',
      offset: 0,
      limit: 100,
      fetchImpl: async () => {
        fetched = true;
        throw new Error('HTTP should not run when the IPC bridge exists');
      },
    });
    assert.deepEqual(received, { preset: 3, lang: 'en', offset: 0, limit: 100 });
    assert.equal(fetched, false);
    assert.equal(result.rows.length, 1);
  } finally {
    if (previous === undefined) delete globalThis.wfNexusDesktop;
    else globalThis.wfNexusDesktop = previous;
  }
});

test('Riven full requests use the API and fall back to the official weekly file', async () => {
  const calls = [];
  const fromApi = await fetchRivenTradeFullPage({
    apiBase: 'https://render.example/',
    fetchImpl: async (url) => {
      calls.push(String(url));
      return jsonResponse({
        data: {
          rows: [row],
          total: 1,
          updatedAt: pagePayload.data.updatedAt,
          source: pagePayload.data.source,
        },
        meta: {},
      });
    },
  });
  assert.equal(calls.length, 1);
  assert.match(calls[0], /\/api\/riven-trade\?full=1$/);
  assert.equal(fromApi.rows[0].compatibility, 'Soma');

  const fallbackCalls = [];
  const fallback = await fetchRivenTradeFullPage({
    apiBase: 'https://render.example/',
    fetchImpl: async (url) => {
      fallbackCalls.push(String(url));
      if (String(url).includes('/api/riven-trade')) {
        return new Response('unavailable', { status: 503 });
      }
      return new Response(OFFICIAL_SAMPLE, {
        status: 200,
        headers: { 'Last-Modified': 'Mon, 21 Dec 2026 01:00:03 GMT' },
      });
    },
  });
  assert.equal(fallbackCalls.length, 2);
  assert.match(fallbackCalls[0], /\/api\/riven-trade\?full=1$/);
  assert.match(fallbackCalls[1], /weeklyRivensPC\.json$/);
  assert.equal(fallback.rows[0].compatibility, 'Soma');
});
