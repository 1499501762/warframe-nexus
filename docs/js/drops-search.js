const normalizedData = new WeakMap();

export function normalizeDropSearch(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/×/g, 'x')
    .replace(/[\s_\-'"]/g, '');
}

function normalizeDropLocation(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/×/g, 'x')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function sourceMatches(source, locationQuery, allowPrefix) {
  const values = [source.en, source.zh];
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(locationQuery)) {
    return values.some((value) => value.includes(locationQuery));
  }
  if (values.some((value) => ` ${value} `.includes(` ${locationQuery} `))) return true;
  return allowPrefix && values.some((value) => ` ${value}`.includes(` ${locationQuery}`));
}

function buildIndex(data) {
  const existing = normalizedData.get(data);
  if (existing) return existing;
  const index = (data.items || []).map((item) => ({
    item,
    en: normalizeDropSearch(item.en),
    zh: normalizeDropSearch(item.zh),
    sources: (item.sources || []).map((source) => ({
      original: source,
      en: normalizeDropLocation(source.source),
      zh: normalizeDropLocation(source.sourceZh),
    })),
  }));
  normalizedData.set(data, index);
  return index;
}

/**
 * Find both item-name matches and drops tied to a source/location match.
 * Location results always include every matching item, with their source
 * list narrowed to the matching rows. Item-name results keep the existing
 * ranking and only the non-location part is capped.
 */
export function searchDrops(data, rawQuery, maxItemMatches = 30) {
  const query = normalizeDropSearch(rawQuery);
  if (!query) {
    return {
      query,
      items: [],
      itemResults: [],
      locationItems: [],
      itemMatches: 0,
      locationMatches: 0,
      truncated: 0,
      itemTruncated: 0,
      hasExactItemMatch: false,
    };
  }
  const locationQuery = normalizeDropLocation(rawQuery);

  const itemMatches = [];
  const locationMatches = [];
  for (const entry of buildIndex(data)) {
    const en = entry.en;
    const zh = entry.zh;
    if (en.includes(query) || zh.includes(query)) {
      itemMatches.push({
        entry,
        exact: en === query || zh === query,
        starts: en.startsWith(query) || zh.startsWith(query),
      });
    }
  }

  itemMatches.sort((a, b) => (
    Number(b.exact) - Number(a.exact)
    || Number(b.starts) - Number(a.starts)
    || a.entry.item.en.localeCompare(b.entry.item.en, 'en')
  ));
  if (locationQuery.length >= 2) {
    const hasExactItemMatch = itemMatches.some((match) => match.exact);
    const allowPrefix = !hasExactItemMatch && locationQuery.length >= 3;
    for (const entry of buildIndex(data)) {
      const matchingSources = entry.sources.filter((source) => (
        sourceMatches(source, locationQuery, allowPrefix)
      ));
      if (matchingSources.length) {
        locationMatches.push({
          item: entry.item,
          sources: matchingSources.map((source) => source.original),
        });
      }
    }
  }
  locationMatches.sort((a, b) => a.item.en.localeCompare(b.item.en, 'en'));

  const exactMatches = itemMatches.filter((match) => match.exact);
  const itemResults = (exactMatches.length ? exactMatches : itemMatches.slice(0, maxItemMatches))
    .map((match) => ({ item: match.entry.item, sources: match.entry.item.sources }));
  const itemTruncated = exactMatches.length
    ? 0
    : Math.max(0, itemMatches.length - itemResults.length);
  const results = [];
  const seen = new Set();
  const add = (item, sources) => {
    if (seen.has(item)) return false;
    seen.add(item);
    results.push({ item, sources });
    return true;
  };

  // Preserve exact item search: an exact item name shows that item first,
  // with all of its sources. Location matches still follow so location
  // queries remain complete when they happen to share an item name.
  for (const match of exactMatches) add(match.entry.item, match.entry.item.sources);
  for (const match of locationMatches) add(match.item, match.sources);

  let truncated = 0;
  if (locationMatches.length) {
    let added = 0;
    for (const match of itemMatches) {
      if (seen.has(match.entry.item)) continue;
      if (added >= maxItemMatches) {
        truncated += 1;
        continue;
      }
      if (add(match.entry.item, match.entry.item.sources)) added += 1;
    }
  } else if (!exactMatches.length) {
    for (const match of itemMatches) {
      if (results.length >= maxItemMatches) {
        truncated += 1;
        continue;
      }
      add(match.entry.item, match.entry.item.sources);
    }
  }

  return {
    query,
    items: results,
    itemResults,
    locationItems: locationMatches,
    itemMatches: itemMatches.length,
    locationMatches: locationMatches.length,
    truncated,
    itemTruncated,
    hasExactItemMatch: exactMatches.length > 0,
  };
}

/**
 * Pick the default presentation. Exact item names always win, and item
 * names win when they have substantially more matches than location rows.
 * The UI still exposes a manual switch when both interpretations exist.
 */
export function chooseDropResultMode(result) {
  const hasItems = Boolean(result.itemResults?.length);
  const hasLocations = result.locationMatches > 0;
  if (!hasItems) return hasLocations ? 'location' : 'items';
  if (!hasLocations) return 'items';
  if (result.hasExactItemMatch) return 'items';
  return result.itemMatches > result.locationMatches ? 'items' : 'location';
}
