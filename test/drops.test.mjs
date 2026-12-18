import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { chooseDropResultMode, searchDrops } from '../public/js/drops-search.js';

const data = JSON.parse(fs.readFileSync(new URL('../public/data/drops.json', import.meta.url), 'utf8'));

test('drop table metadata points at the official source', () => {
  assert.equal(data.meta.source, 'https://www.warframe.com/droptables');
  assert.ok(data.meta.items > 2500, `unexpected item count: ${data.meta.items}`);
  assert.ok(data.meta.records > 40000, `unexpected record count: ${data.meta.records}`);
  assert.ok(data.meta.lastUpdate);
});

test('every drop item has at least one valid source', () => {
  for (const item of data.items) {
    assert.ok(item.en, 'item is missing its English name');
    assert.ok(item.zh, `${item.en} is missing its Chinese display name`);
    assert.ok(Array.isArray(item.sources) && item.sources.length > 0, `${item.en} has no sources`);
    for (const source of item.sources) {
      assert.ok(source.source, `${item.en} has a source without a name`);
      assert.ok(Number.isFinite(source.chance) && source.chance > 0 && source.chance <= 100, `${item.en} has an invalid chance`);
      assert.ok(source.category, `${item.en} has a source without a category`);
      assert.ok(source.categoryZh, `${item.en} has a source without a Chinese category`);
      if (source.dropChance != null) {
        assert.ok(source.dropChance > 0, `${item.en} has an invalid drop chance`);
      }
    }
  }
});

test('common items are searchable by English and Chinese names', () => {
  const forma = data.items.find((item) => item.en === 'Forma');
  assert.ok(forma);
  assert.ok(forma.sources.some((source) => source.chance === 100));

  const serration = data.items.find((item) => item.en === 'Serration');
  assert.ok(serration);
  assert.equal(serration.zh, '膛线');
  assert.ok(serration.sources.some((source) => source.source === 'Nauseous Void Shade'));

  const relic = data.items.find((item) => item.en === 'Axi A24 Relic');
  assert.ok(relic);
  assert.equal(relic.zh, '后纪 A24 遗物');

  const chassis = data.items.find((item) => item.en === 'Excalibur Chassis Blueprint');
  assert.ok(chassis);
  assert.equal(chassis.zh, 'Excalibur 机体 蓝图');

  for (const item of data.items.filter((entry) => /blueprint/i.test(entry.en))) {
    assert.ok(item.zh.endsWith(' 蓝图'), `${item.en} has incorrect Blueprint spacing`);
    assert.ok(!item.zh.includes('  '), `${item.en} has repeated spaces`);
  }

  assert.equal(data.items.find((item) => item.en === '100 Endo').zh, '100 内融核心');
  assert.equal(data.items.find((item) => item.en === '10 × Circuits').zh, '10 × 电路');
  assert.equal(data.items.find((item) => item.en === '1500 Credits Cache').zh, '1500 现金匣');
  assert.equal(data.items.find((item) => item.en === '2 × Forma').zh, '2 × Forma');
  assert.ok(
    data.items.filter((item) => /[\u4e00-\u9fff]/.test(item.zh)).length > data.items.length - 15,
    'too many items are missing Chinese names',
  );
});

test('location search returns every drop from that location', () => {
  const result = searchDrops(data, 'Cambria', 30);
  const expected = data.items.filter((item) => item.sources.some((source) => (
    source.source.includes('Earth/Cambria')
  )));
  assert.equal(result.locationMatches, expected.length);
  assert.ok(result.locationMatches > 0);
  assert.equal(result.locationItems.length, expected.length);
  assert.equal(result.items.length, expected.length);
  for (const item of expected) {
    const match = result.locationItems.find((entry) => entry.item === item);
    assert.ok(match, item.en);
    assert.ok(match.sources.length > 0);
    assert.ok(match.sources.every((source) => source.source.includes('Cambria')));
  }
});

