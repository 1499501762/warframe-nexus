import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import path from 'node:path';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';

const DAY_MS = 24 * 60 * 60 * 1000;
const STATS_SCHEMA = 1;
const VERSION_PATTERN = /^[0-9A-Za-z][0-9A-Za-z._+-]{0,31}$/;
const KNOWN_APIS = new Set(['/api/worldstate', '/api/weapon-stores']);
const WEB_RESOURCES = new Set([
  'web:document', 'web:css', 'web:js', 'web:data', 'web:image', 'web:font', 'web:other', 'web:sw.js',
]);

function isoDay(timestamp) {
  return new Date(timestamp).toISOString().slice(0, 10);
}

/** Normalize a client address without storing untrusted header garbage. */
export function normalizeStatsIp(value) {
  let ip = String(value ?? '').trim();
  if (!ip) return 'unknown';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip.startsWith('[')) {
    const end = ip.indexOf(']');
    if (end > 0) ip = ip.slice(1, end);
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.slice(0, ip.lastIndexOf(':'));
  }
  const zone = ip.indexOf('%');
  if (zone >= 0) ip = ip.slice(0, zone);
  return isIP(ip) ? ip : 'unknown';
}

/** Missing page versions stay visible as unknown; malformed values are not stored verbatim. */
export function normalizeStatsVersion(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw === null || String(raw).trim() === '') return 'unknown';
  const text = String(raw).trim();
  return VERSION_PATTERN.test(text) ? text : 'invalid';
}

/** Only API paths are tracked; unknown API routes are grouped to bound cardinality. */
export function normalizeStatsApi(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/api/')) return null;
  // Admin queries and Render's frequent internal health checks are not user traffic.
  if (pathname === '/api/stats' || pathname === '/api/health') return null;
  return KNOWN_APIS.has(pathname) ? pathname : '/api/*';
}

/** Classify every HTTP resource for comparing API usage with Render's total request metric. */
export function normalizeStatsResource(pathname) {
  if (typeof pathname !== 'string') return null;
  if (pathname === 'system:health' || WEB_RESOURCES.has(pathname)) return pathname;
  if (!pathname.startsWith('/')) return null;
  if (pathname === '/api/stats') return null;
  if (pathname === '/api/health') return 'system:health';
  if (pathname.startsWith('/api/')) return normalizeStatsApi(pathname);
  if (pathname === '/sw.js') return 'web:sw.js';
  if (pathname === '/' || pathname.endsWith('.html')) return 'web:document';
  const extension = path.extname(pathname).toLowerCase();
  if (extension === '.css') return 'web:css';
  if (extension === '.js' || extension === '.mjs') return 'web:js';
  if (extension === '.json' || extension === '.webmanifest' || extension === '.csv') return 'web:data';
  if (['.png', '.jpg', '.jpeg', '.webp', '.svg', '.ico'].includes(extension)) return 'web:image';
  if (extension === '.woff2' || extension === '.woff') return 'web:font';
  return 'web:other';
}

export function statsAuthorized(request, expectedToken) {
  if (!expectedToken) return false;
  const match = /^Bearer\s+(.+)$/i.exec(String(request.headers.authorization || '').trim());
  if (!match) return false;
  const actual = createHash('sha256').update(match[1].trim()).digest();
  const expected = createHash('sha256').update(expectedToken).digest();
  return timingSafeEqual(actual, expected);
}

function entryKey(entry) {
  return `${entry.date}\u0000${entry.ip}\u0000${entry.api}\u0000${entry.version}`;
}

function validTimestamp(value) {
  const timestamp = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(timestamp) && timestamp >= 0 ? timestamp : null;
}

function addSummary(groups, key, entry) {
  let group = groups.get(key);
  if (!group) {
    group = { key, requests: 0, ips: new Set(), versions: new Set(), apis: new Set() };
    groups.set(key, group);
  }
  group.requests += entry.count;
  group.ips.add(entry.ip);
  group.versions.add(entry.version);
  group.apis.add(entry.api);
}

