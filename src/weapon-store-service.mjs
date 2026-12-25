import {
  WEAPON_STORE_ROTATION_MS,
  nextWeaponStoreReset,
} from '../public/js/weapon-stores.js';
import {
  bundledWeaponStores,
  fetchVendorWeaponStore,
} from './vendor-rotation.mjs';
import { fetchWikiWeaponStore } from './wiki-weapon-stores.mjs';

/**
 * After a four-day rotation expires, wait one minute before taking the first
 * expiry refresh, then retry every 90 seconds up to three additional times.
 * Only after those attempts do we fall back to the original wiki source.
 */
export const WEAPON_STORE_FIRST_EXPIRY_WAIT_MS = 60_000;
export const WEAPON_STORE_RETRY_INTERVAL_MS = 90_000;
export const WEAPON_STORE_MAX_RETRIES = 3;
const MAX_EXPIRY_ATTEMPTS = WEAPON_STORE_MAX_RETRIES + 1;
const FALLBACK_RECHECK_MS = 30 * 60 * 1000;

const SCOPES = ['tenet', 'coda'];
const SOURCE_VENDOR = 'vendor-rotation';
const SOURCE_WIKI = 'wiki';
const SOURCE_BUNDLED = 'bundled';

function toTimestamp(value) {
  const timestamp = value instanceof Date ? value.getTime() : Number(value);
  if (!Number.isFinite(timestamp)) throw new TypeError('A finite timestamp is required');
  return timestamp;
}

function errorMessage(error) {
  return String(error?.message || error);
}

function storeData(snapshot) {
  return {
    ...(snapshot.batch ? { batch: snapshot.batch } : {}),
    offers: snapshot.offers,
    resetsAt: snapshot.resetsAt,
  };
}

function offerSignature(offers) {
  return (Array.isArray(offers) ? offers : [])
    .map((offer) => `${offer.en}\u0000${offer.element}\u0000${offer.bonus}`)
    .sort()
    .join('\u0001');
}

function currentRotationStart(scope, now) {
  return nextWeaponStoreReset(scope, now).getTime() - WEAPON_STORE_ROTATION_MS;
}

/**
 * Resolve the Tenet/Coda store data sources with a per-store expiry state
 * machine. Preferred vendor-rotation data is used while its own expiry is in
 * the future. A fallback to the wiki source only happens after the expiry
 * retry schedule has been exhausted (or the preferred source failed to load).
 */
export class WeaponStoreService {
  constructor({
    fetchVendor = fetchVendorWeaponStore,
    fetchWiki = fetchWikiWeaponStore,
    fetchBundled = bundledWeaponStores,
    now = () => Date.now(),
    schedule = (callback, delay) => setTimeout(callback, delay),
    cancel = (handle) => clearTimeout(handle),
    logger = console,
  } = {}) {
    this.fetchVendor = fetchVendor;
    this.fetchWiki = fetchWiki;
    this.fetchBundled = fetchBundled;
    this.now = now;
    this.schedule = schedule;
    this.cancel = cancel;
    this.logger = logger;

    this.states = Object.fromEntries(
      SCOPES.map((scope) => [scope, this._createState(scope)]),
    );
    this.timer = null;
    this.running = null;
    this.fetchSequence = 0;
  }

  _createState(scope) {
    return {
      scope,
      stage: 'initial',
      current: null,
      vendor: null,
      attempts: 0,
      nextActionAtMs: 0,
      lastAttemptAtMs: null,
      fetchedAtMs: null,
      lastError: null,
    };
  }

  _now() {
    return toTimestamp(this.now());
  }

  _clearTimer() {
    if (this.timer == null) return;
    this.cancel(this.timer);
    this.timer = null;
  }

  _schedule() {
    this._clearTimer();
    const times = Object.values(this.states)
      .map((state) => state.nextActionAtMs)
      .filter((value) => Number.isFinite(value));
    if (times.length === 0) return;
    const next = Math.min(...times);
    const delay = Math.max(0, next - this._now());
    this.timer = this.schedule(() => {
      this.timer = null;
      void this._runDue().catch((error) => {
        this.logger?.warn?.(`[weapon-stores] ${errorMessage(error)}`);
      });
    }, delay);
    this.timer?.unref?.();
  }

