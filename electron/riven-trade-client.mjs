export const OFFICIAL_RIVEN_TRADE_URL = 'https://www-static.warframe.com/repos/weeklyRivensPC.json';
export const DEFAULT_RIVEN_TRADE_TIMEOUT_MS = 20_000;
export const MAX_RIVEN_TRADE_BYTES = 4 * 1024 * 1024;

/**
 * Fetch the official weekly Riven trade payload from the Electron main
 * process. The renderer still never performs direct HTTP requests; it receives
 * the raw text over IPC and uses its existing parser.
 */
export async function fetchRivenTradeText({
  fetchImpl = globalThis.fetch,
  url = OFFICIAL_RIVEN_TRADE_URL,
  timeoutMs = DEFAULT_RIVEN_TRADE_TIMEOUT_MS,
} = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('fetch is not available');
  let response;
  try {
    response = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new Error(`Official Riven trade request timed out after ${timeoutMs}ms`);
    }
    throw new Error(`Official Riven trade request failed: ${error?.message || error}`);
  }
  if (!response.ok) throw new Error(`Official Riven trade request returned HTTP ${response.status}`);
  const text = await response.text();
  if (!text.trim()) throw new Error('Official Riven trade data is empty');
  if (text.length > MAX_RIVEN_TRADE_BYTES) throw new Error('Official Riven trade data is unexpectedly large');
  const lastModified = response.headers?.get?.('last-modified');
  const updatedAt = lastModified && Number.isFinite(Date.parse(lastModified))
    ? new Date(lastModified).toISOString()
    : null;
  return { text, updatedAt, source: url };
}
