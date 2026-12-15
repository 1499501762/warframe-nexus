import test from 'node:test';
import assert from 'node:assert/strict';
import { inferRivenType, normalizeScanEntries, parseRivenScan } from '../public/js/riven-scan.js';
import { findRivenWeapon, RIVEN_WEAPONS } from '../public/js/riven-weapons.js';
import { RIVEN_TRADE_WEAPON_ZH } from '../public/js/riven-trade.js';
import {
  RIVEN_ANALYSIS_TYPE_ORDER,
  RIVEN_STAT_META,
  RIVEN_TYPES,
  RIVEN_TYPE_ORDER,
} from '../public/js/riven-data.js';
import { RIVEN_SPLICE_META, RIVEN_SPLICE_TYPES } from '../public/js/riven-splice-data.js';

const statTypes = {};
for (const type of RIVEN_TYPE_ORDER) {
  for (const tag of Object.keys({ ...RIVEN_TYPES[type], ...RIVEN_SPLICE_TYPES[type] })) {
    (statTypes[tag] ||= []).push(type);
  }
}
const infer = (statTags, preferred = []) => inferRivenType({
  statTags,
  availableTypes: statTypes,
  typeOrder: RIVEN_TYPE_ORDER,
  preferred,
});

const labels = [
  ['伤害', 'WeaponDamageAmountMod'],
  ['冲击伤害', 'WeaponImpactDamageMod'],
  ['穿刺伤害', 'WeaponArmorPiercingDamageMod'],
  ['弹药最大值', 'WeaponAmmoMaxMod'],
  ['暴击伤害', 'WeaponCritDamageMod'],
  ['攻击速度', 'WeaponFireRateMod'],
];

const types = [
  ['步枪', 'rifle'],
  ['近战', 'melee'],
];

test('parses a normal Riven card with four stats', () => {
  const result = parseRivenScan(`
    Cernos
    Visi-magnacak
    +202.7% 伤害
    冲击伤害 +139.6%
    穿刺伤害
    +122.1%
    -45.4% 弹药最大值
  `, { labels, typeLabels: types });

  assert.equal(result.weapon, 'Cernos');
  assert.equal(result.positive.length, 3);
  assert.deepEqual(result.positive.map((entry) => entry.tag), [
    'WeaponDamageAmountMod',
    'WeaponImpactDamageMod',
    'WeaponArmorPiercingDamageMod',
  ]);
  assert.equal(result.negative.tag, 'WeaponAmmoMaxMod');
  assert.equal(result.negative.value, '-45.4%');
});

test('uses the fourth stat as a negative when OCR loses the minus sign', () => {
  const result = parseRivenScan(`
    步枪
    +100% 伤害
    +50% 暴击伤害
    +40% 攻击速度
    45.4% 弹药最大值
  `, { labels, typeLabels: types });

  assert.equal(result.type, 'rifle');
  assert.equal(result.positive.length, 3);
  assert.equal(result.negative.tag, 'WeaponAmmoMaxMod');
});

test('matches a recognized weapon to its Riven category', () => {
  assert.equal(findRivenWeapon('Cernos')?.type, 'rifle');
  assert.equal(findRivenWeapon('Dragon Nikana')?.type, 'melee');
});

const normalize = (positive, negative) => normalizeScanEntries(
  { positive, negative },
  {
    getMeta: (tag) => RIVEN_STAT_META[tag] || RIVEN_SPLICE_META[tag],
    getBase: (tag) => RIVEN_TYPES.melee[tag],
  },
);

test('repairs a missing minus on the fourth negative entry', () => {
  const result = normalize(
    [{ tag: 'WeaponMeleeDamageMod', value: '+202.6%' }],
    { tag: 'SlideAttackCritChanceMod', value: '115%' },
  );
  assert.equal(result.negative.value, '-115%');
});

test('keeps recoil in the correct positive or negative section', () => {
  const positiveRecoil = normalize([], { tag: 'WeaponRecoilReductionMod', value: '-162%' });
  assert.equal(positiveRecoil.positive[0].value, '-162%');
  assert.equal(positiveRecoil.negative, null);

  const negativeRecoil = normalize([{ tag: 'WeaponRecoilReductionMod', value: '+162%' }], null);
  assert.equal(negativeRecoil.negative.value, '+162%');
});

