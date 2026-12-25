import { loadOfficialWorldstate } from '../src/official.mjs';
import { WeaponStoreService } from '../src/weapon-store-service.mjs';

export const DEFAULT_RENDER_API_BASE = 'https://warframe-nexus-zjm.onrender.com';
export const DEFAULT_RENDER_TIMEOUT_MS = 8000;

function envPositiveInt(name, fallback) {
  const value = Number.parseInt(process.env[name] || '', 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function normalizeRegion(value) {
  return value === 'cn' ? 'cn' : 'global';
}

function normalizeLang(value) {
  return value === 'en' ? 'en' : 'zh';
}

function errorMessage(error) {
  return error?.message || String(error);
}

function isWorldstateData(data) {
  return Boolean(
    data
    && typeof data === 'object'
    && typeof data.timestamp === 'string'
    && data.timestamp.length > 0,
  );
}

/**
 * Electron API client. Worldstate requests go to the Render API first, then
 * directly to the official feed from the local main process if Render fails,
 * times out, or returns malformed data. Weapon-store requests use the same
 * Render-first policy and fall back to the local vendor-rotation/wiki service.
 */
export function createWorldstateClient({
  fetchImpl = globalThis.fetch,
  loadOfficial = loadOfficialWorldstate,
  renderApiBase = process.env.WF_NEXUS_RENDER_API_BASE || DEFAULT_RENDER_API_BASE,
  renderTimeoutMs = envPositiveInt(
    'WF_NEXUS_DESKTOP_RENDER_TIMEOUT_MS',
    DEFAULT_RENDER_TIMEOUT_MS,
  ),
  weaponStoreService = null,
} = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('fetch is not available');
  if (typeof loadOfficial !== 'function') throw new Error('official loader is not available');

  const base = new URL(renderApiBase.endsWith('/') ? renderApiBase : `${renderApiBase}/`);
  const localWeaponStoreService = weaponStoreService || new WeaponStoreService();
  let queue = Promise.resolve();

  async function fetchRender({ lang, region, fresh }) {
    const url = new URL('api/worldstate', base);
    url.searchParams.set('lang', lang);
    url.searchParams.set('region', region);
    if (fresh) url.searchParams.set('fresh', '1');
    let response;
    try {
      response = await fetchImpl(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'warframe-nexus-desktop',
        },
        signal: AbortSignal.timeout(renderTimeoutMs),
        cache: 'no-store',
      });
    } catch (error) {
      if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
        throw new Error(`Render API timed out after ${renderTimeoutMs}ms`);
      }
      throw new Error(`Render API request failed: ${errorMessage(error)}`);
    }
    if (!response.ok) throw new Error(`Render API returned HTTP ${response.status}`);
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error('Render API returned invalid JSON');
    }
    if (!payload || !isWorldstateData(payload.data)) {
      throw new Error('Render API returned invalid worldstate data');
    }
    if (payload.meta?.region && payload.meta.region !== region) {
      throw new Error('Render API returned worldstate for the wrong region');
    }
    if (region === 'cn' && payload.meta?.region !== 'cn') {
      throw new Error('Render API did not return China worldstate');
    }
    return {
      data: payload.data,
      meta: {
        ...(payload.meta || {}),
        lang,
        region,
        source: 'render',
        desktopSource: 'render',
        static: false,
      },
    };
  }

  async function fetchOfficial({ lang, region, renderError }) {
    const result = await loadOfficial({ region });
    let data;
    try {
      // The parser returns Date instances for timestamp fields. Normalize to
      // the same JSON-friendly shape as Render and the static snapshots so
      // the renderer and structured-clone IPC always receive ISO strings.
      data = JSON.parse(JSON.stringify(result?.data));
    } catch {
      throw new Error('Official API returned invalid worldstate data');
    }
    if (!isWorldstateData(data)) throw new Error('Official API returned invalid worldstate data');
    const fetchedAt = new Date().toISOString();
    return {
      data,
      meta: {
        lang,
        region,
        dataLanguage: 'en',
        localization: 'terms.zh.json',
        fetchedAt,
        fetchedAtMs: Date.parse(fetchedAt),
        upstream: result.upstream || (region === 'cn'
          ? 'https://content-zhpt.wf.qq.com/dynamic/worldState.php'
          : 'https://api.warframe.com/cdn/worldState.php'),
        source: 'official-direct',
        desktopSource: 'official-direct',
        fallbackFromRender: true,
        fallbackReason: errorMessage(renderError),
        static: false,
        stale: false,
      },
    };
  }

  async function request(options = {}) {
    const lang = normalizeLang(options.lang);
    const region = normalizeRegion(options.region);
    const fresh = Boolean(options.fresh);
    let renderError;
    try {
      return await fetchRender({ lang, region, fresh });
    } catch (error) {
      renderError = error;
      console.warn(`[desktop] ${errorMessage(error)}; trying official API directly`);
    }
    try {
      return await fetchOfficial({ lang, region, renderError });
    } catch (error) {
      const message = `${errorMessage(renderError)}; official API fallback failed: ${errorMessage(error)}`;
      const combined = new Error(message);
      combined.code = 'WORLDSTATE_UNAVAILABLE';
      throw combined;
    }
  }

  function fetchWorldstate(options = {}) {
    const task = () => request(options);
    const next = queue.then(task, task);
    queue = next.catch(() => {});
    return next;
  }

  async function fetchWeaponStoresFromRender() {
    const url = new URL('api/weapon-stores', base);
    let response;
    try {
      response = await fetchImpl(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'warframe-nexus-desktop',
        },
        signal: AbortSignal.timeout(renderTimeoutMs),
        cache: 'no-store',
      });
    } catch (error) {
      if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
        throw new Error(`Render API timed out after ${renderTimeoutMs}ms`);
      }
      throw new Error(`Render API request failed: ${errorMessage(error)}`);
    }
    if (!response.ok) throw new Error(`Render API returned HTTP ${response.status}`);
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error('Render API returned invalid JSON');
    }
    if (!Array.isArray(payload?.data?.tenet?.offers) || !Array.isArray(payload?.data?.coda?.offers)) {
      throw new Error('Render API returned invalid weapon-store data');
    }
    return payload;
  }

  async function fetchWeaponStores() {
    try {
      return await fetchWeaponStoresFromRender();
    } catch (renderError) {
      console.warn(`[desktop] Weapon-store ${errorMessage(renderError)}; trying local vendor/wiki sources`);
      try {
        const payload = await localWeaponStoreService.getEnvelope();
        return {
          ...payload,
          meta: {
            ...(payload?.meta || {}),
            desktopSource: 'local',
            fallbackFromRender: true,
            fallbackReason: errorMessage(renderError),
          },
        };
      } catch (localError) {
        const combined = new Error(
          `${errorMessage(renderError)}; local weapon-store fallback failed: ${errorMessage(localError)}`,
        );
        combined.code = 'WEAPON_STORES_UNAVAILABLE';
        throw combined;
      }
    }
  }

  function dispose() {
    localWeaponStoreService.dispose?.();
  }

  return { fetchWorldstate, fetchWeaponStores, dispose };
}
