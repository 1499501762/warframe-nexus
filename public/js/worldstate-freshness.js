/**
 * Static worldstate snapshots are a convenience fallback, not a cache of the
 * live API. Keep their usable lifetime aligned with the normal five-minute
 * live refresh interval, otherwise cycles and active-worldstate entries can
 * look current when they are not.
 */
export const STATIC_WORLDSTATE_MAX_AGE_MS = 5 * 60_000;

function parseTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }
  if (typeof value !== 'string' || !value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

export function staticWorldstateSourceTimestamp(meta, data) {
  const times = [
    parseTimestamp(meta?.fetchedAt),
    parseTimestamp(data?.timestamp),
  ].filter((value) => value != null);
  if (!times.length) return null;
  // Use the older timestamp so a mismatched pair cannot extend freshness.
  return Math.min(...times);
}

export function getStaticWorldstateFreshness(meta, data, now = Date.now()) {
  const timestamp = staticWorldstateSourceTimestamp(meta, data);
  if (timestamp == null) {
    return {
      fresh: false,
      ageMs: Number.POSITIVE_INFINITY,
      timestamp: null,
      expiresAtMs: null,
    };
  }
  const ageMs = Math.max(0, now - timestamp);
  return {
    fresh: ageMs <= STATIC_WORLDSTATE_MAX_AGE_MS,
    ageMs,
    timestamp,
    expiresAtMs: timestamp + STATIC_WORLDSTATE_MAX_AGE_MS,
  };
}
