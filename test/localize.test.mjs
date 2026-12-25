import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLocalizer } from '../public/js/localize.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const terms = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/terms.zh.json'), 'utf8'));
const loc = createLocalizer('zh', terms);

test('official table translates parser English before falling back', () => {
  assert.equal(loc.missionType('', 'Defense'), '防御');
  assert.equal(loc.text('Claim an item from your Foundry.'), '从铸造厂中领取一件物品。');
  assert.equal(loc.sentence('Help Clem with his weekly mission.'), '帮助 Clem 完成他的周常任务。');
  assert.equal(loc.sentence('Kill 30 Eximus.'), '击杀 30 名卓越者。');
  assert.equal(loc.sentence('Complete any 15 missions.'), '完成 15 项任务。');
  assert.equal(loc.text('This string is not in the official table'), 'This string is not in the official table');
});

test('Arcocanid legacy key resolves to the official Chinese description', () => {
  const value = loc.conquest(
    'conditions',
    'EMPBlackHole',
    'description',
    'As Rogue Arcocanids charge attacks, they pull Warframes towards them.',
  );
  assert.equal(value, '当暴戾弧犬发起攻击时，它们会将战甲拉向自己。');
});

test('Temporal Archimedea long descriptions resolve to official Chinese', () => {
  const value = loc.conquest(
    'temporal',
    'ContaminationZone',
    'description',
    'The entire region deals Toxin damage over time, increasing the longer players remain..',
  );
  assert.equal(
    value,
    '整个区域会随着玩家停留时间的延长而造成毒素伤害，地狱净化器附近区域除外。有些敌人可能会掉落过滤器，可用于创造额外稳定的临时安全区。',
  );
});

test('official templates receive values from the raw description', () => {
  const value = loc.personal('TimeDilation', 'description', 'Ability durations reduced by 50%.');
  assert.equal(value, '技能持续时间减少 50%。');
  const punctuation = loc.personal('AntiGuard', 'description', 'Warframe and ally Overguard gain reduced by 75%.');
  assert.equal(punctuation, '战甲和友军超宏防护获取量减少 75%。');
});

test('Nightwave titles and challenge templates match official punctuation', () => {
  assert.equal(loc.text("Builder's Touch"), '制造者之触');
  assert.equal(
    loc.sentence('Kill 20 enemies while riding a K-Drive, Kaithe, Velocipod or Merulina..'),
    '骑乘 K 式悬浮板、绝灵骥、迅敏节虫或原子摩托车时击杀 20 名敌人。',
  );
  assert.equal(
    loc.sentence('Deploy a Glyph while in a mission.'),
    '在任务中设置一枚浮印。',
  );
  assert.equal(
    loc.sentence('Kill 150 Enemies with a Radiation Damage.'),
    '使用辐射伤害击杀 150 名敌人。',
  );
});

test('Zariman node names resolve through the official Zariman namespace', () => {
  assert.equal(loc.node('Everview Arc (Zariman)'), '永视弧域（扎里曼号）');
  assert.equal(loc.node('Tuvul Commons (扎里曼)'), '涂沃主厅（扎里曼）');
});

test('official names and grouped numbers stay localized and ungrouped', () => {
  assert.equal(loc.text('Lenz'), '\u695e\u6b21\u5f13');
  assert.equal(loc.text('Captain Vor'), '\u6c83\u5c14\u4e0a\u5c09');
  assert.equal(loc.text('Razorback Armada'), '\u5229\u5203\u8c7a\u72fc\u8230\u961f');
  assert.equal(loc.text('Jackal'), '\u8c7a\u72fc');
  assert.equal(loc.text('Ambulas'), '\u667a\u8e31\u6050\u9e1f');
  assert.equal(loc.text('The Grustrag Three'), 'Grustrag \u4e09\u9738');
  assert.equal(loc.text('Raptors'), '\u731b\u79bd');
  assert.equal(loc.item('Exilus Adapter'), '\u7279\u6b8a\u529f\u80fd\u69fd\u8fde\u63a5\u5668');
  assert.doesNotMatch(loc.item('50,000 Kuva'), /\d,\d/);
  assert.doesNotMatch(loc.item('1,234,567 Credits'), /\d,\d/);
});

test('Primed mod names from the official Upgrades namespace are localized', () => {
  assert.equal(terms.strings['primed chilling grasp'], '急冻控场 Prime');
  assert.equal(loc.item('Primed Chilling Grasp'), '急冻控场 Prime');
});

