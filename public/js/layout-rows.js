export function normalizeHorizontalGroups(groups, knownKeys) {
  if (!Array.isArray(groups)) return [];
  const known = new Set(knownKeys);
  const seen = new Set();
  const result = [];
  for (const group of groups) {
    if (!Array.isArray(group)) continue;
    const next = [];
    for (const key of group) {
      if (!known.has(key) || seen.has(key) || next.includes(key)) continue;
      next.push(key);
      seen.add(key);
    }
    if (next.length >= 2) result.push(next);
  }
  return result;
}

export function horizontalGroupFor(groups, key) {
  return groups.find((group) => group.includes(key)) || null;
}

export function removeFromHorizontalGroups(groups, key) {
  const result = [];
  for (const group of groups) {
    if (!group.includes(key)) {
      result.push([...group]);
      continue;
    }
    const next = group.filter((candidate) => candidate !== key);
    if (next.length >= 2) result.push(next);
  }
  return result;
}

export function insertBesideInHorizontalGroups(groups, sourceKey, targetKey, side) {
  if (!sourceKey || !targetKey || sourceKey === targetKey) return groups;
  const next = removeFromHorizontalGroups(groups, sourceKey);
  const target = horizontalGroupFor(next, targetKey);
  if (!target) {
    return [
      ...next,
      side === 'left' ? [sourceKey, targetKey] : [targetKey, sourceKey],
    ];
  }
  const index = next.indexOf(target);
  const group = [...target];
  group.splice(group.indexOf(targetKey) + (side === 'right' ? 1 : 0), 0, sourceKey);
  next[index] = group;
  return next;
}

export function replaceKeyInHorizontalGroups(groups, oldKey, newKey) {
  if (!oldKey || !newKey || oldKey === newKey) return groups;
  let changed = false;
  const next = groups.map((group) => {
    if (!group.includes(oldKey)) return [...group];
    changed = true;
    return group.map((key) => (key === oldKey ? newKey : key));
  });
  return changed ? next : groups;
}

export function moveKeyRelativeToBlock(order, sourceKey, targetKey, side, groups) {
  const block = horizontalGroupFor(groups, targetKey) || [targetKey];
  const next = order.filter((key) => key !== sourceKey);
  const positions = block
    .map((key) => next.indexOf(key))
    .filter((index) => index >= 0);
  if (!positions.length) return order;
  const insertAt = side === 'before' ? Math.min(...positions) : Math.max(...positions) + 1;
  next.splice(insertAt, 0, sourceKey);
  return next;
}

export function moveKeyBesideTarget(order, sourceKey, targetKey, side) {
  const next = order.filter((key) => key !== sourceKey);
  const index = next.indexOf(targetKey);
  if (index < 0) return order;
  next.splice(index + (side === 'right' ? 1 : 0), 0, sourceKey);
  return next;
}

export function packRowGroups(entries, columns) {
  const rows = [];
  let current = [];
  let x = 0;
  for (const entry of entries) {
    const width = Math.max(1, Math.min(columns, Math.round(entry.width)));
    if (current.length && x + width > columns) {
      rows.push({ items: current, width: x });
      current = [];
      x = 0;
    }
    current.push({ ...entry, column: x, width });
    x += width;
  }
  if (current.length) rows.push({ items: current, width: x });
  return { rows, width: rows.reduce((max, row) => Math.max(max, row.width), 0) };
}
