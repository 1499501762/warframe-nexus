import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDailyReset,
  getWeeklyReset,
  normalizeWorldstate,
} from '../public/js/normalize.js';

const NOW = new Date('2026-11-25T00:00:00.000Z');

function fixture() {
  return {
    timestamp: '2026-11-24T23:50:00.000Z',
    earthCycle: {
      activation: '2026-11-24T20:00:00.000Z',
      expiry: '2026-11-25T00:00:00.000Z',
      state: 'night',
    },
    cetusCycle: {
      activation: '2026-11-24T23:16:00.000Z',
      expiry: '2026-11-25T00:06:00.000Z',
      state: 'night',
    },
    vallisCycle: {
      activation: '2026-11-24T23:26:00.000Z',
      expiry: '2026-11-25T00:46:00.000Z',
      state: 'cold',
    },
    cambionCycle: {
      activation: '2026-11-24T23:16:00.000Z',
      expiry: '2026-11-25T00:06:00.000Z',
      state: 'vome',
    },
    zarimanCycle: {
      activation: '2026-11-24T23:36:00.000Z',
      expiry: '2026-11-25T00:06:00.000Z',
      state: 'corpus',
    },
    duviriCycle: {
      activation: '2026-11-24T23:00:00.000Z',
      expiry: '2026-11-25T01:00:00.000Z',
      state: 'anger',
    },
    calendar: {
      activation: '2026-11-23T00:00:00.000Z',
      expiry: '2026-11-30T00:00:00.000Z',
      season: 'Spring',
      yearIteration: 25,
    },
    dailyDeals: [{
      item: 'Viper',
      uniqueName: '/Lotus/StoreItems/Weapons/Grineer/GrineerPistol/GrineerLightPistol',
      discount: 10,
      originalPrice: 125,
      salePrice: 112,
      total: 500,
      sold: 0,
      expiry: '2026-11-25T23:00:00.000Z',
    }],
    nightwave: {
      season: 18,
      expiry: '2027-03-08T00:00:00.000Z',
      activeChallenges: [
        {
          title: 'One shot',
          desc: 'Kill two enemies',
          reputation: 1000,
          isDaily: true,
          expiry: '2026-11-25T00:05:00.000Z',
        },
        {
          title: 'Placeholder',
          desc: '[PH] Not ready',
          reputation: 4500,
          isDaily: false,
          expiry: '2026-11-30T00:00:00.000Z',
        },
        {
          title: 'Weekly real',
          desc: 'Do the thing',
          reputation: 4500,
          isDaily: false,
          expiry: '2026-11-30T00:00:00.000Z',
        },
      ],
    },
    alerts: [
      {
        id: 'active',
        activation: '2026-11-24T00:00:00.000Z',
        expiry: '2026-11-26T00:00:00.000Z',
        tag: 'LotusGift',
        mission: {
          node: 'Cinxia (Ceres)',
          type: 'Interception',
          typeKey: 'Interception',
          faction: 'Grineer',
          factionKey: 'Grineer',
          minEnemyLevel: 20,
          maxEnemyLevel: 30,
          reward: {
            credits: 10000,
            items: [],
            countedItems: [{ key: 'Exilus Warframe Adapter', type: 'Exilus Warframe Adapter', count: 1 }],
          },
        },
      },
      {
        id: 'expired',
        activation: '2026-11-20T00:00:00.000Z',
        expiry: '2026-11-24T00:00:00.000Z',
        mission: {},
      },
    ],
    invasions: [
      {
        id: 'inv',
        node: 'Telesto (Saturn)',
        desc: 'Corpus Siege',
        completed: false,
        completion: 70,
        requiredRuns: 47000,
        vsInfestation: false,
        attacker: { faction: 'Corpus', factionKey: 'Corpus', reward: { credits: 0, items: [], countedItems: [{ key: 'Fieldron', type: 'Fieldron', count: 3 }] } },
        defender: { faction: 'Grineer', factionKey: 'Grineer', reward: { credits: 0, items: [], countedItems: [] } },
      },
      {
        id: 'done',
        node: 'Done (Earth)',
        completed: true,
        completion: 100,
        attacker: {},
        defender: {},
      },
    ],
    events: [],
    sortie: {
      id: 'sortie',
      activation: '2026-11-24T17:00:00.000Z',
      expiry: '2026-11-25T17:00:00.000Z',
      boss: 'Corrupted Vor',
      faction: 'Corrupted',
      factionKey: 'Corrupted',
      variants: [
        { node: 'Hepit (Void)', type: 'Mobile Defense', typeKey: 'Mobile Defense', modifier: 'Energy Reduction', modifierDescription: 'Maximum Warframe Energy capacity is quartered.' },
        { node: 'Taranis (Void)', type: 'Interception', typeKey: 'Interception', modifier: 'Enemy Elemental Enhancement: Heat', modifierDescription: 'Enemies deal increased Heat damage.' },
        { node: 'Ani (Void)', type: 'Extermination', typeKey: 'Extermination', modifier: 'Enemy Physical Enhancement: Impact', modifierDescription: 'Enemies can deal enhanced impact damage.' },
      ],
    },
    archonHunt: {
      id: 'archon',
      activation: '2026-11-23T00:00:00.000Z',
      expiry: '2026-11-30T00:00:00.000Z',
      boss: 'Archon Boreal',
      faction: 'Narmer',
      factionKey: 'Narmer',
      missions: [
        { node: 'Cervantes (Earth)', type: 'Spy', typeKey: 'Spy' },
        { node: 'Everest (Earth)', type: 'Defense', typeKey: 'Defense' },
        { node: 'Oro (Earth)', type: 'Assassination', typeKey: 'Assassination' },
      ],
    },
    archimedeas: [
      {
        typeKey: 'C T_ L A B',
        activation: '2026-11-23T00:00:00.000Z',
        expiry: '2026-11-30T00:00:00.000Z',
        missions: [{
          faction: 'Man in the Wall',
          factionKey: 'Man in the Wall',
          missionType: 'Defense',
          missionTypeKey: 'Defense',
          deviation: { name: 'Eroding Senses', description: 'A description' },
          risks: [{ name: 'Fortified Foes', description: 'A risk', isHard: true }],
        }],
        personalModifiers: [{ name: 'Permanent Injury', description: 'A modifier' }],
      },
      {
        typeKey: 'C T_ H E X',
        activation: '2026-11-23T00:00:00.000Z',
        expiry: '2026-11-30T00:00:00.000Z',
        missions: [{
          faction: 'Techrot',
          factionKey: 'Techrot',
          missionType: 'Extermination',
          missionTypeKey: 'Extermination',
          deviation: { name: 'Growth Hormones', description: '' },
          risks: [],
        }],
        personalModifiers: [],
      },
    ],
    steelPath: {
      incursions: {
        activation: '2026-11-24T00:00:00.000Z',
        expiry: '2026-11-25T00:00:00.000Z',
      },
    },
    syndicateMissions: [
      {
        syndicateKey: 'Ostrons',
        expiry: '2026-11-25T00:06:00.000Z',
        jobs: [
          {
            id: 'job',
            type: 'Cleanse the Land',
            enemyLevels: [5, 15],
            standingStages: [400, 400, 400],
            minMR: 0,
            expiry: '2026-11-25T00:06:00.000Z',
            rewardPoolDrops: [
              { item: 'Redirection', rarity: 'Common', chance: 20, count: 1 },
              { item: 'Gara Chassis Blueprint', rarity: 'Rare', chance: 7.5, count: 1 },
            ],
          },
        ],
      },
      { syndicateKey: 'Cavia', expiry: '2026-11-25T00:06:00.000Z', jobs: [] },
    ],
    fissures: [
      {
        id: 'normal',
        activation: '2026-11-24T23:00:00.000Z',
        expiry: '2026-11-25T00:20:00.000Z',
        node: 'Stephano (Uranus)',
        missionType: 'Defense',
        missionTypeKey: 'Defense',
        enemy: 'Grineer',
        enemyKey: 'Grineer',
        tier: 'Meso',
        tierNum: 2,
        isHard: false,
        isStorm: false,
      },
      {
        id: 'steel',
        activation: '2026-11-24T23:00:00.000Z',
        expiry: '2026-11-25T00:30:00.000Z',
        node: 'Taveuni (Kuva Fortress)',
        missionType: 'Survival',
        missionTypeKey: 'Survival',
        enemy: 'Grineer',
        enemyKey: 'Grineer',
        tier: 'Requiem',
        tierNum: 5,
        isHard: true,
        isStorm: false,
      },
      {
        id: 'storm',
        activation: '2026-11-24T23:00:00.000Z',
        expiry: '2026-11-25T00:40:00.000Z',
        node: 'Sambir Cloud (Veil)',
        missionType: 'Skirmish',
        missionTypeKey: 'Skirmish',
        enemy: 'Corpus',
        enemyKey: 'Corpus',
        tier: 'Axi',
        tierNum: 4,
        isHard: true,
        isStorm: true,
      },
      {
        id: 'expired',
        activation: '2026-11-24T20:00:00.000Z',
        expiry: '2026-11-24T21:00:00.000Z',
        isHard: false,
        isStorm: false,
      },
    ],
  };
}