test('official item names from cosmetic and storefront namespaces are localized', () => {
  const samples = {
    "Ki'teer Solstice Syandana": 'Ki\'Teer 冬至披饰',
    'Desert Skate Floof': '沙漠鳐鱼玩偶',
    'Xaku Prex': 'Xaku Prex 卡牌',
    "Ki'teer Moa Pet Skin": 'Ki\'Teer 恐鸟宠物外观',
    'Mulciber Shoulder Plate': '熔铸肩甲',
    "Ki'Teer Reverence Ephemera": 'Ki\'Teer 尊崇幻纹',
    'Koumei Dice Glyph': 'Koumei 掷骰浮印',
    'Inaros Tomb Scene': 'Inaros 古墓场景',
    "Ki'teer Atmos Earpiece": 'Ki\'Teer 大气耳饰',
    'Domus Syandana': '家宅披饰',
    'Ignis Towsun Skin': '伊格尼斯夏至外观',
    'Prisma Latron Shoulder Plate': '棱晶 拉特昂肩甲',
    "Masker's Theodolite Crewsuit": '「蒙面者的经纬仪号」船员套服',
  };
  for (const [en, zh] of Object.entries(samples)) {
    assert.equal(loc.item(en), zh, en);
  }
  // Low-priority name fallbacks must not override established translations.
  assert.equal(terms.strings.warframe, '战甲');
  assert.equal(terms.strings.overkill, '致死剂量');
});

test('Sortie weapon restrictions and Nightwave relic copy use official Chinese', () => {
  assert.equal(loc.modifier('Weapon Restriction: Pistol Only'), '仅限手枪');
  assert.equal(
    loc.modifierFlavor('Weapon Restriction: Pistol Only'),
    '此处的机械干扰装置可以使大多数武器失效。因此手枪类型的武器是你的唯一选择。',
  );
  assert.equal(
    loc.sentence('Open one of each era/tier of Relic (Lith, Meso, Neo, Axi).'),
    '开启每个类型的遗物（古纪、前纪、中纪、后纪）。',
  );
});

test('invasion component names resolve singular parser labels', () => {
  assert.equal(loc.item('Twin Vipers Wraith Barrel'), '双子蝰蛇·亡魂 枪管');
});

test('Steel Path shop names use official terms and spacing', () => {
  assert.equal(loc.item('Umbra Forma Blueprint'), 'Umbra Forma 蓝图');
  assert.equal(loc.item('Kitgun Riven Mod'), '组合枪裂罅 Mod');
  assert.equal(loc.item('50,000 Kuva'), '50000 \u8d64\u6bd2');
  assert.equal(loc.item('30,000 Endo'), '30000 \u5185\u878d\u6838\u5fc3');
});

test('official Sortie modifier flavors replace parser descriptions', () => {
  assert.equal(loc.modifierFlavor('Energy Reduction'), '虚空的能量漩涡正流经此处，战甲的能量上限将会减半同时能量再生率也会大幅降低。');
  assert.equal(loc.modifierFlavor('Enhanced Enemy Shields'), '此处敌人护盾的已经过强化');
  assert.equal(loc.modifierFlavor('Enemy Physical Enhancement: Slash'), '敌人已获得额外的 切割 伤害和物理抗性强化。');
});

test('faction fallback resolves names even without a faction key', () => {
  assert.equal(loc.faction('', 'The Murmur'), '低语者');
});

test('Dark Sector mission types keep their prefix and Chinese name', () => {
  assert.equal(loc.missionType('MT_EXCAVATE', 'Dark Sector Excavation'), '黑暗地带挖掘');
  assert.equal(loc.missionType('', 'Dark Sector Excavation'), '黑暗地带挖掘');
});

test('Void Trader inventory names use official Chinese text', () => {
  assert.equal(loc.item('Liset Prop Baro Ki Teer Xenoflora Pedestal'), '异星花基座装饰');
  assert.equal(loc.item("Baro Ki'teer Colors"), "Ki'Teer 调色盘");
  assert.equal(loc.item('Neo O1 Relic (Intact)'), '中纪 O1 遗物（完整）');
  assert.equal(loc.item('Sands Of Inaros Blueprint'), '《Inaros 之沙》蓝图');
  assert.equal(loc.item('Baro Treasure Box'), '虚空余货');
  assert.equal(loc.item('Protea Immortal Skin'), 'Protea 不朽外观');
  assert.equal(loc.item('Mahd Luxxum Ornament'), '摇篮 乐升饰物');
  assert.equal(loc.item('Basilisk Fighter Decoration'), '蛇妖战机装饰');
});

test('Tau nodes use their official names and region', () => {
  assert.equal(loc.node('Ooid (Perita)'), '卵石（佩里塔）');
  assert.equal(loc.node('Coral (Perita)'), '珊瑚石（佩里塔）');
  assert.equal(loc.node('Basalt (Perita)'), '玄武岩（佩里塔）');
  assert.equal(loc.node('Void Cascade (Fornax)'), '虚空覆涌（熔城）');
  assert.equal(loc.missionType('MT_CONVOY', 'Convoy'), '车队');
  assert.equal(loc.faction('FC_TAU_SENTIENT', 'Fornax Drowners'), '熔城溺亡帮');
  assert.equal(loc.faction('FC_DAZANNAH', 'Sump Dazannah'), '污沼派达扎纳');
});