function sortedSummary(groups, keyName, { includeLabels = false } = {}) {
  return [...groups.values()]
    .sort((a, b) => b.requests - a.requests || String(a.key).localeCompare(String(b.key)))
    .map((group) => ({
      [keyName]: group.key,
      requests: group.requests,
      uniqueIps: group.ips.size,
      ...(includeLabels ? {
        uniqueVersions: group.versions.size,
        versions: [...group.versions].sort(),
        apis: [...group.apis].sort(),
      } : {}),
    }));
}

/**
 * Aggregates request metadata per UTC day and persists a periodic snapshot.
 * The file is intentionally local and optional: without a file path the store
 * still works in memory.
 */
export class RequestStatsStore {
  constructor({
    filePath = null,
    retentionDays = 30,
    flushDelayMs = 5_000,
    now = () => Date.now(),
    onError = (error) => console.warn(`[stats] ${error.message || error}`),
  } = {}) {
    this.filePath = filePath;
    this.retentionDays = Math.max(1, Math.trunc(Number(retentionDays)) || 30);
    this.flushDelayMs = Math.max(50, Math.trunc(Number(flushDelayMs)) || 5_000);
    this.now = now;
    this.onError = onError;
    this.entries = new Map();
    this.startedAt = new Date(this.now()).toISOString();
    this.dirty = false;
    this.flushTimer = null;
    this.pendingFlush = null;
    this.pruneDay = isoDay(this.now());
  }

  async load() {
    if (!this.filePath) return this;
    try {
      const parsed = JSON.parse(await readFile(this.filePath, 'utf8'));
      if (parsed?.schema !== STATS_SCHEMA || !Array.isArray(parsed.entries)) {
        throw new Error('unsupported request statistics file');
      }
      const loaded = new Map();
      for (const entry of parsed.entries) {
        const count = Number(entry?.count);
        const firstSeenAt = validTimestamp(entry?.firstSeenAt);
        const lastSeenAt = validTimestamp(entry?.lastSeenAt);
        const api = normalizeStatsResource(entry?.api);
        const date = /^\d{4}-\d{2}-\d{2}$/.test(String(entry?.date || '')) ? entry.date : null;
        if (!Number.isSafeInteger(count) || count < 1 || firstSeenAt === null
          || lastSeenAt === null || !api || !date) continue;
        const normalized = {
          date,
          ip: normalizeStatsIp(entry.ip),
          api,
          version: normalizeStatsVersion(entry.version),
          count,
          firstSeenAt,
          lastSeenAt,
        };
        loaded.set(entryKey(normalized), normalized);
      }
      this.entries = loaded;
      if (validTimestamp(parsed.startedAt) !== null) this.startedAt = new Date(parsed.startedAt).toISOString();
      this._prune(this.now());
      this.pruneDay = isoDay(this.now());
    } catch (error) {
      if (error?.code !== 'ENOENT') this.onError(error);
    }
    return this;
  }

  _prune(timestamp) {
    const cutoff = isoDay(timestamp - (this.retentionDays - 1) * DAY_MS);
    for (const [key, entry] of this.entries) {
      if (entry.date < cutoff) this.entries.delete(key);
    }
  }

