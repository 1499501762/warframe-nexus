export const RIVEN_TRADE_URL = 'https://www-static.warframe.com/repos/weeklyRivensPC.json';

export const RIVEN_TRADE_TYPE_KEYS = Object.freeze({
  'Rifle Riven Mod': 'riven.type.rifle',
  'Shotgun Riven Mod': 'riven.type.shotgun',
  'Pistol Riven Mod': 'riven.type.pistol',
  'Kitgun Riven Mod': 'riven.type.kitgun',
  'Melee Riven Mod': 'riven.type.melee',
  'Zaw Riven Mod': 'riven.type.zaw',
  'Archgun Riven Mod': 'riven.type.archgun',
});

// Trade-only weapon names that are absent from the player-weapon OCR list,
// including companion/archwing weapons and alternate weapon variants. Names
// are taken from the official localization table; keep the English keys in
// sync with the weekly payload.
export const RIVEN_TRADE_WEAPON_ZH = Object.freeze({
  Akaten: '阿卡腾',
  Artax: '阿塔克斯',
  Batoten: '巴托腾',
  'Burst Laser': '激光点发',
  Cryotra: '急冻喷枪',
  Dabormu: '达博姆',
  Deconstructor: '分离',
  'Deth Machine Rifle': '死亡机枪',
  Helstrum: '赫尔斯壮',
  Lacerten: '莱斯腾',
  'Laser Rifle': '激光步枪',
  Multron: '多连穿甲枪',
  'Rain & Shine': '阴晴',
  'Stena-Zix': '斯特纳-齐克斯',
  Stinger: '毒刺',
  Sweeper: '扫除者',
  Tazicor: '泰瑟步枪',
  Verglas: '冰凇',
  'Verglas Prime': '冰凇 Prime',
  'Vinquibus (Melee)': '制胜者（近战）',
  Vondar: '万噩',
  Vulcax: '金工火舌',
  Vulklok: '金工火枪',
});

export const RIVEN_TRADE_COMPANION_WEAPONS = Object.freeze([
  'Artax',
  'Burst Laser',
  'Cryotra',
  'Deconstructor',
  'Deth Machine Rifle',
  'Helstrum',
  'Laser Rifle',
  'Multron',
  'Stinger',
  'Sweeper',
  'Tazicor',
  'Verglas',
  'Verglas Prime',
  'Vulcax',
  'Vulklok',
  'Batoten',
  'Lacerten',
  'Akaten',
]);

const RIVEN_TRADE_COMPANION_SET = new Set(
  RIVEN_TRADE_COMPANION_WEAPONS.map((name) => name.toLowerCase()),
);

export function isCompanionTradeWeapon(value) {
  return RIVEN_TRADE_COMPANION_SET.has(String(value ?? '').trim().toLowerCase());
}

function readSingleQuoted(source, start) {
  let value = '';
  let index = start + 1;
  while (index < source.length) {
    const character = source[index];
    if (character === '\\') {
      const escaped = source[index + 1];
      if (escaped === 'u') {
        const hex = source.slice(index + 2, index + 6);
        if (/^[0-9a-f]{4}$/i.test(hex)) {
          value += String.fromCharCode(Number.parseInt(hex, 16));
          index += 6;
          continue;
        }
      }
      const escapes = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v' };
      value += escapes[escaped] ?? escaped ?? '';
      index += 2;
      continue;
    }
    if (character === "'") return { value, next: index + 1 };
    value += character;
    index += 1;
  }
  throw new Error('Unterminated string in Riven trade data');
}

/**
 * The official weekly file is a JavaScript object literal, not strict JSON:
 * keys are bare and strings use single quotes. Convert only that simple
 * syntax into JSON; never evaluate the downloaded text.
 */
export function rivenTradeJsonText(source) {
  const input = String(source ?? '').replace(/^\uFEFF/, '');
  let output = '';
  let index = 0;
  while (index < input.length) {
    const character = input[index];
    if (character === "'") {
      const quoted = readSingleQuoted(input, index);
      output += JSON.stringify(quoted.value);
      index = quoted.next;
      continue;
    }
    if (character === '"') {
      let end = index + 1;
      while (end < input.length) {
        if (input[end] === '\\') {
          end += 2;
          continue;
        }
        if (input[end] === '"') {
          end += 1;
          break;
        }
        end += 1;
      }
      output += input.slice(index, end);
      index = end;
      continue;
    }
    if (/[A-Za-z_$]/.test(character)) {
      let end = index + 1;
      while (end < input.length && /[\w$]/.test(input[end])) end += 1;
      const identifier = input.slice(index, end);
      let lookahead = end;
      while (/\s/.test(input[lookahead] || '')) lookahead += 1;
      output += input[lookahead] === ':' ? JSON.stringify(identifier) : identifier;
      index = end;
      continue;
    }
    output += character;
    index += 1;
  }
  return output.replace(/,(\s*[\]}])/g, '$1');
}

function finiteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

export function parseRivenTradeData(source) {
  let parsed;
  try {
    parsed = JSON.parse(rivenTradeJsonText(source));
  } catch (error) {
    throw new Error(`Invalid Riven trade data: ${error.message}`);
  }
  if (!Array.isArray(parsed)) throw new Error('Riven trade data must be an array');

  return parsed
    .filter((row) => row && typeof row === 'object')
    .map((row) => ({
      itemType: String(row.itemType ?? '').trim(),
      compatibility: row.compatibility == null ? null : String(row.compatibility).trim() || null,
      rerolled: Boolean(row.rerolled),
      avg: finiteNumber(row.avg),
      stddev: finiteNumber(row.stddev),
      min: finiteNumber(row.min),
      max: finiteNumber(row.max),
      pop: Math.max(0, Math.trunc(finiteNumber(row.pop))),
      median: finiteNumber(row.median),
    }))
    .filter((row) => row.itemType);
}

/** Fetch the weekly file and use its Last-Modified header as the data date. */
export async function fetchRivenTradeData(fetchImpl = globalThis.fetch) {
  const desktop = globalThis.wfNexusDesktop;
  if (typeof desktop?.getRivenTradeData === 'function') {
    const remote = await desktop.getRivenTradeData();
    if (!remote?.text) throw new Error('Official Riven trade data is empty');
    const rows = parseRivenTradeData(remote.text);
    if (!rows.length) throw new Error('Official Riven trade data is empty');
    return {
      rows,
      updatedAt: remote.updatedAt ? new Date(remote.updatedAt) : null,
      source: RIVEN_TRADE_URL,
    };
  }
  if (typeof fetchImpl !== 'function') throw new Error('Fetch is not available');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetchImpl(RIVEN_TRADE_URL, {
      cache: 'no-cache',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Riven trade request failed: ${response.status}`);
    const rows = parseRivenTradeData(await response.text());
    if (!rows.length) throw new Error('Riven trade data is empty');
    const lastModified = response.headers?.get?.('last-modified');
    const updatedAt = lastModified && Number.isFinite(Date.parse(lastModified))
      ? new Date(lastModified)
      : null;
    return { rows, updatedAt, source: RIVEN_TRADE_URL };
  } finally {
    clearTimeout(timeout);
  }
}