test('daily reset is the next UTC midnight', () => {
  assert.equal(getDailyReset(NOW).toISOString(), '2026-11-26T00:00:00.000Z');
});

test('weekly reset is the next Monday 00:00 UTC', () => {
  assert.equal(getWeeklyReset(NOW).toISOString(), '2026-11-30T00:00:00.000Z');
  assert.equal(
    getWeeklyReset(new Date('2026-11-30T00:00:00.000Z')).toISOString(),
    '2026-12-07T00:00:00.000Z',
  );
  assert.equal(
    getWeeklyReset(new Date('2026-11-29T23:59:00.000Z')).toISOString(),
    '2026-11-30T00:00:00.000Z',
  );
});

test('cycles and Darvo deal are normalised', () => {
  const model = normalizeWorldstate(fixture(), NOW);
  assert.equal(model.cycles.length, 7);
  assert.equal(model.cycles[0].state, 'night');
  assert.equal(model.cycles[5].state, 'anger');
  assert.equal(model.cycles[6].id, 'hollvania');
  assert.equal(model.cycles[6].state, 'spring');
  assert.equal(model.darvo.item, 'Viper');
  assert.equal(
    model.darvo.uniqueName,
    '/Lotus/StoreItems/Weapons/Grineer/GrineerPistol/GrineerLightPistol',
  );
  assert.equal(model.darvo.salePrice, 112);

  const fall = fixture();
  fall.calendar.season = 'Fall';
  assert.equal(normalizeWorldstate(fall, NOW).cycles[6].state, 'fall');
});