test('moves disallowed signs into the allowed section', () => {
  const elemental = normalize([], { tag: 'WeaponFireDamageMod', value: '-90%' });
  assert.equal(elemental.positive[0].value, '+90%');
  assert.equal(elemental.negative, null);

  const meleeDamage = normalize([], { tag: 'WeaponMeleeDamageMod', value: '-100%' });
  assert.equal(meleeDamage.positive[0].value, '+100%');

  const comboPoints = normalize([{ tag: 'WeaponMeleeComboPointsOnHitMod', value: '115%' }], null);
  assert.equal(comboPoints.negative.value, '-115%');
  assert.equal(comboPoints.positive.length, 0);
});

test('recognizes every trade-only weapon name with its Riven type', () => {
  const tradeOnly = [
    ['Akaten', '阿卡腾', 'melee'],
    ['Artax', '阿塔克斯', 'rifle'],
    ['Batoten', '巴托腾', 'melee'],
    ['Burst Laser', '激光点发', 'pistol'],
    ['Cryotra', '急冻喷枪', 'rifle'],
    ['Dabormu', '达博姆', 'melee'],
    ['Deconstructor', '分离', 'melee'],
    ['Deth Machine Rifle', '死亡机枪', 'rifle'],
    ['Helstrum', '赫尔斯壮', 'rifle'],
    ['Lacerten', '莱斯腾', 'melee'],
    ['Laser Rifle', '激光步枪', 'rifle'],
    ['Multron', '多连穿甲枪', 'rifle'],
    ['Rain & Shine', '阴晴', 'melee'],
    ['Stena-Zix', '斯特纳-齐克斯', 'melee'],
    ['Stinger', '毒刺', 'rifle'],
    ['Sweeper', '扫除者', 'shotgun'],
    ['Tazicor', '泰瑟步枪', 'rifle'],
    ['Verglas', '冰凇', 'rifle'],
    ['Verglas Prime', '冰凇 Prime', 'rifle'],
    ['Vinquibus (Melee)', '制胜者（近战）', 'melee'],
    ['Vondar', '万噩', 'shotgun'],
    ['Vulcax', '金工火舌', 'rifle'],
    ['Vulklok', '金工火枪', 'rifle'],
  ];
  for (const [english, chinese, type] of tradeOnly) {
    assert.equal(findRivenWeapon(english)?.type, type, english);
    assert.equal(findRivenWeapon(chinese)?.type, type, chinese);
  }
});

test('uses melee for Zaw OCR and correct shotgun types', () => {
  const typeCorrections = {
    Balla: 'melee',
    Bubonico: 'shotgun',
    Convectrix: 'shotgun',
    Cyath: 'melee',
    Dehtat: 'melee',
    Dokrahm: 'melee',
    Drakgoon: 'shotgun',
    Kohm: 'shotgun',
    Kronsh: 'melee',
    Mewan: 'melee',
    Ooltha: 'melee',
    'Plague Keewar': 'melee',
    'Plague Kripath': 'melee',
    Rabvee: 'melee',
    Sepfahn: 'melee',
    'Tigris Prime': 'shotgun',
    'Strun Prime': 'shotgun',
    'Corinth Prime': 'shotgun',
    'Cedo Prime': 'shotgun',
    'Astilla Prime': 'shotgun',
    'Vaykor Hek': 'shotgun',
    'Sancti Tigris': 'shotgun',
    'Coda Bubonico': 'shotgun',
    'Kuva Sobek': 'shotgun',
    'Kuva Kohm': 'shotgun',
    'Kuva Hek': 'shotgun',
    'Kuva Drakgoon': 'shotgun',
    'Tenet Arca Plasmor': 'shotgun',
    'MK1-Strun': 'shotgun',
  };
  for (const [name, type] of Object.entries(typeCorrections)) {
    assert.equal(findRivenWeapon(name)?.type, type, name);
  }
});

test('OCR weapon data uses real Riven types, not companion categories', () => {
  const types = new Set(RIVEN_WEAPONS.map((weapon) => weapon.type));
  assert.deepEqual([...types].sort(), [
    'archgun', 'kitgun', 'melee', 'pistol', 'rifle', 'shotgun',
  ]);
  assert.equal(findRivenWeapon('Verglas')?.type, 'rifle');
  assert.equal(findRivenWeapon('Burst Laser')?.type, 'pistol');
  assert.equal(findRivenWeapon('Sweeper')?.type, 'shotgun');
  assert.equal(findRivenWeapon('Deconstructor')?.type, 'melee');
  assert.equal(findRivenWeapon('Burst Laser Prime')?.type, 'pistol');
  assert.equal(findRivenWeapon('Deconstructor Prime')?.type, 'melee');
  assert.equal(findRivenWeapon('Deth Machine Rifle Prime')?.type, 'rifle');
  assert.equal(findRivenWeapon('Prime Laser Rifle')?.type, 'rifle');
  assert.equal(findRivenWeapon('Prisma Burst Laser')?.type, 'pistol');
  assert.equal(findRivenWeapon('Sweeper Prime')?.type, 'shotgun');
  for (const name of Object.keys(RIVEN_TRADE_WEAPON_ZH)) {
    assert.ok(findRivenWeapon(name), name);
  }
});

