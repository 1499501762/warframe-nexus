#!/usr/bin/env node
/**
 * Build the item-centric drop index from DE's public drop-table page.
 *
 * Source: https://www.warframe.com/droptables
 * The page is a static HTML document with one table per drop category. This
 * script flattens those tables into records, groups them by item, and resolves
 * display names through the project's official localization terminology.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stampDataVersions } from './stamp-data-versions.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUTPUT = path.join(ROOT, 'public', 'data', 'drops.json');
const TERMS = path.join(ROOT, 'public', 'data', 'terms.zh.json');
const LOCALIZATION_TABLE = path.join(
  ROOT,
  '..',
  'out',
  'skill-cache',
  'ee-localization',
  'Warframe_zh_en.tsv',
);
const SOURCE_URL = 'https://www.warframe.com/droptables';

// Official game terms used inside generated source labels such as
// "Earth/Cervantes (Caches) · Rotation C". Longer phrases come first.
const SOURCE_REPLACEMENTS = [
  ["Albrecht's Laboratories", '阿尔布雷希特实验室'],
  ['Temporal Archimedea', '时光科研'],
  ['Deep Archimedea', '深层科研'],
  ['Cambion Drift', '魔胎之境'],
  ['Orb Vallis', '奥布山谷'],
  ['The Icebind', '冰封羁绊'],
  ['Crested Frozen Chests', '冰冠宝箱'],
  ['Crested Frozen Chest', '冰冠宝箱'],
  ['Frozen Chests', '冰封宝箱'],
  ['The Perita Rebellion', '佩里塔叛乱'],
  ['Perita Rebellion', '佩里塔叛乱'],
  ['The Descendia', '沉沦之地'],
  ['Dactolyst', '指节使'],
  ['Hunhullus', '英魂统使'],
  ['Commander', '指挥官'],
  ['Steel Path', '钢铁之路'],
  ['Mobile Defense', '移动防御'],
  ['Arcana', '奥秘'],
  ['Endless', '无尽'],
  ['Ghoul', '尸鬼'],
  ['Triple', '三倍'],
  ['Rewards', '奖励'],
  ['Hard', '困难'],
  ['Normal', '普通'],
  ['Recall', '回忆'],
  ['Kuva Fortress', '赤毒要塞'],
  ['Void Flood', '虚空洪流'],
  ['Mirror Defense', '镜像防御'],
  ['Legacyte Harvest', '传承种收割'],
  ['Ascension', '扬升'],
  ['Disruption', '中断'],
  ['Exterminate', '歼灭'],
  ['Interception', '拦截'],
  ['Assassination', '刺杀'],
  ['Excavation', '挖掘'],
  ['Sabotage', '破坏'],
  ['Survival', '生存'],
  ['Defense', '防御'],
  ['Capture', '捕获'],
  ['Rescue', '救援'],
  ['Spy', '间谍'],
  ['Caches', '储藏箱'],
  ['Arbitrations', '仲裁'],
  ['Arbitration', '仲裁'],
  ['Bounty', '赏金'],
  ['Rotation', '轮次'],
  ['Level', '等级'],
  ['Event', '活动'],
  ['Earth', '地球'],
  ['Mercury', '水星'],
  ['Venus', '金星'],
  ['Mars', '火星'],
  ['Jupiter', '木星'],
  ['Saturn', '土星'],
  ['Uranus', '天王星'],
  ['Neptune', '海王星'],
  ['Pluto', '冥王星'],
  ['Sedna', '赛德娜'],
  ['Eris', '阋神星'],
  ['Europa', '欧罗巴'],
  ['Lua', '月球'],
  ['Deimos', '火卫二'],
  ['Ceres', '谷神星'],
  ['Phobos', '火卫一'],
  ['Void', '虚空'],
  ['Cetus', '希图斯'],
  ['Zariman', '扎里曼'],
  ['Höllvania', '霍瓦尼亚'],
  ['Hollvania', '霍瓦尼亚'],
  ['Scaldra', '炽蛇军'],
  ['Techrot', '科腐者'],
];

const CATEGORY_LABELS = {
  Missions: '任务',
  Relics: '遗物',
  Keys: '钥匙',
  'Dynamic Location Rewards': '动态地点奖励',
  Sorties: '突击',
  'Cetus Bounty Rewards': '夜灵平原赏金',
  'Orb Vallis Bounty Rewards': '奥布山谷赏金',
  'Cambion Drift Bounty Rewards': '魔胎之境赏金',
  'Zariman Bounty Rewards': '扎里曼赏金',
  "Albrecht's Laboratories Bounty Rewards": '阿尔布雷希特实验室赏金',
  'Hex Bounty Rewards': '六人组赏金',
  'Mod Drops by Source': 'MOD 掉落',
  'Mod Drops by Mod': 'MOD 掉落',
  'Blueprint/Item Drops by Source': '蓝图 / 物品掉落',
  'Blueprint/Item Drops by Blueprint/Item': '蓝图 / 物品掉落',
  'Resource Drops by Source': '资源掉落',
  'Resource Drops by Resource': '资源掉落',
  'Sigil Drops by Source': '纹章掉落',
  'Additional Item Drops by Source': '额外物品掉落',
  'Relic Drops by Source': '遗物掉落',
};

const ITEM_CENTRIC = new Set([
  'Mod Drops by Mod',
  'Blueprint/Item Drops by Blueprint/Item',
  'Resource Drops by Resource',
]);

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)));
}

function cleanText(value) {
  return decodeEntities(String(value || '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function fixMojibake(value) {
  if (!/[ÃÂ]/.test(value)) return value;
  try {
    const repaired = Buffer.from(value, 'latin1').toString('utf8');
    if (!repaired.includes('\uFFFD')) return repaired;
  } catch {
    // Keep the original text when a repair is not possible.
  }
  return value;
}

function normalizeQuantityText(value) {
  return String(value || '')
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(/^(\d+)\s*X\b/i, '$1 ×');
}

function parsePercent(value) {
  const match = String(value || '').match(/([\d.]+)\s*%/);
  return match ? Number(match[1]) : null;
}

function parseRarity(value) {
  const match = String(value || '').match(/^\s*([^()]+?)\s*\(/);
  return match ? match[1].trim() : '';
}

function parseCells(row) {
  return [...row.matchAll(/<(th|td)\b([^>]*)>([\s\S]*?)<\/\1>/gi)].map((match) => ({
    tag: match[1].toLowerCase(),
    text: fixMojibake(cleanText(match[3])),
  }));
}

function parseRows(table) {
  return [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
    .map((match) => parseCells(match[1]))
    .filter((cells) => cells.length);
}

function parseSections(html) {
  const headings = [...html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)];
  return headings.map((heading, index) => {
    const start = heading.index;
    const end = headings[index + 1]?.index ?? html.length;
    const title = cleanText(heading[1]);
    return { title, chunk: html.slice(start, end) };
  });
}

function splitSource(source, stage) {
  return [source, stage].filter(Boolean).join(' · ');
}

function addRecord(records, seen, record) {
  const item = record.item?.trim();
  const source = record.source?.trim();
  if (!item || !source || record.chance == null || !Number.isFinite(record.chance) || record.chance <= 0) return;
  const key = [
    item.toLowerCase(),
    source.toLowerCase(),
    record.chance,
    record.dropChance ?? '',
  ].join('\u0000');
  if (seen.has(key)) return;
  seen.add(key);
  records.push({
    item,
    source,
    chance: Math.round(record.chance * 100) / 100,
    rarity: record.rarity || '',
    dropChance: record.dropChance == null || record.dropChance <= 0
      ? null
      : Math.round(record.dropChance * 100) / 100,
    category: record.category,
  });
}

function parseSection(section, records, seen) {
  const category = section.title.replace(/:$/, '');
  const itemCentric = ITEM_CENTRIC.has(category);
  const bounty = /Bounty Rewards$/.test(category);

  for (const tableMatch of section.chunk.matchAll(/<table\b[\s\S]*?<\/table>/gi)) {
    const rows = parseRows(tableMatch[0]);
    let source = '';
    let stage = '';
    let dropChance = null;
    let item = '';

    for (const cells of rows) {
      if (cells.every((cell) => cell.tag === 'th')) {
        const texts = cells.map((cell) => cell.text).filter(Boolean);
        if (!texts.length) continue;
        if (texts.some((text) => /^(source|chance|mod drop chance|blueprint\/item drop chance|resource drop chance|sigil drop chance|additional item drop chance|relic drop chance)$/i.test(text))) {
          continue;
        }
        if (itemCentric) {
          if (texts.length === 1) {
            item = texts[0];
          }
          continue;
        }
        if (bounty && /^Level\b/i.test(texts[0])) {
          source = texts[0];
          stage = '';
          dropChance = null;
          continue;
        }
        if (texts.length >= 2 && /Drop Chance/i.test(texts[1])) {
          source = texts[0];
          stage = '';
          dropChance = parsePercent(texts[1]);
          continue;
        }
        if (/^(Rotation|Stage)\b/i.test(texts[0])) {
          stage = texts[0];
          continue;
        }
        if (texts.length === 1) {
          source = texts[0];
          stage = '';
          dropChance = null;
        }
        continue;
      }

      if (cells[0]?.tag === 'th') {
        const heading = cells[0].text;
        if (/^(Rotation|Stage)\b/i.test(heading)) stage = heading;
        continue;
      }

      const values = cells.map((cell) => cell.text);
      let itemName = '';
      let chanceText = '';
      let rowDropChance = dropChance;

      if (itemCentric) {
        if (values.length < 3) continue;
        source = values[0];
        rowDropChance = parsePercent(values[1]);
        itemName = item;
        chanceText = values[2];
      } else if (values.length >= 3) {
        itemName = values[1];
        chanceText = values[2];
      } else if (values.length === 2) {
        itemName = values[0];
        chanceText = values[1];
      }

      if (!itemName || !chanceText) continue;
      addRecord(records, seen, {
        item: itemName,
        source: itemCentric ? source : splitSource(source, stage),
        chance: parsePercent(chanceText),
        rarity: parseRarity(chanceText),
        dropChance: rowDropChance,
        category,
      });
    }
  }
}

const RELIC_TIERS = {
  lith: '古纪',
  meso: '前纪',
  neo: '中纪',
  axi: '后纪',
  requiem: '安魂',
};

const RELIC_STATES = {
  intact: '完整',
  exceptional: '优良',
  flawless: '无瑕',
  radiant: '光辉',
};

function translateRelicName(value) {
  const match = String(value || '').match(
    /^(Lith|Meso|Neo|Axi|Requiem)\s+([A-Za-z0-9]+)\s+Relic(?:\s*\((Intact|Exceptional|Flawless|Radiant)\))?$/i,
  );
  if (!match) return null;
  const tier = RELIC_TIERS[match[1].toLowerCase()];
  const code = match[2].toUpperCase();
  const state = match[3] ? RELIC_STATES[match[3].toLowerCase()] : '';
  return `${tier} ${code} 遗物${state ? `（${state}）` : ''}`;
}

const FRAME_PARTS = {
  chassis: '机体',
  neuroptics: '头部神经光元',
  systems: '系统',
};

function localizeFrameName(frame, strings) {
  const translated = strings.get(frame.toLowerCase());
  return translated && !/^[A-Z0-9 '&.-]+$/.test(translated) ? translated : frame;
}

function translateFramePartName(value, strings) {
  const match = String(value || '').match(
    /^(.*?)\s+(Chassis|Neuroptics|Systems)(?:\s+Blueprint)?$/i,
  );
  if (!match) return null;
  const frame = localizeFrameName(match[1].trim(), strings);
  const part = FRAME_PARTS[match[2].toLowerCase()];
  const blueprint = /\s+Blueprint$/i.test(match[0]) ? ' 蓝图' : '';
  return `${frame} ${part}${blueprint}`;
}

function appendBlueprint(base) {
  return `${String(base).replace(/\s+/g, ' ').trim()} 蓝图`;
}

function translateBlueprintName(value, strings) {
  const match = String(value || '').match(/^(.*?)\s+Blueprint$/i);
  if (!match) return null;
  const base = match[1].trim();
  return appendBlueprint(strings.get(base.toLowerCase()) || base);
}

const ITEM_TERMS = new Map([
  ['ducats', '杜卡德金币'],
  ['universal medallions', '万用勋章'],
  ['region resource', '区域资源'],
  ['credits cache', '现金匣'],
  ['höllars cache', '霍币储藏箱'],
]);

function localizeBaseName(name, strings) {
  const exact = strings.get(name.toLowerCase());
  if (exact) {
    return /blueprint$/i.test(name) ? exact.replace(/\s*蓝图$/, ' 蓝图') : exact;
  }
  const special = ITEM_TERMS.get(name.toLowerCase());
  if (special) return special;

  const credits = name.match(/^([\d,]+)\s+Credits Cache$/i);
  if (credits) return `${credits[1]} 现金匣`;
  const hollars = name.match(/^([\d,]+)\s+Höllars Cache$/i);
  if (hollars) return `${hollars[1]} 霍币储藏箱`;
  const returned = name.match(/^Return:\s*([\d,]+)$/i);
  if (returned) return `返还：${returned[1]}`;

  return translateRelicName(name)
    || translateFramePartName(name, strings)
    || translateBlueprintName(name, strings)
    || name;
}

function translateDayBooster(name, strings) {
  const match = String(name || '').match(/^(\d+)\s+Day\s+(.+)$/i);
  if (!match) return null;
  const base = strings.get(match[2].toLowerCase()) || match[2];
  return `${match[1]} 天${/^[A-Za-z]/.test(base) ? ' ' : ''}${base}`;
}

function makeNameLocalizer(strings) {
  const cache = new Map();
  return (name) => {
    if (!name) return name;
    if (cache.has(name)) return cache.get(name);
    const dayBooster = translateDayBooster(name, strings);
    const quantity = String(name).match(/^(\d[\d,]*X?)\s+(.+)$/i);
    const translated = dayBooster
      || (quantity
        ? `${quantity[1]} ${localizeBaseName(quantity[2], strings)}`
        : localizeBaseName(name, strings));
    cache.set(name, translated);
    return translated;
  };
}

const MANUAL_SOURCE_TERMS = new Map([
  ['commander', '指挥官'],
]);

function makeSourceLocalizer(strings) {
  const cache = new Map();
  return (source) => {
    if (!source) return source;
    if (cache.has(source)) return cache.get(source);
    const manual = MANUAL_SOURCE_TERMS.get(source.toLowerCase());
    if (manual) {
      cache.set(source, manual);
      return manual;
    }
    const exact = strings.get(source.toLowerCase()) || translateRelicName(source);
    if (exact) {
      cache.set(source, exact);
      return exact;
    }

    let translated = source;
    for (const [from, to] of SOURCE_REPLACEMENTS) {
      translated = translated.replace(new RegExp(`\\b${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), to);
    }
    // The official table also contains localized proper names such as
    // "Sanctuary Onslaught" and "The Index" that only appear as components of
    // generated source labels. Match the longest phrase first.
    for (const [from, to] of strings.phrases || []) {
      if (!translated.toLowerCase().includes(from.toLowerCase())) continue;
      translated = translated.replace(
        new RegExp(`(?<![A-Za-z])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z])`, 'gi'),
        to,
      );
    }
    translated = translated
      .replace(/^Event\b/i, '活动')
      .replace(/\(/g, '（')
      .replace(/\)/g, '）')
      .replace(/\s+（/g, '（')
      .replace(/:/g, '：')
      .replace(/：\s+/g, '：')
      .replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, '$1')
      .replace(/）\s+(?=[\u4e00-\u9fff])/g, '）')
      .replace(/,\s*/g, '，')
      .replace(/\s+/g, ' ')
      .trim();
    cache.set(source, translated);
    return translated;
  };
}

