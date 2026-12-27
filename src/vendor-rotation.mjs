import {
  WEAPON_ELEMENT_ICONS,
  WEAPON_STORES,
  WEAPON_STORE_ROTATION_MS,
  canonicalWeaponStoreName,
  nextWeaponStoreReset,
} from '../public/js/weapon-stores.js';

export const VENDOR_ROTATION_BASE_URL =
  'https://1499501762.github.io/warframe-vendor-rotation-public/api/vendor';

/**
 * Coda batches alternate every four days from the 2025-03-18 UTC epoch.
 */
export function codaBatchAt(now = Date.now()) {
  const epoch = WEAPON_STORES.coda.epoch;
  const loop = 2 * WEAPON_STORE_ROTATION_MS;
  const phase = (((Number(now) - epoch) % loop) + loop) % loop;
  return phase < WEAPON_STORE_ROTATION_MS ? 'A' : 'B';
}

function normalizeOffers(items, scope) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
    throw new Error(
      `Unexpected ${scope} weapon count: ${Array.isArray(items) ? items.length : 0}`
    );
  }
  const names = new Set();
  return items.map((item) => {
    const en = canonicalWeaponStoreName(item?.display_name);
    const element = String(item?.element || '').trim();
    const bonus = Number(item?.percent_1dp ?? item?.percent);
    if (!en || names.has(en)) {
      throw new Error(`Invalid ${scope} weapon name: ${en}`);
    }
    names.add(en);
    if (!WEAPON_ELEMENT_ICONS[element]) {
      throw new Error(`Unknown ${scope} element: ${element}`);
    }
    if (!Number.isFinite(bonus) || bonus <= 0 || bonus > 100) {
      throw new Error(`Invalid ${scope} valence bonus: ${bonus}`);
    }
    return { en, element, bonus };
  });
}

function validateRotation(payload, scope) {
  if (!payload || typeof payload !== 'object') {
    throw new Error(`Invalid ${scope} rotation payload`);
  }
  if (
    Number(payload.schema) !== 1
    || payload.kind !== 'rotation'
    || payload.vendor !== scope
  ) {
    throw new Error(`Unexpected ${scope} rotation payload`);
  }
  const expiresAtMs = Number(payload.expires_at_ms);
  if (!Number.isFinite(expiresAtMs)) {
    throw new Error(`Missing ${scope} expiry time`);
  }
  const expectedExpiry = nextWeaponStoreReset(scope, expiresAtMs - 1).getTime();
  if (expectedExpiry !== expiresAtMs) {
    throw new Error(`${scope} expiry does not match the four-day rotation cycle`);
  }
  if (
    payload.expiry_validation
    && payload.expiry_validation.status
    && payload.expiry_validation.status !== 'valid'
    && payload.expiry_validation.status !== 'expired'
  ) {
    throw new Error(
      `Invalid ${scope} expiry validation: ${payload.expiry_validation.status}`
    );
  }
  const offers = normalizeOffers(payload.items, scope);
  if (
    Number.isFinite(Number(payload.item_count))
    && Number(payload.item_count) !== offers.length
  ) {
    throw new Error(`Mismatched ${scope} item count`);
  }
  return { offers, expiresAtMs };
}

async function fetchRotation(scope, { fetchImpl, timeoutMs }) {
  const url = `${VENDOR_ROTATION_BASE_URL}/${scope}.json`;
  let response;
  try {
    response = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new Error(
      `Vendor ${scope} data request failed: ${error.message || error}`
    );
  }
  if (!response?.ok) {
    throw new Error(`Vendor ${scope} data returned HTTP ${response?.status}`);
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Vendor ${scope} data returned non-JSON content`);
  }
  return validateRotation(payload, scope);
}

export async function fetchVendorWeaponStore(scope, {
  fetchImpl = globalThis.fetch,
  now = Date.now(),
  timeoutMs = 20_000,
} = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('Fetch is not available');
  const timestamp = now instanceof Date ? now.getTime() : Number(now);
  const data = await fetchRotation(scope, { fetchImpl, timeoutMs });
  return {
    ...(scope === 'coda' ? { batch: codaBatchAt(timestamp) } : {}),
    offers: data.offers,
    resetsAt: new Date(data.expiresAtMs).toISOString(),
    expiresAtMs: data.expiresAtMs,
  };
}

export async function fetchVendorWeaponStores({
  fetchImpl = globalThis.fetch,
  now = Date.now(),
  timeoutMs = 20_000,
} = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('Fetch is not available');
  const [tenet, coda] = await Promise.all([
    fetchVendorWeaponStore('tenet', { fetchImpl, now, timeoutMs }),
    fetchVendorWeaponStore('coda', { fetchImpl, now, timeoutMs }),
  ]);
  return { tenet, coda };
}

export function bundledWeaponStores(now = Date.now()) {
  const timestamp = now instanceof Date ? now.getTime() : Number(now);
  return {
    tenet: {
      offers: WEAPON_STORES.tenet.offers.map(({ en, element, bonus }) => ({
        en,
        element,
        bonus,
      })),
      resetsAt: nextWeaponStoreReset('tenet', timestamp).toISOString(),
    },
    coda: {
      batch: WEAPON_STORES.coda.batch,
      offers: WEAPON_STORES.coda.offers.map(({ en, element, bonus }) => ({
        en,
        element,
        bonus,
      })),
      resetsAt: nextWeaponStoreReset('coda', timestamp).toISOString(),
    },
    snapshot: WEAPON_STORES.tenet.snapshot,
  };
}
