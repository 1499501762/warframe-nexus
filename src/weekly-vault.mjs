import { languageString } from 'warframe-worldstate-data/utilities';

function finiteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function displayName(uniqueName) {
  if (typeof uniqueName !== 'string' || !uniqueName) return '';
  return languageString(uniqueName, 'en')
    || uniqueName.split('/').filter(Boolean).pop()
    || '';
}

function compareNullableNumbers(left, right) {
  if (left == null && right == null) return 0;
  if (left == null) return 1;
  if (right == null) return -1;
  return left - right;
}

function normalizeReward(reward) {
  const uniqueName = typeof reward.Reward === 'string' ? reward.Reward : '';
  return {
    pointsRequired: finiteNumber(reward.PointThreshold),
    reward: displayName(uniqueName),
    uniqueName,
    count: finiteNumber(reward.ItemCount),
    isClaimed: Boolean(reward.RewardClaimed),
  };
}

function normalizeWeek(entry) {
  const regionUniqueName = typeof entry.BonusRegion === 'string' ? entry.BonusRegion : '';
  const rewards = (Array.isArray(entry.Rewards) ? entry.Rewards : [])
    .filter((reward) => reward && typeof reward === 'object')
    .map(normalizeReward)
    .sort((left, right) => compareNullableNumbers(left.pointsRequired, right.pointsRequired));
  return {
    week: finiteNumber(entry.WeekCount),
    bonusRegion: displayName(regionUniqueName),
    regionUniqueName,
    rewards,
  };
}

/**
 * Parse the public WeeklyVaultBonusRewards array from Warframe's worldstate.
 * The feed contains the current and next week's Clan weekly vault rewards.
 */
export function parseWeeklyVault(worldstate) {
  const entries = worldstate?.WeeklyVaultBonusRewards;
  if (!Array.isArray(entries)) return { weeks: [] };
  const weeks = entries
    .filter((entry) => entry && typeof entry === 'object')
    .map(normalizeWeek)
    .sort((left, right) => compareNullableNumbers(left.week, right.week));
  return { weeks };
}

export function attachWeeklyVault(worldstate, data) {
  data.clanWeekly = parseWeeklyVault(worldstate);
  return data;
}
