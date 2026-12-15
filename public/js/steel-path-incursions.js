import { loadVersionedJson } from './versioned-data.js';

let incursionData = null;

export async function loadSteelPathIncursions(onUpdate) {
  const embedded = globalThis.__WF_NEXUS_EMBEDDED__?.steelPath;
  if (embedded?.days) {
    incursionData = embedded;
    return incursionData;
  }
  try {
    incursionData = await loadVersionedJson({
      cacheKey: 'steel-path-incursions',
      dataPath: './data/steel-path-incursions.json',
      versionsKey: 'steelPath',
      onUpdate: (next) => {
        incursionData = next;
        onUpdate?.(next);
      },
    });
    return incursionData;
  } catch (error) {
    console.warn('Could not load Steel Path incursion data:', error);
    return null;
  }
}

export function resolveSteelPathIncursions(date = new Date(), data = incursionData) {
  if (!data?.days || !data?.nodes) return null;
  const epoch = Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 1000,
  );
  const keys = Object.keys(data.days).map(Number).sort((a, b) => a - b);
  let selected = null;
  for (const key of keys) {
    if (key > epoch) break;
    selected = key;
  }
  if (selected == null) return null;
  return {
    epoch: selected,
    nodes: data.days[String(selected)].map((id) => ({ id, ...data.nodes[id] })),
  };
}
