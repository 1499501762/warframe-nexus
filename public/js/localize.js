/**
 * Locale-aware helpers for worldstate values.
 *
 * The Chinese dictionary is generated from the official ee-localization table.
 * When an English value has no direct official entry, the original English is
 * kept instead of guessing a translation.
 */

export function normalizeKey(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['’‘`´]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hasCjk(value) {
  return /[\u3400-\u9fff]/u.test(String(value ?? ''));
}

const REGION_ALIASES = new Map([
  ['kuva 要塞', '赤毒要塞'],
  ['kuva fortress', '赤毒要塞'],
]);

const BOUNTY_TYPE_OVERRIDES = new Map([
  ['sabotage bounty', '破坏原型机'],
  ['anomaly retrieval (endless)', '古物猎人（无尽）'],
]);

export function createLocalizer(lang, terms) {
  const isZh = lang === 'zh';
  const data = terms || {};
  const strings = data.strings || {};
  const internalNames = data.internalNames || {};
  const nodes = data.nodes || {};
  const regions = data.regions || {};
  const missionTypes = data.missionTypes || {};
  const bountyTypes = data.bountyTypes || {};
  const factions = data.factions || {};
  const syndicates = data.syndicates || {};
  const tiers = data.tiers || {};
  const states = data.states || {};
  const suffixes = data.suffixes || {};
  const elements = data.elements || {};
  const modifierBases = data.modifierBases || {};
  const modifierFlavors = data.modifierFlavors || {};
  const templateEntries = Object.values(data.templates || {});
  const conquestData = data.conquest || { conditions: {}, lab: {}, hex: {}, personal: {} };

  function stripNumberGrouping(value) {
    return String(value ?? '').replace(/(\d),(?=\d)/g, '$1');
  }

  function fallbackText(value) {
    return stripNumberGrouping(value);
  }

  function normalizeChineseCopy(value) {
    const input = stripNumberGrouping(value).replace(/<[^>]+>/g, '');
    if (!isZh || !hasCjk(input)) return input;
    return input
      .replace(/([\u3400-\u9fff])([A-Za-z0-9])/g, '$1 $2')
      .replace(/([A-Za-z0-9])([\u3400-\u9fff])/g, '$1 $2')
      .replace(/\s+([，。！？；：、）】」』])/g, '$1')
      .replace(/([（【「『])\s+/g, '$1')
      .replace(/\(([^()]*)\)/g, '（$1）')
      .replace(/,/g, '，')
      .replace(/;/g, '；')
      .replace(/!/g, '！')
      .replace(/\?/g, '？')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function exact(value) {
    if (!isZh) return null;
    const key = normalizeKey(value);
    const withoutTerminalPunctuation = key.replace(/[.!?]+$/, '').trim();
    const hit = strings[key]
      || strings[withoutTerminalPunctuation]
      || strings[`${withoutTerminalPunctuation}.`];
    return hit ? normalizeChineseCopy(fallbackText(hit)) : null;
  }

  function internalName(uniqueName) {
    if (!isZh || !uniqueName) return null;
    const leaf = String(uniqueName).split('/').filter(Boolean).pop() || '';
    const id = leaf.replace(/[^A-Za-z0-9_']/g, '').toLowerCase();
    const hit = id ? internalNames[id] : '';
    return hit ? normalizeChineseCopy(fallbackText(hit)) : null;
  }

  function template(value) {
    if (!isZh || !templateEntries.length) return null;
    const input = normalizeKey(value)
      .replace(/<[^>]+>/g, '')
      .replace(/\bmerulina\b/g, 'atomicycle')
      .replace(/,\s+or\b/g, ' or')
      .replace(/\bany\s+(?=\d)/g, '')
      .replace(/[.!?]+$/, '')
      .trim();
    if (!input) return null;
    for (const entry of templateEntries) {
      const en = normalizeKey(entry.en)
        .replace(/<[^>]+>/g, '')
        .replace(/,\s+or\b/g, ' or')
        .replace(/\bany\s+(?=\d)/g, '')
        .replace(/[.!?]+$/, '')
        .trim();
      const parts = en.split(/(\|[A-Za-z0-9_]+\||\{[^}]+\})/g);
      const pattern = `^${parts.map((part) => (
        /^(\|[A-Za-z0-9_]+\||\{[^}]+\})$/.test(part)
          ? '(.+?)'
          : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      )).join('')}$`;
      const match = new RegExp(pattern, 'i').exec(input);
      if (!match) continue;
      let index = 1;
      const translated = entry.zh.replace(/(\|[A-Za-z0-9_]+\||\{[^}]+\})/g, () => match[index++] || '');
      if (hasCjk(translated)) return normalizeChineseCopy(fallbackText(translated));
    }
    return null;
  }

  function node(value) {
    const text = String(value ?? '').trim();
    if (!isZh) return stripNumberGrouping(text.replace(/\(Veil\)/g, '(Veil Proxima)'));
    const match = /^(.*?)\s*[（(]([^）)]+)[）)]\s*$/.exec(text);
    if (!match) {
      return nodes[normalizeKey(text)] || exact(text) || fallbackText(text);
    }
    const base = match[1].trim();
    const region = match[2].trim();
    const translatedBase = nodes[normalizeKey(base)] || exact(base) || fallbackText(base);
    const regionKey = /^(veil|面纱)$/i.test(region) ? 'Veil Proxima' : normalizeKey(region);
    const translatedRegion = regions[regionKey] || regions[region]
      || REGION_ALIASES.get(regionKey) || exact(regionKey) || fallbackText(regionKey);
    return `${translatedBase}（${translatedRegion}）`;
  }

  function component(value) {
    const match = /^(.+?)\s+(Chassis|Neuroptics|Systems)$/i.exec(value);
    if (!match) return null;
    const prefix = match[1];
    const part = match[2];
    const suffix = suffixes[part[0].toUpperCase() + part.slice(1).toLowerCase()] || part;
    return `${prefix} ${suffix}`;
  }

  function item(value, uniqueName = '') {
    let text = String(value ?? '').trim();
    if (!isZh) return stripNumberGrouping(text);
    const automatic = internalName(uniqueName);
    if (automatic) return automatic;
    if (!text) return '';

    const countMatch = /^(\d+)\s*[xX×]\s+(.+)$/.exec(text);
    if (countMatch) {
      return `${countMatch[1]} × ${item(countMatch[2])}`;
    }

    const direct = exact(text);
    if (direct) return direct;

    const creditMatch = /^([\d,]+)\s+Credits? Cache$/i.exec(text);
    if (creditMatch) return `${stripNumberGrouping(creditMatch[1])} 现金匣`;

    const blueprint = /^(.+?)\s+Blueprint$/i.exec(text);
    if (blueprint) {
      const base = blueprint[1];
      const translated = exact(base) || component(base) || fallbackText(base);
      const suffix = suffixes.Blueprint || '蓝图';
      return `${translated}${/[A-Za-z0-9]$/.test(translated) ? ' ' : ''}${suffix}`;
    }

    const amount = /^([\d,]+)\s+(.+)$/.exec(text);
    if (amount && !/^\d+\s*[xX×]\s+/.test(text)) {
      return `${stripNumberGrouping(amount[1])} ${item(amount[2])}`;
    }

    const relic = /^(Lith|Meso|Neo|Axi|Requiem)\s+(.+?)\s+Relic$/i.exec(text);
    if (relic) {
      const era = tiers[relic[1][0].toUpperCase() + relic[1].slice(1).toLowerCase()] || relic[1];
      return `${era} ${relic[2]} 遗物`;
    }

    const comp = component(text);
    if (comp) return comp;

    const plural = exact(`${text}s`) || exact(text.replace(/y$/i, 'ies'));
    if (plural) return plural;

    return fallbackText(text);
  }

  function missionType(key, fallback = '') {
    if (!isZh) return fallback || key || '';
    const dark = /^Dark Sector\s+/i.test(fallback);
    const base = dark ? fallback.replace(/^Dark Sector\s+/i, '') : fallback;
    let value = missionTypes[key] || '';
    if (!value) value = text(base) || node(base) || fallbackText(base || key) || '';
    value = value.trim();
    if (dark && value) {
      const prefix = exact('Dark Sector') || '黑暗地带';
      if (!value.startsWith(prefix)) value = `${prefix}${value}`;
    }
    return value || fallback;
  }

  function faction(key, fallback = '') {
    if (!isZh) return fallback || key || '';
    return factions[key] || factions[fallback] || exact(key) || fallbackText(fallback || key);
  }

  function syndicate(key, fallback = '') {
    if (!isZh) return fallback || key || '';
    return syndicates[key] || exact(key) || fallbackText(fallback || key);
  }

  function tier(key, fallback = '') {
    if (!isZh) return fallback || key || '';
    return tiers[key] || exact(fallback) || fallbackText(fallback || key);
  }

  function state(key) {
    if (!isZh) return key;
    return states[key] || fallbackText(key);
  }

  function modifier(value) {
    const text = String(value ?? '').trim();
    if (!text) return '';
    if (!isZh) return text;
    const direct = exact(text);
    if (direct) return direct;
    const aliases = {
      'enhanced enemy armor': 'Augmented Enemy Armor',
      'enhanced enemy shields': 'Augmented Enemy Shields',
    };
    const alias = aliases[normalizeKey(text)];
    if (alias) return exact(alias) || text;
    const restriction = /^Weapon Restriction:\s*(.+)$/i.exec(text);
    if (restriction) {
      const weapon = exact(restriction[1].replace(/\s+Only$/i, '').trim())
        || fallbackText(restriction[1].replace(/\s+Only$/i, '').trim());
      return `仅限${weapon}`;
    }
    const match = /^(Enemy (?:Elemental|Physical) Enhancement):\s*(.+)$/i.exec(text);
    if (match) {
      const base = modifierBases[match[1]] || match[1];
      const element = elements[match[2]] || match[2];
      return `${base}：${element}`;
    }
    return fallbackText(text);
  }

  function modifierFlavor(value) {
    const text = String(value ?? '').trim();
    if (!isZh || !text) return null;
    const [name, detail] = text.split(/:\s*/, 2);
    const key = normalizeKey(name);
    const aliases = {
      'enhanced enemy armor': 'augmented enemy armor',
      'enhanced enemy shields': 'augmented enemy shields',
    };
    const restriction = /^Weapon Restriction:\s*(.+)$/i.exec(text);
    if (restriction) {
      const weapon = exact(restriction[1].replace(/\s+Only$/i, '').trim())
        || fallbackText(restriction[1].replace(/\s+Only$/i, '').trim());
      const weaponFlavor = modifierFlavors['|weapon_type| only'];
      if (weaponFlavor) {
        return normalizeChineseCopy(fallbackText(weaponFlavor).replace(/\|WEAPON_TYPE\|/gi, weapon));
      }
    }
    let flavor = modifierFlavors[aliases[key] || key];
    if (!flavor) return null;
    if (detail) {
      flavor = flavor
        .replace(/\|DAMAGE_TYPE\|/gi, elements[detail] || detail)
        .replace(/\|WEAPON_TYPE\|/gi, detail);
    }
    return normalizeChineseCopy(fallbackText(flavor));
  }

  const nightwaveAliases = new Map([
    [
      'open one of each era/tier of relic (lith, meso, neo, axi)',
      '开启每个类型的遗物（古纪、前纪、中纪、后纪）。',
    ],
  ]);

  function sentence(value) {
    const raw = String(value || '').trim();
    // The live parser sometimes uses "in a mission" where the official
    // Nightwave string uses "on a mission"; normalize that harmless variant.
    const officialVariant = raw
      .replace(/\bwhile in a mission\b/gi, 'while on a mission')
      .replace(/\bwith a radiation damage\b/gi, 'with radiation damage')
      .replace(/\bcomplete\s+(\d+)\s+steel path missions\b/gi,
        'Complete $1 different Steel Path Missions');
    const alias = nightwaveAliases.get(normalizeKey(officialVariant).replace(/[.!?]+$/, ''));
    if (isZh && alias) return alias;
    const translated = isZh ? (exact(officialVariant) || template(officialVariant)) : null;
    const text = normalizeChineseCopy(translated || fallbackText(raw));
    if (!text) return '';
    if (/[\u3002\uFF01\uFF1F\u2026\u201D]$/.test(text)) return text;
    return /[\u3400-\u9fff]/u.test(text) ? `${text}\u3002` : `${text}.`;
  }

  function fillTemplate(template, fallback) {
    let text = String(template || '').trim();
    if (!text) return '';
    if (!/\|[^|]+\|/.test(text)) return text;

    const fallbackValue = String(fallback || '');
    const percent = fallbackValue.match(/-?\d+(?:\.\d+)?\s*%/);
    const number = fallbackValue.match(/-?\d+(?:\.\d+)?/);
    const value = percent ? percent[0].replace(/\s*%$/, '') : number ? number[0] : '';

    if (!value) {
      const missing = isZh ? '（官方数值未提供）' : '(value not provided)';
      return text.replace(/\s*\|[^|]+\|\s*/g, missing).trim();
    }
    text = text.replace(/\|(?:val|percent|count|time|amount)\|/gi, value);
    text = text.replace(/\|[^|]+\|/g, '');
    return text.trim();
  }

  function bountyType(value) {
    const text = String(value ?? '').trim();
    if (!text) return '';
    const vault = /^Isolation Vault Chamber ([A-C])$/i.exec(text);
    if (vault) {
      const letter = vault[1].toUpperCase();
      const tier = { A: '2', B: '1', C: '3' }[letter];
      return isZh
        ? `隔离库（等级 ${tier}）`
        : `Isolation Vault (Tier ${tier})`;
    }
    if (!isZh) return text;
    const key = normalizeKey(text);
    return BOUNTY_TYPE_OVERRIDES.get(key)
      || bountyTypes[key]
      || exact(text)
      || fallbackText(text);
  }

  function element(value) {
    const text = String(value ?? '').trim();
    if (!text) return '';
    if (!isZh) return text;
    return elements[text] || exact(text) || fallbackText(text);
  }

  function conquest(kind, key, field = 'name', fallback = '') {
    if (!isZh) return fallback || '';
    const table = kind === 'deep' ? conquestData.lab : kind === 'temporal' ? conquestData.hex : conquestData.conditions;
    const entry = key ? table?.[key] : null;
    let value = entry?.[field] || text(fallback);
    if (field === 'description') {
      value = fillTemplate(value, fallback);
      if (!value) return '';
      value = sentence(value);
    }
    return value;
  }

  function personal(key, field = 'name', fallback = '') {
    if (!isZh) return fallback || '';
    const entry = key ? conquestData.personal?.[key] : null;
    let value = entry?.[field] || text(fallback);
    if (field === 'description') {
      value = fillTemplate(value, fallback);
      if (!value) return '';
      value = sentence(value);
    }
    return value;
  }

  function text(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return '';
    if (!isZh) return stripNumberGrouping(raw);
    if (hasCjk(raw)) return normalizeChineseCopy(fallbackText(raw));
    const direct = exact(raw);
    if (direct) return direct;
    const templated = template(raw);
    if (templated) return templated;
    if (/^.+ \([^)]+\)$/.test(raw)) return node(raw);
    if (/^\d+\s*[xX]\s+/.test(raw) || /\bBlueprint\b/i.test(raw) || /\bRelic\b/i.test(raw)) {
      return item(raw);
    }
    return normalizeChineseCopy(fallbackText(raw));
  }

  function reward(rewardValue) {
    if (!rewardValue) return [];
    const output = [];
    if (Number(rewardValue.credits) > 0) {
      output.push(`${Number(rewardValue.credits)} ${isZh ? '现金' : 'Credits'}`);
    }
    for (const entry of Array.isArray(rewardValue.items) ? rewardValue.items : []) {
      const name = item(
        entry.key || entry.name || entry.label || entry.type || '',
        entry.uniqueName || '',
      );
      if (!name) continue;
      const count = Number(entry.count) || 1;
      output.push(count > 1 ? `${count} × ${name}` : name);
    }
    return output;
  }

  return {
    lang,
    terms: data,
    isZh,
    exact,
    node,
    item,
    missionType,
    faction,
    syndicate,
    tier,
    state,
    modifier,
    modifierFlavor,
    bountyType,
    element,
    normalizeChineseCopy,
    sentence,
    conquest,
    personal,
    text,
    reward,
  };
}