  async _runDue() {
    if (this.running) return this.running;
    this.running = (async () => {
      this._clearTimer();
      while (true) {
        const now = this._now();
        const due = Object.values(this.states)
          .filter((state) => Number.isFinite(state.nextActionAtMs) && state.nextActionAtMs <= now);
        if (due.length === 0) break;
        await Promise.all(due.map((state) => this._advance(state, now)));
      }
      this._schedule();
    })().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  async _advance(state, now) {
    try {
      if (state.stage === 'fallback') {
        await this._refreshFallback(state, now);
      } else {
        await this._refreshPreferred(state, now);
      }
    } catch (error) {
      state.lastError = errorMessage(error);
      this._useBundled(state, now, true);
      state.stage = 'fallback';
      state.nextActionAtMs = now + FALLBACK_RECHECK_MS;
    }
  }

  _useVendor(state, snapshot, now) {
    state.vendor = snapshot;
    state.current = {
      data: storeData(snapshot),
      source: SOURCE_VENDOR,
      expired: false,
    };
    state.stage = 'vendor';
    state.attempts = 0;
    state.nextActionAtMs = snapshot.expiresAtMs + WEAPON_STORE_FIRST_EXPIRY_WAIT_MS;
    state.lastAttemptAtMs = now;
    state.fetchedAtMs = now;
    state.lastError = null;
  }

  async _refreshPreferred(state, now) {
    const previousStage = state.stage;
    let snapshot;
    try {
      snapshot = await this.fetchVendor(state.scope, { now });
    } catch (error) {
      this.fetchSequence += 1;
      state.lastAttemptAtMs = now;
      state.lastError = errorMessage(error);
      await this._startFallback(state, now);
      return;
    }
    this.fetchSequence += 1;
    state.lastAttemptAtMs = now;
    state.fetchedAtMs = now;
    state.lastError = null;

    if (snapshot.expiresAtMs > now) {
      this._useVendor(state, snapshot, now);
      return;
    }

    state.vendor = snapshot;
    state.current = {
      data: storeData(snapshot),
      source: SOURCE_VENDOR,
      expired: true,
    };
    state.stage = 'retrying';

    if (previousStage === 'retrying') {
      state.attempts += 1;
    } else if (previousStage === 'vendor') {
      state.attempts = 1;
    } else {
      state.attempts = now >= snapshot.expiresAtMs + WEAPON_STORE_FIRST_EXPIRY_WAIT_MS ? 1 : 0;
    }

    if (state.attempts === 0) {
      state.nextActionAtMs = snapshot.expiresAtMs + WEAPON_STORE_FIRST_EXPIRY_WAIT_MS;
      return;
    }
    if (state.attempts < MAX_EXPIRY_ATTEMPTS) {
      state.nextActionAtMs = now + WEAPON_STORE_RETRY_INTERVAL_MS;
      return;
    }
    await this._startFallback(state, now);
  }

  async _refreshFallback(state, now) {
    state.lastAttemptAtMs = now;
    let vendorError = null;
    try {
      const snapshot = await this.fetchVendor(state.scope, { now });
      this.fetchSequence += 1;
      if (snapshot.expiresAtMs > now) {
        this._useVendor(state, snapshot, now);
        return;
      }
      state.vendor = snapshot;
    } catch (error) {
      this.fetchSequence += 1;
      vendorError = errorMessage(error);
    }
    await this._startFallback(state, now, vendorError);
  }

  async _startFallback(state, now, vendorError = null) {
    let snapshot = null;
    let wikiError = null;
    try {
      snapshot = await this.fetchWiki(state.scope, { now });
      this.fetchSequence += 1;
    } catch (error) {
      this.fetchSequence += 1;
      wikiError = errorMessage(error);
    }

    if (snapshot) {
      const rotationStartMs = currentRotationStart(state.scope, now);
      const stale = this._isWikiSnapshotStale(state, snapshot, rotationStartMs);
      state.current = {
        data: storeData(snapshot),
        source: SOURCE_WIKI,
        expired: stale,
      };
      state.stage = 'fallback';
      state.fetchedAtMs = now;
      state.lastError = null;
    } else {
      if (!state.current) {
        this._useBundled(state, now, true);
      } else {
        state.current = {
          ...state.current,
          expired: this._isCurrentExpired(state, now),
        };
      }
      state.stage = 'fallback';
      state.lastError = wikiError || vendorError || state.lastError;
    }
    state.nextActionAtMs = now + FALLBACK_RECHECK_MS;
  }

  _useBundled(state, now, expired) {
    const bundled = this.fetchBundled(now);
    const snapshot = bundled?.[state.scope];
    if (!snapshot) {
      throw new Error(`Bundled ${state.scope} weapon store data is missing`);
    }
    state.current = {
      data: storeData(snapshot),
      source: SOURCE_BUNDLED,
      expired: Boolean(expired),
    };
    state.fetchedAtMs = now;
  }

  _isWikiSnapshotStale(state, snapshot, rotationStartMs) {
    if (state.vendor && offerSignature(snapshot.offers) === offerSignature(state.vendor.offers)) {
      return true;
    }
    if (Number.isFinite(snapshot.revisionAtMs)) {
      return snapshot.revisionAtMs < rotationStartMs;
    }
    return false;
  }

  _isCurrentExpired(state, now) {
    if (!state.current) return true;
    if (state.current.source === SOURCE_VENDOR) {
      return state.vendor ? now >= state.vendor.expiresAtMs : Boolean(state.current.expired);
    }
    if (state.current.source === SOURCE_WIKI) {
      if (state.current.expired) return true;
      const resetsAtMs = Date.parse(state.current.data.resetsAt);
      return Number.isFinite(resetsAtMs) && now >= resetsAtMs;
    }
    return true;
  }

  /**
   * The user-facing expired label is only raised after the preferred source's
   * expiry retry schedule is exhausted and the Wiki fallback is also stale or
   * unavailable. An expired preferred rotation that is still being retried is
   * intentionally not labeled yet.
   */
  _isReportedExpired(state, now) {
    if (!state.current) return true;
    if (state.stage !== 'fallback') return false;
    if (state.current.source === SOURCE_WIKI) return this._isCurrentExpired(state, now);
    return true;
  }

  _buildEnvelope(fetchSequenceBefore) {
    const now = this._now();
    const data = {};
    const sources = {};
    const expired = {};
    for (const scope of SCOPES) {
      const state = this.states[scope];
      if (!state.current) this._useBundled(state, now, true);
      const isExpired = this._isReportedExpired(state, now);
      data[scope] = {
        ...storeData(state.current.data),
        source: state.current.source,
        expired: isExpired,
      };
      sources[scope] = state.current.source;
      expired[scope] = isExpired;
    }
    const uniqueSources = new Set(Object.values(sources));
    const fetchedAtMs = Math.max(
      0,
      ...Object.values(this.states).map((state) => state.fetchedAtMs || 0),
    );
    const errors = Object.values(this.states)
      .map((state) => state.lastError)
      .filter(Boolean);
    const nextActionTimes = Object.values(this.states)
      .map((state) => state.nextActionAtMs)
      .filter((value) => Number.isFinite(value));
    const nextActionAtMs = nextActionTimes.length ? Math.min(...nextActionTimes) : null;
    const anyExpired = Object.values(expired).some(Boolean);

    return {
      data,
      meta: {
        source: uniqueSources.size === 1 ? [...uniqueSources][0] : 'mixed',
        sources,
        expired,
        stale: anyExpired,
        fetchedAt: fetchedAtMs ? new Date(fetchedAtMs).toISOString() : null,
        fetchedAtMs,
        cacheStatus: this.fetchSequence !== fetchSequenceBefore
          ? 'fresh'
          : anyExpired ? 'stale' : 'hit',
        error: errors.length ? errors.join('; ') : null,
        nextCheckAt: nextActionAtMs == null ? null : new Date(nextActionAtMs).toISOString(),
        nextCheckAtMs: nextActionAtMs,
      },
    };
  }

  async getEnvelope({ fresh = false } = {}) {
    if (fresh) {
      const now = this._now();
      for (const state of Object.values(this.states)) {
        if (state.nextActionAtMs == null || state.nextActionAtMs > now) {
          state.nextActionAtMs = now;
        }
      }
    }
    const sequenceBefore = this.fetchSequence;
    await this._runDue();
    return this._buildEnvelope(sequenceBefore);
  }

  dispose() {
    this._clearTimer();
  }
}

export function createWeaponStoreService(options = {}) {
  return new WeaponStoreService(options);
}
