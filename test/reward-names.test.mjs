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
          countedItems: [countedItem],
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