test('Veil nodes use the full Proxima region name', () => {
  assert.equal(loc.node('H-2 Cloud (Veil)'), 'H-2 星云（面纱比邻星域）');
  assert.equal(loc.node('弗雷沙（面纱）'), '弗雷沙（面纱比邻星域）');
});

test('Kuva Fortress nodes use the official Chinese region name', () => {
  assert.equal(loc.node('Taveuni (Kuva 要塞)'), 'Taveuni（赤毒要塞）');
  assert.equal(loc.node('Taveuni (Kuva Fortress)'), 'Taveuni（赤毒要塞）');
});

test('templates with unavailable values still render explanatory copy', () => {
  const value = loc.personal('AoeDebuff', 'description', '[PH] Aoe Debuff Desc');
  assert.equal(value, '具有范围攻击的武器爆炸半径固定为（官方数值未提供）米。');
});

test('worldstate event names resolve from the official per-event groups', () => {
  // The 活动 module renders `description` verbatim, so names such as the
  // Thermia Fractures event must not fall back to English.
  assert.equal(loc.text('Thermia Fractures'), '\u70ed\u7f8e\u4e9a\u88c2\u7f1d');
  assert.equal(loc.text('Operation: Buried Debts'), '\u884c\u52a8\u4ee3\u53f7\uff1a\u96ea\u85cf\u7684\u6069\u6028');
  assert.equal(loc.text('Thermia Fractures Sealed'), 'Thermia Fractures Sealed');
});

test('endless anomaly bounty uses the official Chinese title', () => {
  assert.equal(loc.bountyType('Anomaly Retrieval (Endless)'), '古物猎人（无尽）');
});

test('Cetus API bounty labels use the official Chinese titles', () => {
  assert.equal(loc.bountyType('Sabotage the Enemy Supply Lines'), '破坏 Grineer 的补给线');
  assert.equal(loc.bountyType('Plague Star'), '瘟疫之星');
});

test('every worldstate job label resolves without falling back to English', () => {
  const languages = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'node_modules/warframe-worldstate-data/dist/data/languages.json'),
    'utf8',
  ));
  const labels = new Set(
    Object.entries(languages)
      .filter(([key, value]) => /^\/lotus\/types\/gameplay\/.+\/jobs\//i.test(key) && value?.value)
      .map(([, value]) => value.value),
  );
  assert.ok(labels.size >= 56, `expected at least 56 job labels, got ${labels.size}`);
  for (const label of labels) {
    assert.notEqual(loc.bountyType(label), label, label);
  }
});

test('Nightwave Steel Path challenge uses the official Chinese template', () => {
  assert.equal(
    loc.sentence('Complete 5 Steel Path Missions.'),
    '完成 5 场不同的钢铁之路任务。',
  );
});

test('new alert rewards resolve automatically through their official uniqueName index', () => {
  assert.equal(loc.item('Weapon Primary Arcane Unlocker'), 'Weapon Primary Arcane Unlocker');
  assert.deepEqual(
    loc.reward({
      credits: 10000,
      items: [
        { name: 'Forma Umbra', uniqueName: '/Lotus/Types/Items/MiscItems/FormaUmbra', count: 1 },
        { name: 'Weapon Primary Arcane Unlocker', uniqueName: '/Lotus/Types/Items/MiscItems/WeaponPrimaryArcaneUnlocker', count: 1 },
        { name: 'Tau Fornax Dog Tag Ace', uniqueName: '/Lotus/Types/Gameplay/TauFornax/Resources/TauFornaxDogTagAce', count: 1 },
        { name: 'Tau Fornax Resource Chips', uniqueName: '/Lotus/Types/Gameplay/TauFornax/Resources/TauFornaxResourceChips', count: 20000 },
      ],
    }),
    ['10000 现金', 'Umbra Forma', '主要武器赋能槽连接器', '熔城联盟 A 牌', '20000 × 筹码'],
  );
});

test('Public Export names and recipe results fill automatic mapping gaps', () => {
  assert.equal(
    loc.item('', '/Lotus/Types/Items/ShipDecos/CalibanBobbleHead'),
    'Caliban 摇头娃娃',
  );
  assert.equal(
    loc.item('Sentient Blueprint', '/Lotus/Types/Recipes/WarframeRecipes/SentientBlueprint'),
    'Caliban 蓝图',
  );
  assert.equal(
    loc.item('Sentient Systems Component', '/Lotus/Types/Recipes/WarframeRecipes/SentientSystemsComponent'),
    'Caliban 系统',
  );
  assert.equal(
    loc.item('Sentient Blueprint'),
    'SENTIENT 蓝图',
  );
});
