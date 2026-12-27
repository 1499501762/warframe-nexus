/**
 * Current weapon-store offers and rotation helpers.
 *
 * The bundled offers mirror the vendor rotation dataset published at
 * https://1499501762.github.io/warframe-vendor-rotation-public/api/vendor/
 * and are used as the final fallback when the server API is unavailable.
 * The server prefers that dataset and falls back to the Warframe Wiki source
 * when it cannot confirm a newer rotation. Reset times are calculated locally
 * from the four-day UTC rotation epochs.
 */

export const WEAPON_STORE_ROTATION_MS = 4 * 24 * 60 * 60 * 1000;

const tenetEpoch = Date.UTC(2015, 11, 3);
const codaEpoch = Date.UTC(2025, 2, 18);
const REMOTE_CACHE_KEY = 'wf-nexus-weapon-stores-v2';
const LEGACY_REMOTE_CACHE_KEY = 'wf-nexus-weapon-stores-v1';

export const WEAPON_ELEMENT_ICONS = Object.freeze({
  Impact: 'ImpactSymbol.png',
  Cold: 'ColdSymbol.png',
  Magnetic: 'MagneticSymbol.png',
  Radiation: 'RadiationSymbol.png',
  Toxin: 'ToxinSymbol.png',
  Heat: 'HeatSymbol.png',
  Electricity: 'ElectricitySymbol.png',
});

/** Official Chinese names from the extracted Warframe localization table. */
export const WEAPON_NAME_ZH = Object.freeze({
  'Tenet Ferrox': '信条·铁晶磁轨炮',
  'Tenet Grigori': '信条·格里高利',
  'Tenet Livia': '信条·莉薇娅',
  'Tenet Exec': '信条·枢密',
  'Tenet Agendus': '信条·集议',
  'Coda Bassocyst': '终幕·低音爆囊',
  'Coda Bubonico': '终幕·横痃重炮',
  'Coda Catabolyst': '终幕·异化者',
  'Coda Caustacyst': '终幕·灼蚀变体镰',
  'Coda Hema': '终幕·血肢',
  'Coda Hirudo': '终幕·蚂蟥',
  'Coda Mire': '终幕·米尔',
  'Coda Pathocyst': '终幕·病囊飞刃',
  'Coda Pox': '终幕·脓痘',
  'Coda Sporothrix': '终幕·孢丝感染枪',
  'Coda Synapse': '终幕·突触生化枪',
  'Coda Tysis': '终幕·啐沫者',
  'Coda Motovore': '终幕·噬轮',
  'Dual Coda Torxica': '终幕·孢蚀双枪',
});

/**
 * Official item identifiers that can appear as display_name values in the
 * vendor rotation feed. Normalize them to the storefront names used by
 * WEAPON_NAME_ZH so internal IDs never reach the UI.
 */
export const WEAPON_NAME_ALIASES = Object.freeze({
  '1999infsporepistolweapon': 'Dual Coda Torxica',
  '1999infshotgunweapon': 'Coda Bassocyst',
  'codabubonicocannon': 'Coda Bubonico',
  'codacaustacyst': 'Coda Caustacyst',
  'codacatabolyst': 'Coda Catabolyst',
  'codahema': 'Coda Hema',
  'codahirudo': 'Coda Hirudo',
  'codamire': 'Coda Mire',
  'codapathocyst': 'Coda Pathocyst',
  'codapox': 'Coda Pox',
  'codasporothrix': 'Coda Sporothrix',
  'codasynapse': 'Coda Synapse',
  'codatysis': 'Coda Tysis',
  'inflichhammerweapon': 'Coda Motovore',
  'crpbeferrox': 'Tenet Ferrox',
  'crpbigslash': 'Tenet Exec',
  'crpbriefcase2hkatana': 'Tenet Livia',
  'crpbriefcasescythe': 'Tenet Grigori',
  'crphammershield': 'Tenet Agendus',
});

