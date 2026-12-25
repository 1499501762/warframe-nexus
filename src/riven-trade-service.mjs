import { createHash } from 'node:crypto';
import {
  parseRivenTradeData,
  RIVEN_TRADE_URL,
} from '../public/js/riven-trade.js';
import {
  createTradeSortComparators,
  sortTradeRows,
  TRADE_SORT_OPTIONS,
  tradeSortOptionByPresetId,
} from '../public/js/riven-trade-sort.js';

export const RIVEN_TRADE_TTL_MS = 6 * 60 * 60 * 1000;
export const RIVEN_TRADE_PAGE_SIZE = 100;

const LOCALES = Object.freeze({
  en: 'en-US',
  zh: 'zh-CN',
});

export class RivenTradeServiceError extends Error {
  constructor(message, code, statusCode = 400) {
    super(message);
    this.name = 'RivenTradeServiceError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

function normalizeLang(value) {
  return value === 'en' ? 'en' : 'zh';
}

function normalizePageNumber(value, fallback, { min = 0, max = Infinity } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(number)));
}

function buildPresets(rows, messagesByLocale) {
  const presetsByLang = new Map();
  for (const [lang, locale] of Object.entries(LOCALES)) {
    const comparators = createTradeSortComparators({
      locale,
      messages: messagesByLocale[lang] || {},
    });
    const presets = new Map();
    for (const option of TRADE_SORT_OPTIONS) {
      presets.set(option.presetId, sortTradeRows(rows, option.value, comparators));
    }
    presetsByLang.set(lang, presets);
  }
  return presetsByLang;
}

export class RivenTradeService {
  constructor({
    fetchImpl = globalThis.fetch,
    messagesByLocale = {},
    ttlMs = RIVEN_TRADE_TTL_MS,
    timeoutMs = 20_000,
    now = () => Date.now(),
  } = {}) {
    this.fetchImpl = fetchImpl;
    this.messagesByLocale = messagesByLocale;
    this.ttlMs = ttlMs;
    this.timeoutMs = timeoutMs;
    this.now = now;
    this.entry = null;
    this.inflight = null;
  }

  async fetchSource() {
    if (typeof this.fetchImpl !== 'function') throw new Error('Fetch is not available');
    const response = await this.fetchImpl(RIVEN_TRADE_URL, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`Official Riven trade request failed: ${response.status}`);
    const text = await response.text();
    if (!text.trim()) throw new Error('Official Riven trade data is empty');
    const rows = parseRivenTradeData(text);
    if (!rows.length) throw new Error('Official Riven trade data is empty');
    const lastModified = response.headers?.get?.('last-modified');
    const updatedAt = lastModified && Number.isFinite(Date.parse(lastModified))
      ? new Date(lastModified).toISOString()
      : null;
    return {
      rows,
      updatedAt,
      source: RIVEN_TRADE_URL,
      revision: createHash('sha256').update(text).digest('hex').slice(0, 16),
      presetsByLang: buildPresets(rows, this.messagesByLocale),
    };
  }

  async getEntry() {
    const now = this.now();
    if (this.entry && now - this.entry.fetchedAt < this.ttlMs) {
      return { ...this.entry, cacheStatus: 'hit' };
    }
    if (this.inflight) return this.inflight;

    let task;
    task = (async () => {
      try {
        const fetched = await this.fetchSource();
        this.entry = { ...fetched, fetchedAt: this.now() };
        return { ...this.entry, cacheStatus: 'fresh' };
      } catch (error) {
        if (this.entry) {
          return {
            ...this.entry,
            cacheStatus: 'stale',
            stale: true,
            error: error?.message || String(error),
          };
        }
        throw error;
      } finally {
        if (this.inflight === task) this.inflight = null;
      }
    })();
    this.inflight = task;
    return task;
  }

  static metadata(entry) {
    return {
      updatedAt: entry.updatedAt,
      source: entry.source,
      revision: entry.revision,
    };
  }

  async getPage({
    presetId,
    lang = 'zh',
    offset = 0,
    limit = RIVEN_TRADE_PAGE_SIZE,
  } = {}) {
    const option = tradeSortOptionByPresetId(presetId);
    if (!option) {
      throw new RivenTradeServiceError('Unknown Riven trade preset', 'invalid_preset', 400);
    }
    const normalizedLang = normalizeLang(lang);
    const normalizedOffset = normalizePageNumber(offset, 0, { min: 0 });
    const normalizedLimit = normalizePageNumber(limit, RIVEN_TRADE_PAGE_SIZE, {
      min: 1,
      max: RIVEN_TRADE_PAGE_SIZE,
    });
    const entry = await this.getEntry();
    const presets = entry.presetsByLang.get(normalizedLang) || new Map();
    const sorted = presets.get(option.presetId) || [];
    return {
      rows: sorted.slice(normalizedOffset, normalizedOffset + normalizedLimit),
      total: sorted.length,
      presetId: option.presetId,
      lang: normalizedLang,
      offset: normalizedOffset,
      limit: normalizedLimit,
      ...RivenTradeService.metadata(entry),
      cacheStatus: entry.cacheStatus,
      stale: Boolean(entry.stale),
    };
  }

  async getAll() {
    const entry = await this.getEntry();
    return {
      rows: entry.rows,
      total: entry.rows.length,
      ...RivenTradeService.metadata(entry),
      cacheStatus: entry.cacheStatus,
      stale: Boolean(entry.stale),
    };
  }
}