test('Tau fissure nodes use official display names and drop placeholder factions', () => {
  const raw = fixture();
  raw.fissures = [
    {
      id: 'tau-124',
      node: 'TauNode124',
      nodeKey: '',
      missionType: 'Survival',
      missionTypeKey: 'MT_SURVIVAL',
      enemy: 'TauNode124',
      enemyKey: '',
      tier: 'Omnia',
      tierNum: 6,
      expiry: '2026-11-25T00:15:00.000Z',
    },
    {
      id: 'tau-155',
      node: 'TauNode155',
      nodeKey: '',
      missionType: 'Defense',
      missionTypeKey: 'MT_DEFENSE',
      enemy: 'TauNode155',
      enemyKey: '',
      tier: 'Omnia',
      tierNum: 6,
      expiry: '2026-11-25T00:20:00.000Z',
    },
    {
      id: 'tau-156',
      node: 'TauNode156',
      nodeKey: '',
      missionType: 'Convoy_defense',
      missionTypeKey: 'MT_CONVOY',
      enemy: 'TauNode156',
      enemyKey: '',
      tier: 'Omnia',
      tierNum: 6,
      expiry: '2026-11-25T00:25:00.000Z',
    },
  ];
  const model = normalizeWorldstate(raw, NOW);
  assert.equal(model.fissures.normal[0].node, 'Ooid (Perita)');
  assert.equal(model.fissures.normal[0].enemy, 'Sump Dazannah');
  assert.equal(model.fissures.normal[1].node, 'Coral (Perita)');
  assert.equal(model.fissures.normal[1].enemy, 'Sump Dazannah');
  assert.equal(model.fissures.normal[2].node, 'Basalt (Perita)');
  assert.equal(model.fissures.normal[2].missionType, 'Convoy');
  assert.equal(model.fissures.normal[2].enemy, 'Sump Dazannah');
});

