/**
 * Versioned persistent cache for the large static data tables.
 *
 * The tiny *-version.json file lets the page skip downloading a multi-megabyte
 * data table when its cached copy is already current. Large payloads live in
 * IndexedDB (localStorage would reject the drop table).
 */

const DB_NAME = 'wf-nexus-data-cache';
const STORE_NAME = 'resources';
const REQUEST_TIMEOUT_MS = 25_000;
const VERSION_REQUEST_TIMEOUT_MS = 5_000;

let databasePromise = null;
let versionsPromise = null;
const refreshTasks = new Map();

function openDatabase() {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open data cache'));
  }).catch((error) => {
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}

async function readCachedResource(key) {
  try {
    const db = await openDatabase();
    const record = await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readonly')
        .objectStore(STORE_NAME)
        .get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not read cached data'));
    });
    if (!record?.json || typeof record.json !== 'string') return null;
    return {
      version: typeof record.version === 'string' ? record.version : '',
      data: JSON.parse(record.json),
    };
  } catch {
    return null;
  }
}

async function writeCachedResource(key, version, data) {
  try {
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readwrite')
        .objectStore(STORE_NAME)
        .put({ key, version, json: JSON.stringify(data) });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error || new Error('Could not write cached data'));
    });
  } catch {
    // The network path still works when storage is unavailable.
  }
}

async function fetchJsonResource(path, timeoutMs = REQUEST_TIMEOUT_MS) {
  const response = await fetch(new URL(path, document.baseURI), {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`Data request failed: ${response.status}`);
  return await response.json();
}

function fetchVersions() {
  if (!versionsPromise) {
    versionsPromise = fetchJsonResource('./data/versions.json', VERSION_REQUEST_TIMEOUT_MS)
      .then((payload) => {
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
          throw new Error('Invalid data version manifest');
        }
        return payload;
      })
      .catch((error) => {
        versionsPromise = null;
        throw error;
      });
  }
  return versionsPromise;
}

/**
 * Load a JSON table through the version manifest.
 * @param {{
 *   cacheKey: string,
 *   dataPath: string,
 *   versionsKey: string,
 *   onUpdate?: (data: unknown) => void,
 *   onCacheMiss?: () => void,
 * }} options
 */
async function downloadVersionedJson({ cacheKey, dataPath, versionsKey, cached }) {
  let version = '';
  try {
    const versions = await fetchVersions();
    version = typeof versions[versionsKey] === 'string' ? versions[versionsKey] : '';
  } catch (error) {
    console.warn(`Could not check ${cacheKey} version:`, error);
  }
  if (cached && (!version || cached.version === version)) return null;

  try {
    const url = new URL(dataPath, document.baseURI);
    if (version) url.searchParams.set('v', version);
    const response = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Data request failed: ${response.status}`);
    const data = await response.json();
    if (version && data?.meta?.version !== version) {
      throw new Error(`Data version mismatch for ${cacheKey}`);
    }
    await writeCachedResource(cacheKey, version || data?.meta?.version || '', data);
    return data;
  } catch (error) {
    if (cached) {
      console.warn(`Could not refresh ${cacheKey}; using cached copy:`, error);
      return null;
    }
    throw error;
  }
}

export async function loadVersionedJson({
  cacheKey,
  dataPath,
  versionsKey,
  onUpdate,
  onCacheMiss,
}) {
  const cached = await readCachedResource(cacheKey);
  if (!cached) {
    try {
      onCacheMiss?.();
    } catch (error) {
      console.warn(`Could not show loading state for ${cacheKey}:`, error);
    }
    return downloadVersionedJson({ cacheKey, dataPath, versionsKey, cached: null });
  }

  if (!refreshTasks.has(cacheKey)) {
    const task = downloadVersionedJson({ cacheKey, dataPath, versionsKey, cached })
      .then((data) => {
        if (!data) return;
        try {
          onUpdate?.(data);
        } catch (error) {
          console.warn(`Could not apply refreshed ${cacheKey} data:`, error);
        }
      })
      .catch((error) => {
        console.warn(`Could not refresh ${cacheKey}:`, error);
      })
      .finally(() => {
        refreshTasks.delete(cacheKey);
      });
    refreshTasks.set(cacheKey, task);
  }
  return cached.data;
}
