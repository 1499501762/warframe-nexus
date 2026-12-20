import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeWorldstate } from '../public/js/normalize.js';
import { createLocalizer } from '../public/js/localize.js';
import { languageString } from 'warframe-worldstate-data/utilities';

const NOW = new Date('2026-12-16T00:00:00.000Z');
const terms = JSON.parse(fs.readFileSync('public/data/terms.zh.json', 'utf8'));

function alertWithReward(countedItem) {
  return {
    alerts: [{
      id: 'gift',
      activation: '2026-12-15T00:00:00.000Z',
      expiry: '2026-12-17T00:00:00.000Z',
      mission: {
        node: 'Cambria (Earth)',
        type: 'Defense',
        typeKey: 'Defense',
        faction: 'Grineer',
        factionKey: 'Grineer',
        reward: {
          items: [],
          countedItems: Array.isArray(countedItem) ? countedItem : [countedItem],
          credits: 10000,
        },
      },
    }],
  };
}

test('alert reward names prefer API key over API type', () => {
  const model = normalizeWorldstate(alertWithReward({
    uniqueName: '/Lotus/Types/Recipes/WarframeRecipes/SentientSystemsComponent',
    type: 'Sentient Systems Component',
    key: 'Caliban Systems',
    count: 1,
  }), NOW);
  const item = model.alerts[0].reward.items[0];
  assert.equal(item.name, 'Caliban Systems');
  assert.equal(item.label, 'Caliban Systems');
  assert.equal(item.uniqueName, '/Lotus/Types/Recipes/WarframeRecipes/SentientSystemsComponent');
  assert.equal(item.count, 1);
});

test('reward localizer also prefers key for raw reward entries', () => {
  const loc = createLocalizer('zh', terms);
  const values = loc.reward({
    credits: 10000,
    items: [{ key: 'Caliban Systems', type: 'Sentient Systems Component', count: 1 }],
  });
  assert.deepEqual(values, ['10000 现金', 'Caliban 系统']);
});

test('installed official worldstate data resolves the real reward item key', () => {
  assert.equal(
    languageString('/Lotus/Types/Recipes/WarframeRecipes/SentientSystemsComponent'),
    'Caliban Systems',
  );
});

test('alert rewards use uniqueName to reach official Chinese names automatically', () => {
  const raw = alertWithReward([
    {
      uniqueName: '/Lotus/Types/Items/MiscItems/FormaUmbra',
      type: 'Forma Umbra',
      key: 'Forma Umbra',
      count: 1,
    },
    {
      uniqueName: '/Lotus/Types/Items/MiscItems/WeaponPrimaryArcaneUnlocker',
      type: 'Weapon Primary Arcane Unlocker',
      key: 'Weapon Primary Arcane Unlocker',
      count: 1,
    },
    {
      uniqueName: '/Lotus/Types/Gameplay/TauFornax/Resources/TauFornaxDogTagAce',
      type: 'Tau Fornax Dog Tag Ace',
      key: 'Tau Fornax Dog Tag Ace',
      count: 1,
    },
    {
      uniqueName: '/Lotus/Types/Gameplay/TauFornax/Resources/TauFornaxResourceChips',
      type: 'Tau Fornax Resource Chips',
      key: 'Tau Fornax Resource Chips',
      count: 20000,
    },
  ]);
  const model = normalizeWorldstate(raw, NOW);
  const loc = createLocalizer('zh', terms);
  assert.deepEqual(
    loc.reward(model.alerts[0].reward),
    ['10000 现金', 'Umbra Forma', '主要武器赋能槽连接器', '熔城联盟 A 牌', '20000 × 筹码'],
  );
});

test('Darvo deal names resolve from uniqueName instead of the raw English label', () => {
  const raw = {
    dailyDeals: [{
      item: 'Weapon Primary Arcane Unlocker',
      uniqueName: '/Lotus/Types/Items/MiscItems/WeaponPrimaryArcaneUnlocker',
      activation: '2026-12-15T00:00:00.000Z',
      expiry: '2026-12-17T00:00:00.000Z',
      originalPrice: 100,
      salePrice: 80,
      total: 100,
      sold: 0,
      discount: 20,
    }],
  };
  const model = normalizeWorldstate(raw, NOW);
  const loc = createLocalizer('zh', terms);
  assert.equal(model.darvo.uniqueName, '/Lotus/Types/Items/MiscItems/WeaponPrimaryArcaneUnlocker');
  assert.equal(loc.item(model.darvo.item, model.darvo.uniqueName), '主要武器赋能槽连接器');
});

test('China server Darvo bundle names resolve from uniqueName', () => {
  const raw = {
    dailyDeals: [{
      item: 'Dante Items Bundle',
      uniqueName: '/Lotus/Types/StoreItems/Packages/WarframeBundles/DanteItemsBundle',
      activation: '2026-12-20T06:00:00.000Z',
      expiry: '2026-12-21T08:00:00.000Z',
      originalPrice: 250,
      salePrice: 175,
      total: 50,
      sold: 0,
      discount: 30,
    }],
  };
  const model = normalizeWorldstate(raw, new Date('2026-12-20T12:00:00.000Z'));
  const loc = createLocalizer('zh', terms);
  assert.equal(loc.item(model.darvo.item, model.darvo.uniqueName), 'Dante 组合包');
});

test('invasion rewards resolve from uniqueName instead of the raw label', () => {
  const raw = {
    invasions: [{
      id: 'inv',
      node: 'Bode (Ceres)',
      completed: false,
      completion: 50,
      attacker: {
        faction: 'Corpus',
        factionKey: 'Corpus',
        reward: {
          items: [],
          countedItems: [{
            uniqueName: '/Lotus/Types/Items/Research/EnergyComponent',
            type: 'Raw Energy Reward',
            key: 'Raw Energy Reward',
            count: 3,
          }],
          credits: 0,
        },
      },
      defender: { faction: 'Grineer', factionKey: 'Grineer' },
    }],
  };
  const model = normalizeWorldstate(raw, NOW);
  const loc = createLocalizer('zh', terms);
  assert.equal(
    model.invasions[0].attacker.reward.items[0].uniqueName,
    '/Lotus/Types/Items/Research/EnergyComponent',
  );
  assert.deepEqual(loc.reward(model.invasions[0].attacker.reward), ['3 × 电磁力场装置']);
});

test('Void Trader inventory names resolve from uniqueName', () => {
  const raw = {
    voidTraders: [{
      character: "Baro Ki'Teer",
      location: 'Larunda Relay (Mercury)',
      activation: '2026-12-15T00:00:00.000Z',
      expiry: '2026-12-17T00:00:00.000Z',
      inventory: [{
        item: 'Weapon Primary Arcane Unlocker',
        uniqueName: '/Lotus/Types/Items/MiscItems/WeaponPrimaryArcaneUnlocker',
        ducats: 350,
        credits: 100000,
      }],
    }],
  };
  const model = normalizeWorldstate(raw, NOW);
  const loc = createLocalizer('zh', terms);
  assert.equal(
    model.voidTrader.inventory[0].uniqueName,
    '/Lotus/Types/Items/MiscItems/WeaponPrimaryArcaneUnlocker',
  );
  assert.equal(
    loc.item(model.voidTrader.inventory[0].name, model.voidTrader.inventory[0].uniqueName),
    '主要武器赋能槽连接器',
  );
});