async function loadLocalizationStrings() {
  const strings = new Map();
  const phrases = [];
  const terms = JSON.parse(await fs.readFile(TERMS, 'utf8'));
  for (const [key, value] of Object.entries(terms?.strings || {})) {
    if (value) strings.set(String(key).toLowerCase(), value);
  }
  try {
    const table = await fs.readFile(LOCALIZATION_TABLE, 'utf8');
    for (const line of table.split(/\r?\n/)) {
      const columns = line.split('\t');
      if (columns.length < 3) continue;
      const en = columns[1].trim();
      const zh = columns[2].trim();
      if (!en || !zh) continue;
      strings.set(en.toLowerCase(), zh);
      if (
        en !== zh
        && en.length >= 4
        && en.length <= 60
        && !/[.\n\r]/.test(en)
        && /^[A-Za-z0-9][A-Za-z0-9 '’&:()\/\-]*$/.test(en)
      ) {
        phrases.push([en, zh]);
      }
    }
  } catch {
    console.warn('Localization table unavailable; using the committed term dictionary only.');
  }
  phrases.sort((a, b) => b[0].length - a[0].length);
  strings.phrases = phrases;
  return strings;
}

function main() {
  return (async () => {
    const response = await fetch(SOURCE_URL, {
      headers: { Accept: 'text/html' },
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new Error(`drop table returned HTTP ${response.status}`);
    const html = await response.text();
    const strings = await loadLocalizationStrings();
    const localizeName = makeNameLocalizer(strings);
    const localizeSource = makeSourceLocalizer(strings);
    const sections = parseSections(html);
    const records = [];
    const seen = new Set();
    for (const section of sections) parseSection(section, records, seen);

    const grouped = new Map();
    for (const record of records) {
      const key = record.item.toLowerCase();
      let entry = grouped.get(key);
      if (!entry) {
        entry = {
          en: normalizeQuantityText(record.item),
          zh: normalizeQuantityText(localizeName(record.item)),
          sources: [],
        };
        grouped.set(key, entry);
      }
      entry.sources.push({
        source: normalizeQuantityText(record.source),
        sourceZh: normalizeQuantityText(localizeSource(record.source)),
        chance: record.chance,
        rarity: record.rarity,
        dropChance: record.dropChance,
        category: record.category,
        categoryZh: CATEGORY_LABELS[record.category] || record.category,
      });
    }

    const items = [...grouped.values()]
      .map((item) => ({
        ...item,
        sources: item.sources.sort((a, b) => b.chance - a.chance),
      }))
      .sort((a, b) => a.en.localeCompare(b.en, 'en'));

    const lastUpdateMatch = html.match(/<b>Last Update:<\/b>\s*(?:<br\s*\/?>)?\s*([^<\n]+)/i);
    const payload = {
      meta: {
        source: SOURCE_URL,
        lastUpdate: lastUpdateMatch ? cleanText(lastUpdateMatch[1]) : '',
        generatedAt: new Date().toISOString(),
        items: items.length,
        records: records.length,
      },
      items,
    };
    await fs.writeFile(OUTPUT, `${JSON.stringify(payload)}\n`, 'utf8');
    await stampDataVersions(path.dirname(OUTPUT));
    console.log(`Wrote ${path.relative(ROOT, OUTPUT)}`);
    console.log(`  items=${items.length} records=${records.length} lastUpdate=${payload.meta.lastUpdate}`);
  })();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