  _scheduleFlush() {
    if (!this.filePath || this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.flush();
    }, this.flushDelayMs);
    this.flushTimer.unref?.();
  }

  record({ ip, api, version, at = this.now() } = {}) {
    const normalizedApi = normalizeStatsResource(api);
    if (!normalizedApi || !Number.isFinite(at)) return null;
    const date = isoDay(at);
    if (date !== this.pruneDay) {
      this._prune(this.now());
      this.pruneDay = date;
    }
    const entry = {
      date,
      ip: normalizeStatsIp(ip),
      api: normalizedApi,
      version: normalizeStatsVersion(version),
      count: 1,
      firstSeenAt: at,
      lastSeenAt: at,
    };
    const key = entryKey(entry);
    const existing = this.entries.get(key);
    if (existing) {
      existing.count += 1;
      existing.lastSeenAt = at;
    } else {
      this.entries.set(key, entry);
    }
    this.dirty = true;
    this._scheduleFlush();
    return existing || entry;
  }

  _serialize() {
    return {
      schema: STATS_SCHEMA,
      startedAt: this.startedAt,
      updatedAt: new Date(this.now()).toISOString(),
      entries: [...this.entries.values()].map((entry) => ({
        ...entry,
        firstSeenAt: new Date(entry.firstSeenAt).toISOString(),
        lastSeenAt: new Date(entry.lastSeenAt).toISOString(),
      })),
    };
  }

  async flush() {
    if (!this.filePath || !this.dirty) return false;
    if (this.pendingFlush) {
      await this.pendingFlush;
      return this.flush();
    }
    const snapshot = this._serialize();
    this.dirty = false;
    const write = (async () => {
      try {
        await mkdir(path.dirname(this.filePath), { recursive: true });
        const temporary = `${this.filePath}.${process.pid}.tmp`;
        await writeFile(temporary, JSON.stringify(snapshot), 'utf8');
        await rename(temporary, this.filePath);
        return true;
      } catch (error) {
        this.dirty = true;
        this.onError(error);
        return false;
      }
    })();
    this.pendingFlush = write.finally(() => { this.pendingFlush = null; });
    return this.pendingFlush;
  }

  async close() {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flush();
  }

  snapshot({ date = null, api = null, version = null, ip = null, limit = 500 } = {}) {
    const boundedLimit = Math.min(5_000, Math.max(1, Math.trunc(Number(limit)) || 500));
    const rows = [...this.entries.values()].filter((entry) => (
      (!date || entry.date === date)
      && (!api || entry.api === api)
      && (!version || entry.version === version)
      && (!ip || entry.ip === ip)
    ));
    rows.sort((a, b) => b.count - a.count || b.lastSeenAt - a.lastSeenAt || entryKey(a).localeCompare(entryKey(b)));
    const byDate = new Map();
    const byApi = new Map();
    const byVersion = new Map();
    const byIp = new Map();
    const byResource = new Map();
    const ips = new Set();
    const versions = new Set();
    const apis = new Set();
    let apiRequests = 0;
    let requests = 0;
    for (const entry of rows) {
      requests += entry.count;
      ips.add(entry.ip);
      versions.add(entry.version);
      addSummary(byDate, entry.date, entry);
      addSummary(byVersion, entry.version, entry);
      addSummary(byIp, entry.ip, entry);
      addSummary(byResource, entry.api, entry);
      if (entry.api.startsWith('/api/')) {
        apiRequests += entry.count;
        apis.add(entry.api);
        addSummary(byApi, entry.api, entry);
      }
    }
    return {
      generatedAt: new Date(this.now()).toISOString(),
      timezone: 'UTC',
      retentionDays: this.retentionDays,
      startedAt: this.startedAt,
      filters: { date, api, version, ip },
      requests,
      apiRequests,
      uniqueIps: ips.size,
      uniqueApis: apis.size,
      uniqueResources: byResource.size,
      uniqueVersions: versions.size,
      byDate: sortedSummary(byDate, 'date'),
      byApi: sortedSummary(byApi, 'api'),
      byResource: sortedSummary(byResource, 'resource'),
      byVersion: sortedSummary(byVersion, 'version'),
      byIp: sortedSummary(byIp, 'ip', { includeLabels: true }).slice(0, boundedLimit),
      combinationCount: rows.length,
      combinations: rows.slice(0, boundedLimit).map((entry) => ({
        date: entry.date,
        ip: entry.ip,
        api: entry.api,
        version: entry.version,
        count: entry.count,
        firstSeenAt: new Date(entry.firstSeenAt).toISOString(),
        lastSeenAt: new Date(entry.lastSeenAt).toISOString(),
      })),
    };
  }
}
