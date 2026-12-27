import assert from 'node:assert/strict';
import test from 'node:test';
import { applyClanWeeklyCache } from '../public/js/clan-weekly-cache.js';
import { normalizeWorldstate } from '../public/js/normalize.js';

const NOW = new Date('2026-11-25T00:00:00.000Z');

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

function week(number, region = 'Mercury') {
  return {
    week: number,
    bonusRegion: region,
    regionUniqueName: '/Lotus/Language/Locations/Mercury',
    rewards: [
      {
        pointsRequired: 500,
        reward: 'Fieldron',
        uniqueName: '/Lotus/StoreItems/Types/Items/Research/EnergyComponent',
        count: 5,
        isClaimed: false,
      },
    ],
  };
}

function modelFor(weeks, now = NOW) {
  return normalizeWorldstate({ clanWeekly: { weeks } }, now);
}

test('weekly Clan rewards are cached until the next weekly reset', () => {
  const storage = memoryStorage();
  const first = applyClanWeeklyCache(modelFor([week(671), week(672)]), {
    region: 'global',
    now: NOW.getTime(),
    storage,
  });
  assert.equal(first.clanWeekly.weeks[0].week, 671);

  const fallback = applyClanWeeklyCache(modelFor([]), {
    region: 'global',
    now: NOW.getTime() + 60_000,
    storage,
  });
  assert.deepEqual(fallback.clanWeekly.weeks, first.clanWeekly.weeks);
  assert.equal(fallback.clanWeekly.updatedAt, first.clanWeekly.updatedAt);
});

test('weekly Clan rewards replace the cache after the weekly reset', () => {
  const storage = memoryStorage();
  applyClanWeeklyCache(modelFor([week(671)]), {
    region: 'global',
    now: NOW.getTime(),
    storage,
  });
  const nextWeek = new Date('2026-11-30T00:00:01.000Z');
  const next = applyClanWeeklyCache(modelFor([week(672)], nextWeek), {
    region: 'global',
    now: nextWeek.getTime(),
    storage,
  });
  assert.equal(next.clanWeekly.weeks[0].week, 672);
  const cachedNext = applyClanWeeklyCache(modelFor([], nextWeek), {
    region: 'global',
    now: nextWeek.getTime() + 60_000,
    storage,
  });
  assert.equal(cachedNext.clanWeekly.weeks[0].week, 672);
});

test('the current week keeps its cached rewards while the cache is valid', () => {
  const storage = memoryStorage();
  applyClanWeeklyCache(modelFor([week(671, 'Mercury')]), {
    region: 'global',
    now: NOW.getTime(),
    storage,
  });
  const fresh = applyClanWeeklyCache(modelFor([week(671, 'Venus')]), {
    region: 'global',
    now: NOW.getTime() + 60_000,
    storage,
  });
  assert.equal(fresh.clanWeekly.weeks[0].bonusRegion, 'Mercury');
});

test('weekly Clan caches are isolated by region', () => {
  const storage = memoryStorage();
  applyClanWeeklyCache(modelFor([week(671, 'Mercury')]), {
    region: 'global',
    now: NOW.getTime(),
    storage,
  });
  applyClanWeeklyCache(modelFor([week(671, 'Venus')]), {
    region: 'cn',
    now: NOW.getTime(),
    storage,
  });
  const globalAgain = applyClanWeeklyCache(modelFor([]), {
    region: 'global',
    now: NOW.getTime(),
    storage,
  });
  const cnAgain = applyClanWeeklyCache(modelFor([]), {
    region: 'cn',
    now: NOW.getTime(),
    storage,
  });
  assert.equal(globalAgain.clanWeekly.weeks[0].bonusRegion, 'Mercury');
  assert.equal(cnAgain.clanWeekly.weeks[0].bonusRegion, 'Venus');
});

test('weekly Clan cache failures do not block fresh data', () => {
  const storage = {
    getItem: () => { throw new Error('storage disabled'); },
    setItem: () => { throw new Error('storage disabled'); },
  };
  const model = modelFor([week(671)]);
  const result = applyClanWeeklyCache(model, {
    region: 'global',
    now: NOW.getTime(),
    storage,
  });
  assert.deepEqual(result.clanWeekly.weeks, model.clanWeekly.weeks);
});
