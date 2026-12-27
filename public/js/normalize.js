/**
 * Pure normalisation helpers for the Warframe worldstate payload.
 * This module is deliberately DOM-free so the same code can run in the
 * browser, in Node tests, and in small build checks.
 */

import { resolveArbitration } from './arbitration.js';

export const CYCLE_DEFINITIONS = [
  { id: 'earth', rawKey: 'earthCycle' },
  { id: 'cetus', rawKey: 'cetusCycle' },
  { id: 'vallis', rawKey: 'vallisCycle' },
  { id: 'cambion', rawKey: 'cambionCycle' },
  { id: 'zariman', rawKey: 'zarimanCycle' },
  { id: 'duviri', rawKey: 'duviriCycle' },
];

export const BOUNTY_REGIONS = [
  { key: 'ostrons', syndicateKey: 'Ostrons', labelKey: 'cycle.cetus', localeRegion: '希图斯' },
  { key: 'solaris', syndicateKey: 'Solaris United', labelKey: 'cycle.vallis', localeRegion: '奥布山谷' },
  { key: 'entrati', syndicateKey: 'Entrati', labelKey: 'cycle.cambion', localeRegion: '魔胎之境' },
  { key: 'cavia', syndicateKey: 'Cavia', labelKey: 'cycle.labs', localeRegion: '阿尔布雷希特实验室' },
  { key: 'hex', syndicateKey: 'The Hex', labelKey: 'cycle.hollvania', localeRegion: '霍瓦尼亚' },
  { key: 'holdfasts', syndicateKey: 'The Holdfasts', labelKey: 'cycle.zariman', localeRegion: '扎里曼号' },
  { key: 'fornax', syndicateKey: 'TauFornaxSyndicate', labelKey: 'section.bountyFornax', localeRegion: '熔城' },
];

// The feed represents some Endo rewards as rarity-prefixed fusion bundles.
// Each bundle converts to its rarity's Endo value when claimed.
const FUSION_BUNDLE_ENDO = new Map([
  ['commonfusionbundle', 15],
  ['uncommonfusionbundle', 50],
  ['rarefusionbundle', 80],
]);