test('TauNode104 uses the Fornax Void Cascade label and faction', () => {
  const raw = fixture();
  raw.fissures = [
    {
      id: 'tau-104',
      node: 'TauNode104',
      nodeKey: '',
      missionType: 'Void Cascade',
      missionTypeKey: 'Void Cascade',
      enemy: 'TauNode104',
      enemyKey: '',
      tier: 'Omnia',
      tierNum: 6,
      expiry: '2026-11-25T00:15:00.000Z',
    },
  ];
  const model = normalizeWorldstate(raw, NOW);
  assert.equal(model.fissures.normal[0].node, 'Void Cascade (Fornax)');
  assert.equal(model.fissures.normal[0].enemy, 'Fornax Drowners');
  assert.equal(model.fissures.normal[0].enemyKey, 'FC_TAU_SENTIENT');
});

test('Clan weekly vault weeks and reward tiers are normalized', () => {
  const raw = fixture();
  raw.clanWeekly = {
    weeks: [
      {
        week: 672,
        bonusRegion: 'Deep Space',
        regionUniqueName: '/Lotus/Language/Locations/DeepSpace',
        rewards: [
          { pointsRequired: 2000, reward: 'Kuva', uniqueName: '/Lotus/StoreItems/Types/Items/MiscItems/Kuva', count: 21000, isClaimed: false },
          { pointsRequired: 500, reward: 'Fieldron', uniqueName: '/Lotus/StoreItems/Types/Items/Research/EnergyComponent', count: 5, isClaimed: true },
        ],
      },
      {
        week: 671,
        bonusRegion: 'Mercury',
        regionUniqueName: '/Lotus/Language/Locations/Mercury',
        rewards: [
          { pointsRequired: 1000, reward: 'Distill Points', uniqueName: '/Lotus/StoreItems/Types/Items/MiscItems/DistillPoints', count: 100, isClaimed: false },
        ],
      },
    ],
  };
  const model = normalizeWorldstate(raw, NOW);
  assert.deepEqual(model.clanWeekly.weeks.map((week) => week.week), [671, 672]);
  assert.equal(model.clanWeekly.updatedAt, '2026-11-23T00:00:00.000Z');
  assert.equal(model.clanWeekly.expiresAt, '2026-11-30T00:00:00.000Z');
  assert.equal(model.clanWeekly.weeks[0].bonusRegion, 'Mercury');
  assert.equal(model.clanWeekly.weeks[0].rewards[0].pointsRequired, 1000);
  assert.deepEqual(
    model.clanWeekly.weeks[1].rewards.map((reward) => [reward.pointsRequired, reward.reward, reward.count, reward.isClaimed]),
    [
      [500, 'Fieldron', 5, true],
      [2000, 'Kuva', 21000, false],
    ],
  );
});

test('Clan weekly vault normalization is empty without source weeks', () => {
  const model = normalizeWorldstate(fixture(), NOW);
  assert.deepEqual(model.clanWeekly, {
    weeks: [],
    updatedAt: '2026-11-23T00:00:00.000Z',
    expiresAt: '2026-11-30T00:00:00.000Z',
  });
});

test('Fusion Bundle rewards normalize to their effective Endo amount', () => {
  const raw = fixture();
  raw.clanWeekly = {
    weeks: [
      {
        week: 672,
        bonusRegion: 'Deep Space',
        regionUniqueName: '/Lotus/Language/Locations/DeepSpace',
        rewards: [
          {
            pointsRequired: 1500,
            reward: 'Uncommon Fusion Bundle',
            uniqueName: '/Lotus/StoreItems/Upgrades/Mods/FusionBundles/UncommonFusionBundle',
            count: 60,
            isClaimed: false,
          },
          {
            pointsRequired: 2000,
            reward: 'Uncommon Fusion Bundle',
            uniqueName: '',
            count: 2,
            isClaimed: false,
          },
          {
            pointsRequired: 500,
            reward: 'Rare Fusion Bundle',
            uniqueName: '/Lotus/StoreItems/Upgrades/Mods/FusionBundles/RareFusionBundle',
            count: 3,
            isClaimed: false,
          },
          {
            pointsRequired: 1000,
            reward: 'Common Fusion Bundle',
            uniqueName: '/Lotus/StoreItems/Upgrades/Mods/FusionBundles/CommonFusionBundle',
            count: 4,
            isClaimed: false,
          },
        ],
      },
    ],
  };

  const model = normalizeWorldstate(raw, NOW);
  assert.deepEqual(
    model.clanWeekly.weeks[0].rewards.map((reward) => [reward.pointsRequired, reward.reward, reward.count]),
    [
      [500, 'Endo', 240],
      [1000, 'Endo', 60],
      [1500, 'Endo', 3000],
      [2000, 'Endo', 100],
    ],
  );
});