test('the analysis form excludes kitgun and zaw types', () => {
  assert.deepEqual(RIVEN_ANALYSIS_TYPE_ORDER, [
    'rifle', 'shotgun', 'pistol', 'melee', 'archgun',
  ]);
  assert.equal(RIVEN_TYPE_ORDER.includes('kitgun'), true);
  assert.equal(RIVEN_TYPE_ORDER.includes('zaw'), true);
});

test('uses pistol for the six ambiguous kitgun chambers in OCR', () => {
  const kitguns = [
    ['Catchmoon', '捕月'],
    ['Gaze', '凝目'],
    ['Rattleguts', '响胆'],
    ['Tombfinger', '墓指'],
    ['Sporelacer', '孢射'],
    ['Vermisplicer', '虫置'],
  ];
  for (const [english, chinese] of kitguns) {
    assert.equal(findRivenWeapon(english)?.type, 'pistol', english);
    assert.equal(findRivenWeapon(chinese)?.type, 'pistol', chinese);
  }
});

test('keeps multiplier curses in multiplier form', () => {
  const result = normalize([], { tag: 'WeaponFactionDamageGrineer', value: 'x0.55' });
  assert.equal(result.negative.value, 'x0.55');
  const positive = normalize([{ tag: 'WeaponFactionDamageGrineer', value: 'x1.48' }], null);
  assert.equal(positive.positive[0].value, 'x1.48');
});

test('stat availability marks forbidden positive and negative entries', () => {
  assert.equal(RIVEN_STAT_META.WeaponMeleeComboPointsOnHitMod.positive, false);
  assert.equal(RIVEN_STAT_META.WeaponMeleeComboBonusOnHitMod.negative, false);
  assert.equal(RIVEN_STAT_META.WeaponMeleeDamageMod.negative, false);
  assert.equal(RIVEN_STAT_META.WeaponPunctureDepthMod.negative, false);
  assert.equal(RIVEN_STAT_META.WeaponFireDamageMod.negative, false);
  assert.equal(RIVEN_STAT_META.WeaponFreezeDamageMod.negative, false);
  assert.equal(RIVEN_STAT_META.WeaponElectricityDamageMod.negative, false);
  assert.equal(RIVEN_STAT_META.WeaponToxinDamageMod.negative, false);
  for (const meta of Object.values(RIVEN_SPLICE_META)) {
    assert.equal(meta.negative, false);
  }
});

test('stat evidence overrides a conflicting weapon type', () => {
  assert.equal(infer(['WeaponMeleeDamageMod'], ['rifle']), 'melee');
  assert.equal(infer(['SlideAttackCritChanceMod'], ['rifle']), 'melee');
  assert.equal(infer(['SpliceWeakpointDamage'], ['melee']), 'rifle');
  assert.equal(infer(['SpliceWeakpointCritChance'], ['zaw']), 'rifle');
});

test('stat evidence keeps a matching Zaw preference', () => {
  assert.equal(infer(['WeaponMeleeDamageMod'], ['zaw']), 'zaw');
});

test('stat evidence narrows the available gun type', () => {
  assert.equal(infer(['SpliceReloadHolstered'], ['archgun']), 'rifle');
  assert.notEqual(infer(['SpliceReloadHolstered'], ['archgun']), 'archgun');
});

test('neutral or conflicting stats do not force a type', () => {
  assert.equal(infer(['WeaponCritChanceMod'], ['rifle']), null);
  assert.equal(infer(['WeaponMeleeDamageMod', 'SpliceWeakpointDamage'], ['melee']), null);
});

test('parses calculator-like text without treating table labels as weapon names', () => {
  const result = parseRivenScan(`
    RIVEN CALCULATOR
    数据分析
    属性 1
    +100% 伤害
    属性 2
    +50% 冲击伤害
    属性 3
    +40% 穿刺伤害
    -20% 弹药最大值
  `, { labels, typeLabels: types });

  assert.equal(result.weapon, '');
  assert.equal(result.positive.length, 3);
  assert.equal(result.negative.tag, 'WeaponAmmoMaxMod');
});