/** Resolve official internal weapon IDs (or regular names) to display names. */
export function canonicalWeaponStoreName(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const leaf = raw.split('/').filter(Boolean).pop() || raw;
  const key = leaf.replace(/[^A-Za-z0-9_']/g, '').toLowerCase();
  return WEAPON_NAME_ALIASES[key] || raw;
}

export const WEAPON_STORES = Object.freeze({
  tenet: Object.freeze({
    key: 'tenetWeapons',
    epoch: tenetEpoch,
    snapshot: '2026-12-25',
    offers: Object.freeze([
      Object.freeze({ en: 'Tenet Ferrox', zh: '信条·铁晶磁轨炮', element: 'Heat', bonus: 31 }),
      Object.freeze({ en: 'Tenet Grigori', zh: '信条·格里高利', element: 'Magnetic', bonus: 39.1 }),
      Object.freeze({ en: 'Tenet Livia', zh: '信条·莉薇娅', element: 'Electricity', bonus: 26 }),
      Object.freeze({ en: 'Tenet Exec', zh: '信条·枢密', element: 'Radiation', bonus: 32.7 }),
      Object.freeze({ en: 'Tenet Agendus', zh: '信条·集议', element: 'Toxin', bonus: 25 }),
    ]),
  }),
  coda: Object.freeze({
    key: 'codaWeapons',
    epoch: codaEpoch,
    batch: 'B',
    snapshot: '2026-12-25',
    offers: Object.freeze([
      Object.freeze({ en: 'Coda Bassocyst', zh: '终幕·低音爆囊', element: 'Toxin', bonus: 31.7 }),
      Object.freeze({ en: 'Coda Bubonico', zh: '终幕·横痃重炮', element: 'Impact', bonus: 56.4 }),
      Object.freeze({ en: 'Coda Caustacyst', zh: '终幕·灼蚀变体镰', element: 'Heat', bonus: 25.4 }),
      Object.freeze({ en: 'Coda Hirudo', zh: '终幕·蚂蟥', element: 'Toxin', bonus: 30.7 }),
      Object.freeze({ en: 'Coda Pathocyst', zh: '终幕·病囊飞刃', element: 'Heat', bonus: 25.4 }),
      Object.freeze({ en: 'Coda Synapse', zh: '终幕·突触生化枪', element: 'Cold', bonus: 37.1 }),
      Object.freeze({ en: 'Coda Tysis', zh: '终幕·啐沫者', element: 'Magnetic', bonus: 36.7 }),
    ]),
  }),
});

/** Next 00:00 UTC store rotation boundary strictly after the supplied time. */
export function nextWeaponStoreReset(storeKey, now = Date.now()) {
  const store = WEAPON_STORES[storeKey];
  if (!store) throw new RangeError(`Unknown weapon store: ${storeKey}`);
  const timestamp = now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(timestamp)) throw new TypeError('A finite timestamp is required');
  const next = store.epoch
    + (Math.floor((timestamp - store.epoch) / WEAPON_STORE_ROTATION_MS) + 1) * WEAPON_STORE_ROTATION_MS;
  return new Date(next);
}

export function formatWeaponStoreBonus(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(1)}%` : '—';
}

function validOffers(offers) {
  return Array.isArray(offers) && offers.length > 0 && offers.every((offer) => (
    typeof offer?.en === 'string'
    && Boolean(WEAPON_ELEMENT_ICONS[offer.element])
    && Number.isFinite(offer.bonus)
    && offer.bonus > 0
    && offer.bonus <= 100
  ));
}

/**
 * The endpoint only needs re-querying for a store whose current data has
 * expired/missing, or when its validated rotation time has passed. Between
 * rotations the server data is immutable, so polling it with every worldstate
 * refresh only adds redundant Render requests.
 */
export function needsWeaponStoreRefresh(stores, now = Date.now()) {
  if (!stores || typeof stores !== 'object') return true;
  return ['tenet', 'coda'].some((key) => {
    const store = stores[key];
    if (!store || store.expired || !validOffers(store.offers)) return true;
    const resetsAt = Date.parse(store.resetsAt);
    return !Number.isFinite(resetsAt) || now >= resetsAt;
  });
}

/**
 * Vendor-rotation data is immutable for its validated four-day window. Persist
 * a successful response per browser origin so reloads and route changes do
 * not request the same store data again before the next rotation.
 */
export function getCachedRemoteWeaponStores(now = Date.now()) {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    storage.removeItem(LEGACY_REMOTE_CACHE_KEY);
    const raw = storage.getItem(REMOTE_CACHE_KEY);
    if (!raw) return null;
    const stores = JSON.parse(raw);
    if (needsWeaponStoreRefresh(stores, now)) {
      storage.removeItem(REMOTE_CACHE_KEY);
      return null;
    }
    return stores;
  } catch {
    return null;
  }
}

function cacheRemoteWeaponStores(stores) {
  try {
    globalThis.localStorage?.setItem(REMOTE_CACHE_KEY, JSON.stringify(stores));
  } catch {
    // Storage can be unavailable; the in-page fetch result still works.
  }
}

/** Fetch the latest server-resolved store data (preferred dataset, then Wiki fallback). */
export async function fetchRemoteWeaponStores({ fetchImpl = globalThis.fetch, timeoutMs = 30_000, force = false } = {}) {
  if (!force) {
    const cached = getCachedRemoteWeaponStores();
    if (cached) return { data: cached, meta: { cacheStatus: 'local-cache' } };
  }
  const desktop = globalThis.wfNexusDesktop;
  if (typeof desktop?.fetchWeaponStores === 'function') {
    const payload = await desktop.fetchWeaponStores();
    if (!validOffers(payload?.data?.tenet?.offers) || !validOffers(payload?.data?.coda?.offers)) {
      throw new Error('Malformed weapon-store data');
    }
    if (!needsWeaponStoreRefresh(payload.data)) cacheRemoteWeaponStores(payload.data);
    return payload;
  }
  const doc = globalThis.document;
  if (!doc || typeof fetchImpl !== 'function') throw new Error('Weapon-store API is unavailable');
  const configured = doc.querySelector('meta[name="wf-nexus-api"]')?.content?.trim();
  let url;
  if (configured) {
    const base = new URL(configured, doc.baseURI);
    const normalized = base.href.endsWith('/') ? base.href : `${base.href}/`;
    url = new URL('api/weapon-stores', normalized);
  } else if (/^https?:$/i.test(globalThis.location?.protocol || '')) {
    url = new URL('api/weapon-stores', doc.baseURI);
  } else {
    throw new Error('Weapon-store API is unavailable in standalone mode');
  }
  const response = await fetchImpl(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Weapon-store API returned HTTP ${response.status}`);
  const payload = await response.json();
  if (!validOffers(payload?.data?.tenet?.offers) || !validOffers(payload?.data?.coda?.offers)) {
    throw new Error('Malformed weapon-store data');
  }
  if (!needsWeaponStoreRefresh(payload.data)) cacheRemoteWeaponStores(payload.data);
  return payload;
}
