import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchRivenTradeData,
  isCompanionTradeWeapon,
  parseRivenTradeData,
  RIVEN_TRADE_COMPANION_WEAPONS,
  RIVEN_TRADE_WEAPON_ZH,
  RIVEN_TRADE_TYPE_KEYS,
  rivenTradeJsonText,
} from '../public/js/riven-trade.js';

const SAMPLE = `[
  {
    itemType: 'Rifle Riven Mod',
    compatibility: 'Ack & Brunt',
    rerolled: false,
    avg: 120.5,
    stddev: 20,
    min: 80,
    max: 200,
    pop: 4,
    median: 100
  },
  {
    itemType: 'Pistol Riven Mod',
    compatibility: null,
    rerolled: true,
    avg: 7,
    stddev: 0,
    min: 7,
    max: 7,
    pop: 1,
    median: 7
  }
]`;

test('weekly Riven data converts the official object literal without eval', () => {
  const json = rivenTradeJsonText(SAMPLE);
  assert.equal(JSON.parse(json)[0].itemType, 'Rifle Riven Mod');
  const rows = parseRivenTradeData(SAMPLE);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    itemType: 'Rifle Riven Mod',
    compatibility: 'Ack & Brunt',
    rerolled: false,
    avg: 120.5,
    stddev: 20,
    min: 80,
    max: 200,
    pop: 4,
    median: 100,
  });
  assert.equal(rows[1].compatibility, null);
  assert.equal(rows[1].rerolled, true);
});

test('Riven trade parser handles escaped apostrophes and trailing commas', () => {
  const source = `[
    { itemType: 'Rifle Riven Mod', compatibility: 'Kuva Lich\\'s Rifle', rerolled: true, avg: 1, min: 1, max: 1, pop: 1, median: 1, },
  ]`;
  const [row] = parseRivenTradeData(source);
  assert.equal(row.compatibility, "Kuva Lich's Rifle");
  assert.equal(row.itemType, 'Rifle Riven Mod');
});

test('companion weapon names in trade data have official Chinese names', () => {
  for (const [english, chinese] of Object.entries(RIVEN_TRADE_WEAPON_ZH)) {
    assert.ok(english, 'empty English weapon name');
    assert.match(chinese, /[\u3400-\u9fff]/u, english);
  }
  assert.equal(RIVEN_TRADE_WEAPON_ZH.Verglas, '冰凇');
  assert.equal(RIVEN_TRADE_WEAPON_ZH['Vinquibus (Melee)'], '制胜者（近战）');
});

test('Riven trade parser rejects non-array payloads', () => {
  assert.throws(() => parseRivenTradeData('{}'), /must be an array/);
  assert.throws(() => parseRivenTradeData('not data'), /Invalid Riven trade data/);
});

test('companion Riven filter covers the 18 companion weapons without replacing base types', () => {
  assert.equal(RIVEN_TRADE_COMPANION_WEAPONS.length, 18);
  for (const name of RIVEN_TRADE_COMPANION_WEAPONS) {
    assert.equal(isCompanionTradeWeapon(name), true, name);
    assert.ok(RIVEN_TRADE_WEAPON_ZH[name], name);
  }
  assert.equal(isCompanionTradeWeapon('Verglas'), true);
  assert.equal(isCompanionTradeWeapon('Vinquibus (Melee)'), false);
});

test('Riven trade fetch uses Last-Modified and validates rows', async () => {
  const result = await fetchRivenTradeData(async () => ({
    ok: true,
    text: async () => SAMPLE,
    headers: new Headers({ 'Last-Modified': 'Mon, 07 Dec 2026 01:00:03 GMT' }),
  }));
  assert.equal(result.rows.length, 2);
  assert.equal(result.updatedAt.toISOString(), '2026-12-07T01:00:03.000Z');
  assert.equal(RIVEN_TRADE_TYPE_KEYS['Rifle Riven Mod'], 'riven.type.rifle');
});

test('new Tau weapons in the weekly trade payload use official Chinese names', () => {
  assert.equal(RIVEN_TRADE_WEAPON_ZH.Dabormu, '达博姆');
  assert.equal(RIVEN_TRADE_WEAPON_ZH['Rain & Shine'], '阴晴');
  assert.equal(RIVEN_TRADE_WEAPON_ZH['Stena-Zix'], '斯特纳-齐克斯');
  assert.equal(RIVEN_TRADE_WEAPON_ZH.Vondar, '万噩');
});

test('trade data keeps the Kitgun classification separate from OCR', () => {
  assert.equal(RIVEN_TRADE_TYPE_KEYS['Kitgun Riven Mod'], 'riven.type.kitgun');
  assert.equal(RIVEN_TRADE_TYPE_KEYS['Zaw Riven Mod'], 'riven.type.zaw');
});
