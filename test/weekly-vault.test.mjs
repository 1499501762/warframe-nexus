import assert from 'node:assert/strict';
import test from 'node:test';
import { attachWeeklyVault, parseWeeklyVault } from '../src/weekly-vault.mjs';

const currentWeek = {
  WeekCount: 671,
  BonusRegion: '/Lotus/Language/Locations/Mercury',
  Rewards: [
    {
      RewardClaimed: false,
      PointThreshold: 1000,
      ItemCount: 100,
      Reward: '/Lotus/StoreItems/Types/Items/MiscItems/DistillPoints',
    },
    {
      RewardClaimed: true,
      PointThreshold: 500,
      ItemCount: 5,
      Reward: '/Lotus/StoreItems/Types/Items/Research/EnergyComponent',
    },
  ],
};

const nextWeek = {
  WeekCount: 672,
  BonusRegion: '/Lotus/Language/Locations/DeepSpace',
  Rewards: [
    {
      RewardClaimed: false,
      PointThreshold: 1500,
      ItemCount: 1,
      Reward: '/Lotus/StoreItems/Types/Items/MiscItems/OrokinReactor',
    },
  ],
};

test('parses the public current and next Clan weekly vault weeks', () => {
  const result = parseWeeklyVault({
    WeeklyVaultBonusRewards: [nextWeek, currentWeek],
  });
  assert.equal(result.weeks.length, 2);
  assert.deepEqual(result.weeks.map((week) => week.week), [671, 672]);
  assert.equal(result.weeks[0].bonusRegion, 'Mercury');
  assert.equal(result.weeks[0].regionUniqueName, '/Lotus/Language/Locations/Mercury');
  assert.equal(result.weeks[1].bonusRegion, 'Deep Space');
  assert.deepEqual(result.weeks[0].rewards, [
    {
      pointsRequired: 500,
      reward: 'Fieldron',
      uniqueName: '/Lotus/StoreItems/Types/Items/Research/EnergyComponent',
      count: 5,
      isClaimed: true,
    },
    {
      pointsRequired: 1000,
      reward: 'Distill Points',
      uniqueName: '/Lotus/StoreItems/Types/Items/MiscItems/DistillPoints',
      count: 100,
      isClaimed: false,
    },
  ]);
  assert.equal(result.weeks[1].rewards[0].reward, 'Orokin Reactor');
});

test('returns no weeks when the public field is absent or invalid', () => {
  assert.deepEqual(parseWeeklyVault({}), { weeks: [] });
  assert.deepEqual(parseWeeklyVault(null), { weeks: [] });
  assert.deepEqual(parseWeeklyVault({ WeeklyVaultBonusRewards: 'not-an-array' }), { weeks: [] });
});

test('attaches the parsed weeks to the worldstate result', () => {
  const data = {};
  const result = attachWeeklyVault({ WeeklyVaultBonusRewards: [currentWeek] }, data);
  assert.equal(result, data);
  assert.equal(data.clanWeekly.weeks.length, 1);
  assert.equal(data.clanWeekly.weeks[0].week, 671);
});