test('location search is not capped at the item-search limit', () => {
  const result = searchDrops(data, 'Saturn', 30);
  const expected = data.items.filter((item) => item.sources.some((source) => (
    source.source.includes('Saturn')
  )));
  assert.ok(result.locationMatches > 30);
  assert.equal(result.locationMatches, expected.length);
  for (const item of expected) {
    assert.ok(result.items.some((entry) => entry.item === item), item.en);
  }
});

test('location search supports partial location names', () => {
  const result = searchDrops(data, 'Camb', 30);
  assert.ok(result.locationMatches > 0);
  assert.ok(result.items.some((entry) => (
    entry.sources.some((source) => source.source.includes('Cambria'))
  )));
});

test('location search accepts Chinese location names', () => {
  const english = searchDrops(data, 'Earth/Cambria', 30);
  const chinese = searchDrops(data, '地球/Cambria', 30);
  assert.equal(chinese.locationMatches, english.locationMatches);
  assert.deepEqual(
    chinese.items.map((entry) => entry.item.en).sort(),
    english.items.map((entry) => entry.item.en).sort(),
  );
});

test('exact item names and location drops can both be shown', () => {
  const result = searchDrops(data, 'Kuva', 30);
  assert.equal(result.items[0].item.en, 'Kuva');
  assert.ok(result.locationMatches > 30);
  const expected = data.items.filter((item) => item.sources.some((source) => (
    source.source.includes('Kuva')
  )));
  for (const item of expected) {
    assert.ok(result.items.some((entry) => entry.item === item), item.en);
  }
});

test('item-name searches do not accidentally become location searches', () => {
  const result = searchDrops(data, 'Forma', 30);
  assert.equal(result.items[0].item.en, 'Forma');
  assert.equal(result.locationMatches, 0);
  assert.equal(result.items.length, 1);
});

test('single-character item queries do not trigger the location table', () => {
  const result = searchDrops(data, 'a', 30);
  assert.equal(result.locationMatches, 0);
  assert.equal(result.locationItems.length, 0);
  assert.equal(result.items.length, 30);
});

test('location table rarity labels are localized in Chinese', () => {
  const zh = JSON.parse(fs.readFileSync(new URL('../public/locales/zh-CN.json', import.meta.url), 'utf8'));
  assert.equal(zh['drops.rarity.common'], '常见');
  assert.equal(zh['drops.rarity.uncommon'], '罕见');
  assert.equal(zh['drops.rarity.rare'], '稀有');
  assert.equal(zh['drops.rarity.veryCommon'], '非常常见');
  assert.equal(zh['drops.rarity.legendary'], '传说');
  assert.equal(zh['drops.rarity.ultraRare'], '超稀有');
});

test('Steel Essence search prioritizes the matching item over a source label', () => {
  const result = searchDrops(data, '\u94a2\u94c1\u7cbe\u534e', 30);
  assert.equal(result.hasExactItemMatch, true);
  assert.equal(chooseDropResultMode(result), 'items');
  assert.deepEqual(result.itemResults.map((entry) => entry.item.en), ['Steel Essence']);
  const expected = data.items.find((item) => item.en === 'Steel Essence');
  assert.equal(result.itemResults[0].sources.length, expected.sources.length);
  assert.ok(result.itemResults[0].sources.length >= 14);
  assert.equal(result.locationMatches, 1);
});

test('dominant item-name matches stay on item results instead of opening a location table', () => {
  const result = searchDrops(data, 'Prime', 30);
  assert.equal(chooseDropResultMode(result), 'items');
  assert.ok(result.itemMatches > 100);
  assert.ok(result.itemMatches > result.locationMatches);
  assert.equal(result.itemResults.length, 30);
});

test('Saturn keeps its location table while exposing item results for the switch', () => {
  const result = searchDrops(data, 'Saturn', 30);
  assert.equal(chooseDropResultMode(result), 'location');
  assert.ok(result.locationMatches > 30);
  assert.ok(result.itemResults.length > 0);
});
