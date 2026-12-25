import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseRivenTradeData,
} from '../public/js/riven-trade.js';
import {
  createTradeSortComparators,
  sortTradeRows,
} from '../public/js/riven-trade-sort.js';
import {
  RivenTradeService,
  RivenTradeServiceError,
} from '../src/riven-trade-service.mjs';

const messagesByLocale = {
  en: {
    'riven.type.rifle': 'Rifle',
    'riven.type.shotgun': 'Shotgun',
    'riven.type.melee': 'Melee',
  },
  zh: {
    'riven.type.rifle': '步枪',
    'riven.type.shotgun': '霰弹枪',
    'riven.type.melee': '近战',
  },
};

const rows = [
  {
    compatibility: 'Soma', itemType: 'Rifle Riven Mod', rerolled: false,
    pop: 50, avg: 200, median: 180, min: 120, max: 300, stddev: 1,
  },
  {
    compatibility: 'Boltor', itemType: 'Rifle Riven Mod', rerolled: true,
    pop: 80, avg: 150, median: 140, min: 90, max: 220, stddev: 1,
  },
  {
    compatibility: 'Orthos', itemType: 'Melee Riven Mod', rerolled: false,
    pop: 20, avg: 300, median: 280, min: 200, max: 400, stddev: 1,
  },
  {
    compatibility: 'Hek', itemType: 'Shotgun Riven Mod', rerolled: true,
    pop: 100, avg: 100, median: 90, min: 50, max: 200, stddev: 1,
  },
  {
    compatibility: 'Braton', itemType: 'Rifle Riven Mod', rerolled: false,
    pop: 30, avg: 250, median: 230, min: 150, max: 350, stddev: 1,
  },
  {
    compatibility: 'Tigris', itemType: 'Shotgun Riven Mod', rerolled: false,
    pop: 60, avg: 180, median: 160, min: 100, max: 260, stddev: 1,
  },
];

function responseFor(data) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Last-Modified': 'Mon, 21 Dec 2026 01:00:03 GMT' },
  });
}

function fakeFetch(data, counter) {
  return async () => {
    counter.calls += 1;
    return responseFor(data);
  };
}

test('server pre-sorted pages match the client comparator and reuse one fetch', async () => {
  const counter = { calls: 0 };
  const service = new RivenTradeService({
    fetchImpl: fakeFetch(rows, counter),
    messagesByLocale,
  });
  const page = await service.getPage({ presetId: 1, lang: 'zh' });
  assert.equal(counter.calls, 1);
  assert.equal(page.total, 6);
  assert.deepEqual(page.rows.map((row) => row.compatibility), [
    'Boltor', 'Braton', 'Hek', 'Orthos', 'Soma', 'Tigris',
  ]);
  assert.equal(page.rows[0].itemType, 'Rifle Riven Mod');

  const average = await service.getPage({ presetId: 9, lang: 'en' });
  assert.equal(average.rows[0].compatibility, 'Orthos');
  assert.equal(counter.calls, 1);

  const parsed = parseRivenTradeData(JSON.stringify(rows));
  const enComparators = createTradeSortComparators({
    locale: 'en-US',
    messages: messagesByLocale.en,
  });
  const zhComparators = createTradeSortComparators({
    locale: 'zh-CN',
    messages: messagesByLocale.zh,
  });
  for (const [presetId, sortValue] of [[3, 'type'], [4, 'typeDesc']]) {
    const expectedEn = sortTradeRows(parsed, sortValue, enComparators)
      .map((row) => row.compatibility);
    const expectedZh = sortTradeRows(parsed, sortValue, zhComparators)
      .map((row) => row.compatibility);
    const pageEn = await service.getPage({ presetId, lang: 'en' });
    const pageZh = await service.getPage({ presetId, lang: 'zh' });
    assert.deepEqual(pageEn.rows.map((row) => row.compatibility), expectedEn);
    assert.deepEqual(pageZh.rows.map((row) => row.compatibility), expectedZh);
  }
  assert.equal(counter.calls, 1);
});

test('server pages are capped at 100 rows and support offsets', async () => {
  const many = Array.from({ length: 130 }, (_, index) => ({
    itemType: index % 2 ? 'Rifle Riven Mod' : 'Shotgun Riven Mod',
    compatibility: `Test Weapon ${String(index + 1).padStart(3, '0')}`,
    rerolled: index % 3 === 0,
    pop: 1000 - index,
    avg: 100 + index,
    median: 90 + index,
    min: 50 + index,
    max: 200 + index,
    stddev: 1,
  }));
  const counter = { calls: 0 };
  const service = new RivenTradeService({
    fetchImpl: fakeFetch(many, counter),
    messagesByLocale,
  });
  const first = await service.getPage({
    presetId: 1,
    lang: 'en',
    limit: 999,
  });
  assert.equal(first.rows.length, 100);
  assert.equal(first.total, 130);
  assert.equal(first.limit, 100);
  assert.equal(first.rows[0].compatibility, 'Test Weapon 001');
  assert.equal(first.rows.at(-1).compatibility, 'Test Weapon 100');
  assert.equal(counter.calls, 1);

  const second = await service.getPage({
    presetId: 1,
    lang: 'en',
    offset: 100,
  });
  assert.equal(second.rows.length, 30);
  assert.equal(second.rows[0].compatibility, 'Test Weapon 101');
  assert.equal(second.rows.at(-1).compatibility, 'Test Weapon 130');
  assert.equal(counter.calls, 1);

  const all = await service.getAll();
  assert.equal(all.rows.length, 130);
  assert.equal(all.total, 130);
});

test('server cache revalidates after its TTL and keeps stale data on failure', async () => {
  let nowMs = 0;
  let shouldFail = false;
  let calls = 0;
  const service = new RivenTradeService({
    fetchImpl: async () => {
      calls += 1;
      if (shouldFail) throw new Error('upstream offline');
      return responseFor(rows);
    },
    messagesByLocale,
    ttlMs: 1_000,
    now: () => nowMs,
  });
  const first = await service.getPage({ presetId: 1, lang: 'en' });
  assert.equal(first.cacheStatus, 'fresh');
  nowMs = 999;
  const cached = await service.getPage({ presetId: 1, lang: 'en' });
  assert.equal(cached.cacheStatus, 'hit');
  assert.equal(calls, 1);

  nowMs = 1_001;
  shouldFail = true;
  const stale = await service.getPage({ presetId: 1, lang: 'en' });
  assert.equal(calls, 2);
  assert.equal(stale.cacheStatus, 'stale');
  assert.equal(stale.stale, true);
  assert.equal(stale.rows.length, 6);
});

test('server rejects unknown preset ids', async () => {
  const service = new RivenTradeService({
    fetchImpl: fakeFetch(rows, { calls: 0 }),
    messagesByLocale,
  });
  await assert.rejects(
    service.getPage({ presetId: 99, lang: 'en' }),
    (error) => error instanceof RivenTradeServiceError
      && error.code === 'invalid_preset'
      && error.statusCode === 400,
  );
});