export function toDate(value) {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function isActive(value, now = new Date()) {
  if (!value) return false;
  const start = toDate(value.activation);
  const end = toDate(value.expiry);
  if (!end) return false;
  if (start && start > now) return false;
  return end > now;
}

export function remainingMs(value, now = new Date()) {
  const end = toDate(typeof value === 'string' ? value : value?.expiry);
  if (!end) return null;
  return Math.max(0, end.getTime() - now.getTime());
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function getDailyReset(now = new Date()) {
  const result = new Date(now.getTime());
  result.setUTCHours(24, 0, 0, 0);
  return result;
}

export function getWeeklyReset(now = new Date()) {
  const result = new Date(now.getTime());
  result.setUTCHours(0, 0, 0, 0); // Monday 00:00 UTC
  const day = result.getUTCDay(); // 0 = Sunday, 1 = Monday
  let days = (8 - day) % 7;
  if (days === 0 && result <= now) days = 7;
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function normalizeCircuit(raw) {
  if (!raw || !Array.isArray(raw.choices)) return null;
  const byCategory = new Map(raw.choices.map((entry) => [entry.category, entry.choices || []]));
  const warframes = byCategory.get('normal') || [];
  const incarnons = byCategory.get('hard') || [];
  if (!warframes.length && !incarnons.length) return null;
  return {
    activation: raw.activation || null,
    expiry: raw.expiry || null,
    state: raw.state || '',
    warframes,
    incarnons,
  };
}

function normalizeSteelPath(raw) {
  if (!raw) return null;
  const normalizeOffering = (item) => ({
    name: item?.name || '',
    cost: Number(item?.cost) || 0,
  });
  const jobs = Array.isArray(raw.incursions?.jobs)
    ? raw.incursions.jobs.map((job) => ({
      id: job.id || '',
      node: job.node || '',
      nodeKey: job.nodeKey || '',
      type: job.type || job.missionType || '',
      typeKey: job.typeKey || job.missionTypeKey || '',
      faction: job.faction || '',
      factionKey: job.factionKey || '',
      reward: normalizeReward(job.reward),
    }))
    : [];
  return {
    activation: raw.activation || null,
    expiry: raw.expiry || null,
    currentReward: raw.currentReward ? normalizeOffering(raw.currentReward) : null,
    rotation: Array.isArray(raw.rotation) ? raw.rotation.map(normalizeOffering) : [],
    incursions: raw.incursions ? {
      activation: raw.incursions.activation || null,
      expiry: raw.incursions.expiry || null,
      jobs,
    } : null,
  };
}

function normalizeVoidTrader(raw, now) {
  const entries = Array.isArray(raw?.voidTraders)
    ? raw.voidTraders
    : (raw?.voidTrader ? [raw.voidTrader] : []);
  const candidate = entries.find((entry) => {
    const end = toDate(entry?.expiry);
    return end && end > now;
  }) || entries[0];
  if (!candidate) return null;
  const start = toDate(candidate.activation);
  const end = toDate(candidate.expiry);
  if (!end || end <= now) return null;
  const inventory = (Array.isArray(candidate.inventory) ? candidate.inventory : [])
    .map((item) => ({
      uniqueName: item.uniqueName || '',
      name: item.item || '',
      ducats: Number(item.ducats) || 0,
      credits: Number(item.credits) || 0,
    }))
    .filter((item) => item.name);
  return {
    character: candidate.character || 'Baro Ki\'Teer',
    location: candidate.location || '',
    activation: start ? start.toISOString() : null,
    end: end.toISOString(),
    active: Boolean(start && start <= now && end > now),
    remainingMs: Math.max(0, end.getTime() - now.getTime()),
    inventory,
  };
}

function normalizeSentientOutpost(raw, now) {
  if (!raw?.mission) return null;
  const end = toDate(raw.expiry);
  if (!end || end <= now) return null;
  return {
    node: raw.mission.node || '',
    faction: raw.mission.faction || '',
    type: raw.mission.type || '',
    activation: toDate(raw.activation)?.toISOString() || null,
    end: end.toISOString(),
    remainingMs: Math.max(0, end.getTime() - now.getTime()),
    active: raw.active !== false,
  };
}

function normalizeGlobalUpgrades(raw, now) {
  return (Array.isArray(raw) ? raw : [])
    .filter((upgrade) => {
      const end = toDate(upgrade?.expiry);
      return end && end > now;
    })
    .map((upgrade, index) => ({
      id: upgrade.id || `upgrade-${index}`,
      upgrade: upgrade.upgrade || '',
      operation: upgrade.operation || '',
      operationSymbol: upgrade.operationSymbol || '',
      value: Number(upgrade.upgradeOperationValue) || 0,
      activation: toDate(upgrade.activation)?.toISOString() || null,
      end: toDate(upgrade.expiry)?.toISOString() || null,
      remainingMs: remainingMs(upgrade, now),
    }));
}

function normalizeCycle(definition, raw, now) {
  if (!raw) return null;
  const start = toDate(raw.activation);
  const end = toDate(raw.expiry);
  let state = raw.state;
  if (!state && definition.id === 'earth') state = raw.isDay ? 'day' : 'night';
  if (!state && definition.id === 'vallis') state = raw.isWarm ? 'warm' : 'cold';
  if (!state && definition.id === 'zariman') state = raw.isCorpus ? 'corpus' : 'grineer';
  if (!state) state = 'unknown';

  const total = start && end ? end.getTime() - start.getTime() : 0;
  const elapsed = start ? now.getTime() - start.getTime() : 0;
  return {
    id: definition.id,
    state,
    start: start ? start.toISOString() : null,
    end: end ? end.toISOString() : null,
    remainingMs: end ? Math.max(0, end.getTime() - now.getTime()) : null,
    progress: total > 0 ? clamp((elapsed / total) * 100, 0, 100) : 0,
  };
}

function normalizeReward(reward) {
  if (!reward) return { credits: 0, items: [] };
  const counted = Array.isArray(reward.countedItems) ? reward.countedItems : [];
  const plain = Array.isArray(reward.items) ? reward.items : [];
  const items = [];
  const seen = new Set();

  for (const item of counted) {
    if (!item) continue;
    const name = item.key || item.type || '';
    const count = Number(item.count) || 1;
    const uniqueName = typeof item === 'string' ? '' : String(item.uniqueName || '');
    const signature = `${name}|${count}`;
    if (!name || seen.has(signature)) continue;
    seen.add(signature);
    items.push({ name, label: name, count, ...(uniqueName ? { uniqueName } : {}) });
  }
  for (const item of plain) {
    if (!item) continue;
    const name = typeof item === 'string' ? item : item.key || item.type || item.name || '';
    const count = typeof item === 'string' ? 1 : Number(item.count) || 1;
    const uniqueName = typeof item === 'string' ? '' : String(item.uniqueName || '');
    const signature = `${name}|${count}`;
    if (!name || seen.has(signature)) continue;
    seen.add(signature);
    items.push({ name, label: name, count, ...(uniqueName ? { uniqueName } : {}) });
  }

  return {
    credits: Number(reward.credits) || 0,
    items,
  };
}

function normalizeRewardList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.flatMap((item) => normalizeRewardList(item));
  if (typeof value === 'string') return [{ name: value, label: value, count: 1 }];
  if (typeof value === 'object') {
    if (Array.isArray(value.items) || Array.isArray(value.countedItems)) {
      return normalizeReward(value).items;
    }
    if (value.item || value.name || value.type) {
      const name = value.key || value.item || value.name || value.type;
      return [{
        name,
        label: name,
        count: Number(value.count) || 1,
        ...(value.uniqueName ? { uniqueName: String(value.uniqueName) } : {}),
      }];
    }
  }
  return [];
}

function normalizeEventRewards(value) {
  const entries = Array.isArray(value) ? value : [value];
  const items = [];
  let credits = 0;
  for (const entry of entries) {
    const reward = normalizeReward(entry);
    credits += reward.credits;
    items.push(...reward.items);
  }
  return { credits, items };
}

function normalizeEventJobs(value) {
  return (Array.isArray(value) ? value : []).map((job) => {
    const levels = Array.isArray(job?.enemyLevels)
      ? job.enemyLevels.map((level) => Number(level)).filter(Number.isFinite)
      : [];
    const standing = Array.isArray(job?.standingStages)
      ? job.standingStages.map((value) => Number(value)).filter(Number.isFinite)
      : [];
    return {
      title: job?.type || '',
      minLevel: levels[0] || 0,
      maxLevel: levels.at(-1) || 0,
      minStanding: standing.length ? Math.min(...standing) : 0,
      maxStanding: standing.length ? Math.max(...standing) : 0,
      minMR: Number(job?.minMR) || 0,
    };
  }).filter((job) => job.title);
}

function normalizeMission(mission) {
  if (!mission) return null;
  return {
    node: mission.node || '',
    nodeKey: mission.nodeKey || '',
    type: mission.type || mission.missionType || '',
    typeKey: mission.typeKey || mission.missionTypeKey || '',
    modifier: mission.modifier || '',
    modifierDescription: mission.modifierDescription || '',
    nightmare: Boolean(mission.nightmare),
  };
}

function normalizeSortieLike(raw, now) {
  if (!raw || !isActive(raw, now)) return null;
  const missions = Array.isArray(raw.variants) && raw.variants.length > 0
    ? raw.variants
    : Array.isArray(raw.missions) ? raw.missions : [];
  return {
    id: raw.id || '',
    boss: raw.boss || '',
    faction: raw.faction || '',
    factionKey: raw.factionKey || '',
    end: raw.expiry,
    rewardPool: raw.rewardPool || '',
    missions: missions.map(normalizeMission).filter(Boolean),
  };
}

function normalizeArchimedea(raw, index, now) {
  if (!raw || !isActive(raw, now)) return null;
  const code = String(raw.typeKey || raw.type || '').replace(/[^a-zA-Z]/g, '').toUpperCase();
  let kind = 'deep';
  if (code.includes('HEX')) kind = 'temporal';
  else if (code.includes('LAB')) kind = 'deep';
  else if (index > 0) kind = 'temporal';

  const missions = (Array.isArray(raw.missions) ? raw.missions : []).map((mission) => ({
    faction: mission?.faction || '',
    factionKey: mission?.factionKey || '',
    missionType: mission?.missionType || '',
    missionTypeKey: mission?.missionTypeKey || '',
    deviation: {
      key: mission?.deviation?.key || '',
      name: mission?.deviation?.name || '',
      description: mission?.deviation?.description || '',
    },
    risks: (Array.isArray(mission?.risks) ? mission.risks : []).map((risk) => ({
      key: risk?.key || '',
      name: risk?.name || '',
      description: risk?.description || '',
      isHard: Boolean(risk?.isHard),
    })),
  }));

  return {
    kind,
    id: raw.id || '',
    end: raw.expiry,
    missions,
    personalModifiers: (Array.isArray(raw.personalModifiers) ? raw.personalModifiers : []).map((modifier) => ({
      key: modifier?.key || '',
      name: modifier?.name || '',
      description: modifier?.description || '',
    })),
  };
}

function normalizeClanWeekly(raw, weeklyReset) {
  const compareNullableNumbers = (left, right) => {
    if (left == null && right == null) return 0;
    if (left == null) return 1;
    if (right == null) return -1;
    return left - right;
  };
  const weeks = (Array.isArray(raw?.weeks) ? raw.weeks : [])
    .filter((week) => week && typeof week === 'object')
    .map((week) => {
      const weekNumber = Number(week.week);
      return {
        week: Number.isFinite(weekNumber) ? weekNumber : null,
        bonusRegion: week.bonusRegion || '',
        regionUniqueName: week.regionUniqueName || '',
        rewards: (Array.isArray(week.rewards) ? week.rewards : [])
          .filter((reward) => reward && typeof reward === 'object')
          .map((reward) => {
            const pointsRequired = Number(reward.pointsRequired);
            let count = Number(reward.count);
            let rewardName = reward.reward || '';
            const bundleLeaf = String(reward.uniqueName || '').split('/').filter(Boolean).pop() || '';
            const labelKey = String(rewardName).replace(/\s+/g, '').toLowerCase();
            const endoPerBundle = FUSION_BUNDLE_ENDO.get(bundleLeaf.toLowerCase())
              ?? FUSION_BUNDLE_ENDO.get(labelKey);
            if (endoPerBundle != null && Number.isFinite(count)) {
              count *= endoPerBundle;
              rewardName = 'Endo';
            }
            return {
              pointsRequired: Number.isFinite(pointsRequired) ? pointsRequired : null,
              reward: rewardName,
              uniqueName: reward.uniqueName || '',
              count: Number.isFinite(count) ? count : null,
              isClaimed: Boolean(reward.isClaimed),
            };
          })
          .sort((left, right) => compareNullableNumbers(left.pointsRequired, right.pointsRequired)),
      };
    })
    .sort((left, right) => compareNullableNumbers(left.week, right.week));
  const expiresAt = weeklyReset instanceof Date && Number.isFinite(weeklyReset.getTime())
    ? weeklyReset.toISOString()
    : null;
  return {
    weeks,
    updatedAt: expiresAt
      ? new Date(Date.parse(expiresAt) - (7 * 24 * 60 * 60 * 1000)).toISOString()
      : null,
    expiresAt,
  };
}

function normalizeBountyRewards(job) {
  const drops = Array.isArray(job.rewardPoolDrops) ? job.rewardPoolDrops : [];
  const pool = Array.isArray(job.rewardPool) ? job.rewardPool : [];
  const seen = new Map();

  for (const drop of drops) {
    if (!drop || !drop.item || /pattern mismatch/i.test(drop.item)) continue;
    const name = drop.item;
    const previous = seen.get(name);
    const chance = Number(drop.chance) || 0;
    if (!previous || chance > previous.chance) {
      seen.set(name, {
        name,
        rarity: drop.rarity || '',
        chance,
        count: Number(drop.count) || 1,
      });
    }
  }
  if (seen.size === 0) {
    for (const item of pool) {
      if (typeof item !== 'string' || /pattern mismatch/i.test(item)) continue;
      if (!seen.has(item)) seen.set(item, { name: item, rarity: '', chance: 0, count: 1 });
    }
  }

  return [...seen.values()].sort((a, b) => {
    const rarityOrder = { Rare: 0, Uncommon: 1, Common: 2 };
    const rarity = (rarityOrder[a.rarity] ?? 3) - (rarityOrder[b.rarity] ?? 3);
    return rarity || b.chance - a.chance;
  });
}

function normalizeBounties(raw, now) {
  const syndicateMissions = Array.isArray(raw.syndicateMissions) ? raw.syndicateMissions : [];
  return BOUNTY_REGIONS.map((region) => {
    const entries = syndicateMissions.filter((entry) => entry?.syndicateKey === region.syndicateKey);
    const jobs = [];
    for (const entry of entries) {
      for (const job of Array.isArray(entry.jobs) ? entry.jobs : []) {
        if (!job) continue;
        if (job.expiry && !isActive({ activation: job.activation, expiry: job.expiry }, now)) continue;
        const levels = Array.isArray(job.enemyLevels) ? job.enemyLevels : [];
        jobs.push({
          id: job.id || '',
          type: job.type || '',
          levels: [Number(levels[0]) || 0, Number(levels[1]) || 0],
          standingStages: (Array.isArray(job.standingStages) ? job.standingStages : []).map(Number),
          minMR: Number(job.minMR) || 0,
          expiry: job.expiry || entry.expiry || '',
          timeBound: job.timeBound || '',
          isVault: Boolean(job.isVault),
          locationTag: job.locationTag || '',
          rewards: normalizeBountyRewards(job),
        });
      }
    }
    const jobExpiry = jobs
      .map((job) => toDate(job.expiry))
      .filter(Boolean)
      .sort((a, b) => b - a)[0];
    const entryExpiry = entries
      .filter((entry) => isActive({ activation: entry.activation, expiry: entry.expiry }, now))
      .map((entry) => toDate(entry.expiry))
      .filter(Boolean)
      .sort((a, b) => b - a)[0];
    const end = jobExpiry || entryExpiry;
    const seedEntry = entries.find((entry) => Number.isFinite(Number(entry.seed)));
    return {
      ...region,
      jobs,
      end: end ? end.toISOString() : null,
      seed: seedEntry ? Number(seedEntry.seed) : null,
    };
  });
}

const FISSURE_TIER_ORDER = {
  Lith: 1,
  Meso: 2,
  Neo: 3,
  Axi: 4,
  Requiem: 5,
  Omnia: 6,
  Omni: 6,
};

const TAU_NODE_NAMES = new Map([
  ['TauNode104', 'Void Cascade (Fornax)'],
  ['TauNode124', 'Ooid (Perita)'],
  ['TauNode155', 'Coral (Perita)'],
  ['TauNode156', 'Basalt (Perita)'],
]);
const TAU_NODE_FACTIONS = new Map([
  ['TauNode104', ['Fornax Drowners', 'FC_TAU_SENTIENT']],
  ['TauNode124', ['Sump Dazannah', 'FC_DAZANNAH']],
  ['TauNode155', ['Sump Dazannah', 'FC_DAZANNAH']],
  ['TauNode156', ['Sump Dazannah', 'FC_DAZANNAH']],
]);

function normalizeFissures(raw, now) {
  const all = (Array.isArray(raw.fissures) ? raw.fissures : [])
    .filter((fissure) => fissure && isActive(fissure, now))
    .map((fissure) => {
      const tierByNumber = {
        1: 'Lith',
        2: 'Meso',
        3: 'Neo',
        4: 'Axi',
        5: 'Requiem',
        6: 'Omnia',
      };
      const tauNode = TAU_NODE_NAMES.get(fissure.node);
      const tauFaction = TAU_NODE_FACTIONS.get(fissure.node);
      return {
        id: fissure.id || '',
        node: tauNode || fissure.node || '',
        nodeKey: fissure.nodeKey || '',
        missionType: fissure.missionType === 'Convoy_defense' ? 'Convoy' : (fissure.missionType || ''),
        missionTypeKey: fissure.missionType === 'Convoy_defense' ? 'MT_CONVOY' : (fissure.missionTypeKey || ''),
        enemy: tauFaction?.[0]
          || (/^TauNode\d+$/i.test(fissure.enemy || '') ? '' : (fissure.enemy || '')),
        enemyKey: tauFaction?.[1]
          || (/^TauNode\d+$/i.test(fissure.enemyKey || '') ? '' : (fissure.enemyKey || '')),
        tier: fissure.tier || '',
        tierKey: tierByNumber[Number(fissure.tierNum)] || '',
        tierNum: Number(fissure.tierNum) || 0,
        isStorm: Boolean(fissure.isStorm),
        isHard: Boolean(fissure.isHard),
        end: fissure.expiry,
        remainingMs: remainingMs(fissure.expiry, now) ?? 0,
      };
    })
    .sort((a, b) => {
      const aRank = FISSURE_TIER_ORDER[a.tierKey] || a.tierNum || 99;
      const bRank = FISSURE_TIER_ORDER[b.tierKey] || b.tierNum || 99;
      return aRank - bRank || a.remainingMs - b.remainingMs;
    });

  return {
    normal: all.filter((fissure) => !fissure.isStorm && !fissure.isHard),
    steel: all.filter((fissure) => !fissure.isStorm && fissure.isHard),
    storm: all.filter((fissure) => fissure.isStorm),
  };
}

function normalizeNightwave(raw, now) {
  if (!raw) return null;
  const challenges = (Array.isArray(raw.activeChallenges) ? raw.activeChallenges : [])
    .filter((challenge) => challenge && (!challenge.expiry || remainingMs(challenge.expiry, now) > 0))
    .filter((challenge) => {
      const title = String(challenge.title || '');
      const description = String(challenge.desc || '');
      return !/\[PH\]/i.test(`${title} ${description}`) && !/^Season Weekly\b/i.test(title);
    })
    .map((challenge) => ({
      id: challenge.id || '',
      title: challenge.title || '',
      description: challenge.desc || '',
      reputation: Number(challenge.reputation) || 0,
      isDaily: Boolean(challenge.isDaily),
      isElite: Boolean(challenge.isElite),
      isPermanent: Boolean(challenge.isPermanent),
      end: challenge.expiry,
      remainingMs: remainingMs(challenge.expiry, now),
    }))
    .sort((a, b) => (a.remainingMs ?? Infinity) - (b.remainingMs ?? Infinity));

  return {
    season: Number(raw.season) || 0,
    end: raw.expiry,
    daily: challenges.filter((challenge) => challenge.isDaily),
    weekly: challenges.filter((challenge) => !challenge.isDaily),
  };
}

export function normalizeWorldstate(raw, now = new Date(), options = {}) {
  if (!raw || typeof raw !== 'object') {
    throw new TypeError('normalizeWorldstate expects a worldstate object');
  }
  const weeklyReset = getWeeklyReset(now);

  const cycles = CYCLE_DEFINITIONS
    .map((definition) => normalizeCycle(definition, raw[definition.rawKey], now))
    .filter(Boolean);

  // Höllvania's 1999 calendar advances by season at the weekly reset; the
  // public worldstate does not expose a separate day/night clock for it.
  if (raw.calendar && raw.calendar.season && isActive(raw.calendar, now)) {
    const start = toDate(raw.calendar.activation);
    const end = toDate(raw.calendar.expiry);
    const total = start && end ? end.getTime() - start.getTime() : 0;
    const elapsed = start ? now.getTime() - start.getTime() : 0;
    cycles.push({
      id: 'hollvania',
      state: String(raw.calendar.season).toLowerCase(),
      start: start ? start.toISOString() : null,
      end: end ? end.toISOString() : null,
      remainingMs: end ? Math.max(0, end.getTime() - now.getTime()) : null,
      progress: total > 0 ? clamp((elapsed / total) * 100, 0, 100) : 0,
    });
  }

  const darvoRaw = Array.isArray(raw.dailyDeals) ? raw.dailyDeals[0] : null;
  const darvo = darvoRaw && (!darvoRaw.expiry || remainingMs(darvoRaw.expiry, now) > 0)
    ? {
      item: darvoRaw.item || '',
      uniqueName: darvoRaw.uniqueName || '',
      activation: darvoRaw.activation || '',
      discount: Number(darvoRaw.discount) || 0,
      originalPrice: Number(darvoRaw.originalPrice) || 0,
      salePrice: Number(darvoRaw.salePrice) || 0,
      total: Number(darvoRaw.total) || 0,
      sold: Number(darvoRaw.sold) || 0,
      end: darvoRaw.expiry,
      remainingMs: remainingMs(darvoRaw.expiry, now),
    }
    : null;

  const nightwave = normalizeNightwave(raw.nightwave, now);
  const sortie = normalizeSortieLike(raw.sortie, now);
  const archon = normalizeSortieLike(raw.archonHunt, now);
  const voidTrader = normalizeVoidTrader(raw, now);
  const sentientOutpost = normalizeSentientOutpost(raw.sentientOutposts, now);
  const globalUpgrades = normalizeGlobalUpgrades(raw.globalUpgrades, now);
  const clanWeekly = normalizeClanWeekly(raw.clanWeekly, weeklyReset);

  const archimedeas = (Array.isArray(raw.archimedeas) ? raw.archimedeas : [])
    .map((archimedea, index) => normalizeArchimedea(archimedea, index, now))
    .filter(Boolean)
    .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'deep' ? -1 : 1));

  const alerts = (Array.isArray(raw.alerts) ? raw.alerts : [])
    .filter((alert) => alert && isActive(alert, now))
    .map((alert) => ({
      id: alert.id || '',
      node: alert.mission?.node || '',
      nodeKey: alert.mission?.nodeKey || '',
      type: alert.mission?.type || '',
      typeKey: alert.mission?.typeKey || '',
      faction: alert.mission?.faction || '',
      factionKey: alert.mission?.factionKey || '',
      minLevel: Number(alert.mission?.minEnemyLevel) || 0,
      maxLevel: Number(alert.mission?.maxEnemyLevel) || 0,
      reward: normalizeReward(alert.mission?.reward),
      tag: alert.tag || '',
      end: alert.expiry,
      remainingMs: remainingMs(alert.expiry, now),
    }))
    .sort((a, b) => (a.remainingMs ?? Infinity) - (b.remainingMs ?? Infinity));

  const invasions = (Array.isArray(raw.invasions) ? raw.invasions : [])
    .filter((invasion) => invasion && !invasion.completed)
    .map((invasion) => ({
      id: invasion.id || '',
      node: invasion.node || '',
      nodeKey: invasion.nodeKey || '',
      description: invasion.desc || '',
      attacker: {
        faction: invasion.attacker?.faction || '',
        factionKey: invasion.attacker?.factionKey || '',
        reward: normalizeReward(invasion.attacker?.reward),
      },
      defender: {
        faction: invasion.defender?.faction || '',
        factionKey: invasion.defender?.factionKey || '',
        reward: normalizeReward(invasion.defender?.reward),
      },
      completion: clamp(Number(invasion.completion) || 0, 0, 100),
      requiredRuns: Number(invasion.requiredRuns) || 0,
      vsInfestation: Boolean(invasion.vsInfestation),
    }));

  const events = (Array.isArray(raw.events) ? raw.events : [])
    .filter((event) => event && (!event.expiry || isActive(event, now)))
    .map((event) => {
      const health = Number(event.health) || 0;
      const maximumHealth = Number(event.maximumHealth) || 0;
      const eventRewards = normalizeEventRewards(event.rewards || event.reward || event.job?.reward);
      return {
        id: event.id || '',
        title: event.description || event.tooltip || event.type || '',
        tooltip: event.tooltip || '',
        // Goals may use a legacy EventNode* placeholder for the mission
        // (for example EventNode5 currently resolves to Birog), while the
        // meaningful location is the node under attack.
        node: event.victimNode || event.node || '',
        victimNode: event.victimNode || '',
        type: event.type || '',
        faction: event.faction || '',
        activation: event.activation || '',
        end: event.expiry,
        remainingMs: remainingMs(event.expiry, now),
        progress: maximumHealth > 0
          ? clamp((health / maximumHealth) * 100, 0, 100)
          : (health > 0 && health <= 100 ? health : null),
        rewards: eventRewards.items,
        rewardCredits: eventRewards.credits,
        jobs: normalizeEventJobs(event.jobs),
        extraDrops: Array.isArray(event.archwingDrops) ? event.archwingDrops.map(String) : [],
        affiliatedWith: event.affiliatedWith || '',
        score: Number(event.maximumScore) > 0
          ? {
            current: Number(event.currentScore) || 0,
            max: Number(event.maximumScore),
          }
          : null,
      };
    })
    .sort((a, b) => (a.remainingMs ?? Infinity) - (b.remainingMs ?? Infinity));

  const officialArbitration = raw.arbitration && !raw.arbitration.expired && isActive(raw.arbitration, now)
    ? {
      node: raw.arbitration.node || '',
      nodeKey: raw.arbitration.nodeKey || '',
      type: raw.arbitration.type || '',
      typeKey: raw.arbitration.typeKey || '',
      enemy: raw.arbitration.enemy || '',
      end: raw.arbitration.expiry,
      remainingMs: remainingMs(raw.arbitration.expiry, now),
      source: 'official',
    }
    : null;

  const scheduledArbitration = options.arbitrationSchedule
    ? resolveArbitration(options.arbitrationSchedule, now)
    : null;
  const arbitration = scheduledArbitration?.current
    ? { ...scheduledArbitration.current, end: scheduledArbitration.current.expiry, source: 'schedule' }
    : officialArbitration;
  const nextArbitration = scheduledArbitration?.next
    ? { ...scheduledArbitration.next, end: scheduledArbitration.next.expiry }
    : null;
  const arbitrationUpcoming = [
    ...(scheduledArbitration?.next ? [{
      ...scheduledArbitration.next,
      end: scheduledArbitration.next.expiry,
    }] : []),
    ...(scheduledArbitration?.upcoming || []).map((item) => ({
      ...item,
      end: item.expiry,
    })),
  ];

  const bounties = normalizeBounties(raw, now);
  const fissures = normalizeFissures(raw, now);

  const weekly = [];
  if (sortie) {
    weekly.push({
      id: 'sortie',
      labelKey: 'weekly.sortie',
      end: sortie.end,
      remainingMs: remainingMs(sortie.end, now),
      detail: `${sortie.missions.length}`,
      anchor: 'sortie',
    });
  }
  if (archon) {
    weekly.push({
      id: 'archon',
      labelKey: 'weekly.archon',
      end: archon.end,
      remainingMs: remainingMs(archon.end, now),
      detail: `${archon.missions.length}`,
      anchor: 'archon',
    });
  }
  for (const archimedea of archimedeas) {
    weekly.push({
      id: archimedea.kind,
      labelKey: archimedea.kind === 'deep' ? 'weekly.deep' : 'weekly.temporal',
      end: archimedea.end,
      remainingMs: remainingMs(archimedea.end, now),
      detail: `${archimedea.missions.length}`,
      anchor: 'archimedea',
    });
  }
  if (raw.steelPath?.incursions) {
    weekly.push({
      id: 'steel',
      labelKey: 'weekly.steel',
      end: raw.steelPath.incursions.expiry,
      remainingMs: remainingMs(raw.steelPath.incursions.expiry, now),
      detail: '',
      anchor: 'weekly',
    });
  }
  if (nightwave?.weekly?.length) {
    const latest = nightwave.weekly.reduce((max, challenge) => {
      const time = toDate(challenge.end)?.getTime() || 0;
      return Math.max(max, time);
    }, 0);
    weekly.push({
      id: 'nightwave',
      labelKey: 'weekly.nightwave',
      end: latest ? new Date(latest).toISOString() : nightwave.end,
      remainingMs: latest ? Math.max(0, latest - now.getTime()) : remainingMs(nightwave.end, now),
      detail: `${nightwave.weekly.length}`,
      anchor: 'nightwave',
    });
  }
  weekly.sort((a, b) => (a.remainingMs ?? Infinity) - (b.remainingMs ?? Infinity));

  return {
    now: now.toISOString(),
    dailyReset: getDailyReset(now).toISOString(),
    weeklyReset: weeklyReset.toISOString(),
    cycles,
    darvo,
    voidTrader,
    sentientOutpost,
    globalUpgrades,
    nightwave,
    weekly,
    arbitration,
    nextArbitration,
    arbitrationUpcoming,
    alerts,
    invasions,
    events,
    circuit: normalizeCircuit(raw.duviriCycle),
    steelPath: normalizeSteelPath(raw.steelPath),
    sortie,
    archon,
    archimedeas,
    bounties,
    fissures,
    clanWeekly,
    counts: {
      alerts: alerts.length,
      invasions: invasions.length,
      events: events.length,
      activeFissures: fissures.normal.length + fissures.steel.length + fissures.storm.length,
      bounties: bounties.reduce((total, region) => total + region.jobs.length, 0),
    },
  };
}