test('static arbitration schedule fills current and next arbitration', () => {
  const start = Math.floor(NOW.getTime() / 1000) - 1800;
  const schedule = {
    entries: [
      [start, 'SolNode1'],
      [start + 3600, 'SolNode2'],
      [start + 7200, 'SolNode3'],
    ],
    nodes: {
      SolNode1: 'Hepit (Void)',
      SolNode2: 'Taranis (Void)',
      SolNode3: 'Ani (Void)',
    },
  };
  const model = normalizeWorldstate(fixture(), NOW, { arbitrationSchedule: schedule });
  assert.equal(model.arbitration.source, 'schedule');
  assert.equal(model.arbitration.node, 'Hepit (Void)');
  assert.ok(model.arbitration.end, 'current arbitration must have an end timestamp');
  assert.equal(model.nextArbitration.node, 'Taranis (Void)');
  assert.equal(model.arbitrationUpcoming[0].node, 'Taranis (Void)');
  assert.equal(model.arbitrationUpcoming[1].node, 'Ani (Void)');
});

test('expired alerts and completed invasions are removed', () => {
  const model = normalizeWorldstate(fixture(), NOW);
  assert.equal(model.alerts.length, 1);
  assert.equal(model.alerts[0].node, 'Cinxia (Ceres)');
  assert.equal(model.alerts[0].reward.credits, 10000);
  assert.equal(model.invasions.length, 1);
  assert.equal(model.invasions[0].completion, 70);
});

test('Nightwave placeholder challenges are hidden', () => {
  const model = normalizeWorldstate(fixture(), NOW);
  assert.equal(model.nightwave.daily.length, 1);
  assert.equal(model.nightwave.weekly.length, 1);
  assert.equal(model.nightwave.weekly[0].title, 'Weekly real');
  assert.equal(model.weekly.some((item) => item.id === 'nightwave'), true);
});

test('sortie, Archon Hunt, and both Archimedeas are classified', () => {
  const model = normalizeWorldstate(fixture(), NOW);
  assert.equal(model.sortie.missions.length, 3);
  assert.equal(model.archon.missions.length, 3);
  assert.equal(model.archimedeas.length, 2);
  assert.equal(model.archimedeas[0].kind, 'deep');
  assert.equal(model.archimedeas[1].kind, 'temporal');
});

test('fissures are split into normal, Steel Path, and Void Storms', () => {
  const model = normalizeWorldstate(fixture(), NOW);
  assert.equal(model.fissures.normal.length, 1);
  assert.equal(model.fissures.steel.length, 1);
  assert.equal(model.fissures.storm.length, 1);
  assert.equal(model.fissures.storm[0].tierKey, 'Axi');
  assert.equal(model.counts.activeFissures, 3);
});

test('fissures are ordered by era within each group', () => {
  const eras = ['Omnia', 'Axi', 'Lith', 'Requiem', 'Neo', 'Meso'];
  const raw = fixture();
  raw.fissures = eras.map((tier, index) => ({
    id: tier,
    activation: '2026-11-24T23:00:00.000Z',
    expiry: '2026-11-25T00:30:00.000Z',
    node: `${tier} (Void)`,
    missionType: 'Defense',
    missionTypeKey: 'Defense',
    enemy: 'Corrupted',
    enemyKey: 'Corrupted',
    tier,
    tierNum: ['Lith', 'Meso', 'Neo', 'Axi', 'Requiem', 'Omnia'].indexOf(tier) + 1,
    isHard: false,
    isStorm: false,
    order: index,
  }));
  const model = normalizeWorldstate(raw, NOW);
  assert.deepEqual(
    model.fissures.normal.map((fissure) => fissure.tierKey),
    ['Lith', 'Meso', 'Neo', 'Axi', 'Requiem', 'Omnia'],
  );
});

