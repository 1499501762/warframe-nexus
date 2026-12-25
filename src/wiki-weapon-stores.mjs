import {
  WEAPON_ELEMENT_ICONS,
  WEAPON_STORES,
  WEAPON_STORE_ROTATION_MS,
  nextWeaponStoreReset,
} from '../public/js/weapon-stores.js';

export const WIKI_API_URL = 'https://wiki.warframe.com/api.php';
export const WIKI_USER_AGENT = 'WarframeNexus/1.3 (community utility; https://github.com/zjm960929/warframe-nexus)';

const WIKI_PAGES = { tenet: 'Tenet_Weapons', coda: 'Coda_Weapons' };
const TABLE = /<table[\s\S]*?<\/table>/g;
const ROW = /<tr>\s*<td>([\s\S]*?)<\/td>\s*<td>\{\{D\|([^}|]+)\}\}<\/td>\s*<td>\{\{ValenceBonusPercentageColor\|\s*([\d.]+)\s*\}\}<\/td>\s*<\/tr>/g;
const WEAPON_TEMPLATE = /\{\{Weapon\|([^}|]+)(?:\|[^}]*)?\}\}/;

export function parseValenceRows(table) {
  return [...String(table || '').matchAll(ROW)].map(([, cell, element, percent]) => ({
    en: (WEAPON_TEMPLATE.exec(cell)?.[1] || cell).trim(),
    element: String(element).trim(),
    bonus: Number.parseFloat(percent),
  }));
}

function validateOffers(rows, kind) {
  if (!rows.length || rows.length > 30) throw new Error(`Unexpected ${kind} weapon count: ${rows.length}`);
  const names = new Set();
  for (const row of rows) {
    if (!row.en || names.has(row.en)) throw new Error(`Invalid ${kind} weapon name: ${row.en}`);
    names.add(row.en);
    if (!WEAPON_ELEMENT_ICONS[row.element]) throw new Error(`Unknown ${kind} element: ${row.element}`);
    if (!Number.isFinite(row.bonus) || row.bonus <= 0 || row.bonus > 100) {
      throw new Error(`Invalid ${kind} valence bonus: ${row.bonus}`);
    }
  }
  return rows;
}

export function extractWikitext(payload) {
  const wikitext = payload?.parse?.wikitext;
  if (typeof wikitext === 'string') return wikitext;
  if (typeof wikitext?.['*'] === 'string') return wikitext['*'];
  throw new Error('Wiki response did not contain wikitext');
}

export function parseTenetWikitext(wikitext) {
  const tables = String(wikitext || '').match(TABLE) || [];
  const table = tables.find((entry) => entry.includes('Bonus %'));
  if (!table) throw new Error('Tenet wikitext did not contain a valence-bonus table');
  return validateOffers(parseValenceRows(table), 'Tenet');
}

export function codaBatchAt(now = Date.now()) {
  const epoch = WEAPON_STORES.coda.epoch;
  const loop = 2 * WEAPON_STORE_ROTATION_MS;
  const phase = (((Number(now) - epoch) % loop) + loop) % loop;
  return phase < WEAPON_STORE_ROTATION_MS ? 'A' : 'B';
}

export function parseCodaWikitext(wikitext, now = Date.now()) {
  const batch = codaBatchAt(now);
  const tables = String(wikitext || '').match(TABLE) || [];
  const table = tables.find((entry) => entry.includes(`Weapon (Batch ${batch})`));
  if (!table) throw new Error(`Coda wikitext did not contain the Batch ${batch} table`);
  return { batch, offers: validateOffers(parseValenceRows(table), 'Coda') };
}

async function fetchWikitext(page, { fetchImpl, timeoutMs }) {
  const url = new URL(WIKI_API_URL);
  url.search = new URLSearchParams({
    action: 'parse',
    page,
    prop: 'wikitext',
    format: 'json',
    formatversion: '2',
  });
  const response = await fetchImpl(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': WIKI_USER_AGENT,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`Wiki ${page} returned HTTP ${response.status}`);
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Wiki ${page} returned non-JSON content`);
  }
  return extractWikitext(payload);
}

export async function fetchWikiWeaponStores({ fetchImpl = globalThis.fetch, now = Date.now(), timeoutMs = 20_000 } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('Fetch is not available');
  const timestamp = now instanceof Date ? now.getTime() : Number(now);
  const [tenetSource, codaSource] = await Promise.all([
    fetchWikitext(WIKI_PAGES.tenet, { fetchImpl, timeoutMs }),
    fetchWikitext(WIKI_PAGES.coda, { fetchImpl, timeoutMs }),
  ]);
  const tenetOffers = parseTenetWikitext(tenetSource);
  const { batch, offers: codaOffers } = parseCodaWikitext(codaSource, timestamp);
  return {
    tenet: {
      offers: tenetOffers,
      resetsAt: nextWeaponStoreReset('tenet', timestamp).toISOString(),
    },
    coda: {
      batch,
      offers: codaOffers,
      resetsAt: nextWeaponStoreReset('coda', timestamp).toISOString(),
    },
  };
}

export function bundledWeaponStores(now = Date.now()) {
  const timestamp = now instanceof Date ? now.getTime() : Number(now);
  return {
    tenet: {
      offers: WEAPON_STORES.tenet.offers.map(({ en, element, bonus }) => ({ en, element, bonus })),
      resetsAt: nextWeaponStoreReset('tenet', timestamp).toISOString(),
    },
    coda: {
      batch: WEAPON_STORES.coda.batch,
      offers: WEAPON_STORES.coda.offers.map(({ en, element, bonus }) => ({ en, element, bonus })),
      resetsAt: nextWeaponStoreReset('coda', timestamp).toISOString(),
    },
    snapshot: WEAPON_STORES.tenet.snapshot,
  };
}
