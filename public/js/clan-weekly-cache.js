const CACHE_PREFIX = 'wf-nexus-clan-weekly-v2:';

function cacheKey(region) {
  return `${CACHE_PREFIX}${region || 'global'}`;
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function readCache(storage, key) {
  if (!storage) return null;
  try {
    const value = JSON.parse(storage.getItem(key) || 'null');
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

function writeCache(storage, key, value) {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // The weekly cache is an optimization; storage failures must not block rendering.
  }
}

/**
 * Keep Weekly Clan Rewards in a one-week cache, expiring at the next weekly
 * reset. The cached copy takes precedence within the week so the module's data
 * and update timestamp only advance when the weekly cycle advances.
 */
export function applyClanWeeklyCache(model, {
  region = 'global',
  now = Date.now(),
  storage,
} = {}) {
  const section = model?.clanWeekly;
  if (!section || !Array.isArray(section.weeks)) return model;
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const expiresMs = Date.parse(section.expiresAt);
  if (!Number.isFinite(nowMs) || !Number.isFinite(expiresMs)) return model;

  const key = cacheKey(region);
  const store = resolveStorage(storage);
  const cached = readCache(store, key);
  const currentWeek = section.weeks[0]?.week ?? null;
  const cachedWeek = cached?.weeks?.[0]?.week ?? null;
  const cacheValid = cached
    && cached.expiresAt === section.expiresAt
    && expiresMs > nowMs
    && Array.isArray(cached.weeks)
    && cached.weeks.length > 0
    && (currentWeek == null || cachedWeek == null || cachedWeek === currentWeek);

  if (cacheValid) {
    return {
      ...model,
      clanWeekly: {
        ...section,
        weeks: cached.weeks,
        updatedAt: cached.updatedAt || section.updatedAt,
      },
    };
  }

  if (section.weeks.length > 0 && expiresMs > nowMs) {
    writeCache(store, key, {
      updatedAt: section.updatedAt,
      expiresAt: section.expiresAt,
      weeks: section.weeks,
    });
  }
  return model;
}