test('void trader, Sentient anomaly, and global boosts normalize', () => {
  const raw = {
    voidTraders: [{
      character: 'Baro Ki\'Teer',
      location: 'Larunda Relay (Mercury)',
      activation: '2026-11-24T14:00:00.000Z',
      expiry: '2026-11-26T14:00:00.000Z',
      inventory: [{ item: 'Primed Continuity', ducats: 350, credits: 100000 }],
    }],
    sentientOutposts: {
      active: true,
      activation: '2026-11-24T23:30:00.000Z',
      expiry: '2026-11-25T00:30:00.000Z',
      mission: { node: 'Nsu Grid (Veil)', faction: 'Grineer', type: 'Skirmish' },
    },
    globalUpgrades: [{
      id: 'boost-1',
      upgrade: 'Resource Drop Chance',
      operation: 'Multiply',
      operationSymbol: 'x',
      upgradeOperationValue: 2,
      activation: '2026-11-24T00:00:00.000Z',
      expiry: '2026-11-26T00:00:00.000Z',
    }],
  };
  const model = normalizeWorldstate(raw, NOW);
  assert.equal(model.voidTrader.active, true);
  assert.equal(model.voidTrader.inventory[0].name, 'Primed Continuity');
  assert.equal(model.sentientOutpost.node, 'Nsu Grid (Veil)');
  assert.equal(model.globalUpgrades[0].value, 2);
  assert.equal(model.globalUpgrades[0].end, '2026-11-26T00:00:00.000Z');
});

test('void trader shows the next arrival when it is not active', () => {
  const model = normalizeWorldstate({
    voidTraders: [{
      character: 'Baro Ki\'Teer',
      location: 'Larunda Relay (Mercury)',
      activation: '2026-11-27T14:00:00.000Z',
      expiry: '2026-11-29T14:00:00.000Z',
      inventory: [],
    }],
  }, NOW);
  assert.equal(model.voidTrader.active, false);
  assert.equal(model.voidTrader.activation, '2026-11-27T14:00:00.000Z');
});

test('event details normalize rewards, jobs, progress, and locations', () => {
  const model = normalizeWorldstate({
    events: [{
      id: 'razorback',
      activation: '2026-11-24T00:00:00.000Z',
      expiry: '2026-11-26T00:00:00.000Z',
      description: 'Razorback Armada',
      tooltip: 'A Corpus armada threatens the relay.',
      node: 'Birog',
      victimNode: 'Kronia Relay (Saturn)',
      faction: 'Corpus',
      health: 91.09,
      currentScore: 0,
      maximumScore: 3,
      rewards: [{
        items: ['Orokin Catalyst'],
        credits: 200000,
      }],
      jobs: [{
        type: 'Razorback',
        enemyLevels: [20, 30],
        standingStages: [100, 200],
        minMR: 5,
      }],
      archwingDrops: ['Cryptographic ALU'],
      affiliatedWith: 'Ostrons',
    }],
  }, NOW);
  const event = model.events[0];
  assert.equal(event.progress, 91.09);
  assert.equal(event.rewardCredits, 200000);
  assert.equal(event.rewards[0].label, 'Orokin Catalyst');
  assert.equal(event.jobs[0].minLevel, 20);
  assert.equal(event.jobs[0].maxStanding, 200);
  assert.equal(event.node, 'Kronia Relay (Saturn)');
  assert.equal(event.victimNode, 'Kronia Relay (Saturn)');
  assert.equal(event.extraDrops[0], 'Cryptographic ALU');
  assert.deepEqual(event.score, { current: 0, max: 3 });
});

test('bounties keep configured regions and sort rewards by rarity', () => {
  const model = normalizeWorldstate(fixture(), NOW);
  assert.equal(model.bounties.length, 7);
  const ostrons = model.bounties.find((region) => region.key === 'ostrons');
  assert.equal(ostrons.jobs.length, 1);
  assert.equal(ostrons.jobs[0].type, 'Cleanse the Land');
  assert.equal(ostrons.jobs[0].rewards[0].name, 'Gara Chassis Blueprint');
  const cavia = model.bounties.find((region) => region.key === 'cavia');
  assert.equal(cavia.jobs.length, 0);
});
