export const DEFAULT_TAB_INTERVAL_MS = 10_000;
export const MIN_TAB_INTERVAL_MS = 3_000;
export const MAX_TAB_INTERVAL_MS = 300_000;
export const DRAG_HOLD_MS = 150;
export const DRAG_HOLD_TOLERANCE = 8;
export const DEFAULT_GROUP_SEED_VERSION = '1';

const DEFAULT_GROUP_DEFINITIONS = [
  {
    id: 'default-bounties',
    tabs: [
      'bountyCetus',
      'bountySolaris',
      'bountyEntrati',
      'bountyZariman',
      'bountyCavia',
      'bountyHex',
      'bountyFornax',
    ],
  },
  {
    id: 'default-archimedea',
    tabs: ['archimedeaDeep', 'archimedeaTemporal'],
  },
  {
    id: 'default-alerts',
    tabs: ['alerts', 'invasions', 'steelPathIncursions', 'sortie', 'circuit', 'archon'],
  },
  {
    id: 'default-shops',
    tabs: ['nightwave', 'steelPathShop', 'tenetWeapons', 'codaWeapons', 'darvo'],
  },
  {
    id: 'default-void',
    tabs: ['fissuresNormal', 'fissuresSteel', 'fissuresStorm'],
  },
];

export function defaultTabGroups() {
  return DEFAULT_GROUP_DEFINITIONS.map((group) => ({
    id: group.id,
    tabs: [...group.tabs],
    active: group.tabs[0],
    autoSwitch: false,
    intervalMs: DEFAULT_TAB_INTERVAL_MS,
  }));
}

export function isCenterZonePoint(rect, x, y, insets = {}) {
  if (!rect || !(Number(rect.width) > 0) || !(Number(rect.height) > 0)) return false;
  const left = Number.isFinite(Number(insets.left)) ? Number(insets.left) : 0;
  const right = Number.isFinite(Number(insets.right)) ? Number(insets.right) : 0;
  const top = Number.isFinite(Number(insets.top)) ? Number(insets.top) : 0;
  const bottom = Number.isFinite(Number(insets.bottom)) ? Number(insets.bottom) : 0;
  return x > rect.left + left
    && x < rect.left + rect.width - right
    && y > rect.top + top
    && y < rect.top + rect.height - bottom;
}

export function dragHoldWithinTolerance(start, current, tolerance = DRAG_HOLD_TOLERANCE) {
  if (!start || !current) return false;
  return Math.hypot(current.x - start.x, current.y - start.y) <= tolerance;
}

export function clampTabIntervalMs(value, fallback = DEFAULT_TAB_INTERVAL_MS) {
  const milliseconds = Number(value);
  if (!Number.isFinite(milliseconds)) return fallback;
  return Math.max(
    MIN_TAB_INTERVAL_MS,
    Math.min(MAX_TAB_INTERVAL_MS, Math.round(milliseconds / 1000) * 1000),
  );
}

/**
 * Validate persisted tab groups. A module can belong to at most one group,
 * every group needs at least two tabs, and the active tab must exist.
 */
export function normalizeGroups(raw, validKeys = []) {
  if (!Array.isArray(raw)) return [];
  const known = new Set(validKeys);
  const usedModules = new Set();
  const usedIds = new Set();
  const groups = [];
  for (const [index, entry] of raw.entries()) {
    if (!entry || typeof entry !== 'object' || !Array.isArray(entry.tabs)) continue;
    let id = typeof entry.id === 'string' && entry.id.trim()
      ? entry.id.trim()
      : `group-${index + 1}`;
    if (usedIds.has(id)) {
      let suffix = 2;
      while (usedIds.has(`${id}-${suffix}`)) suffix += 1;
      id = `${id}-${suffix}`;
    }
    const tabs = [];
    for (const key of entry.tabs) {
      if (typeof key !== 'string' || !known.has(key) || usedModules.has(key) || tabs.includes(key)) continue;
      tabs.push(key);
    }
    if (tabs.length < 2) continue;
    for (const key of tabs) usedModules.add(key);
    usedIds.add(id);
    groups.push({
      id,
      tabs,
      active: tabs.includes(entry.active) ? entry.active : tabs[0],
      autoSwitch: entry.autoSwitch === true,
      intervalMs: clampTabIntervalMs(entry.intervalMs),
    });
  }
  return groups;
}

export function seedDefaultGroups(
  rawGroups,
  validKeys = [],
  storedVersion = null,
  currentVersion = DEFAULT_GROUP_SEED_VERSION,
) {
  const groups = normalizeGroups(rawGroups, validKeys);
  if (storedVersion === currentVersion || groups.length > 0) return groups;
  return normalizeGroups(defaultTabGroups(), validKeys);
}

export function groupForModule(groups, key) {
  return groups.find((group) => group.tabs.includes(key)) || null;
}

export function groupForAnchor(groups, key) {
  return groups.find((group) => group.tabs[0] === key) || null;
}

export function nextGroupTab(group, visibleTabs) {
  if (!group || visibleTabs.length < 2) return null;
  const current = visibleTabs.indexOf(group.active);
  return visibleTabs[(current + 1) % visibleTabs.length] || null;
}

/**
 * Merge the source module/group into the target module/group.
 * The target keeps its group id, active tab, and auto-switch settings.
 */
export function mergeGroupTarget(groups, targetKey, sourceKey, createId) {
  const targetGroup = groupForModule(groups, targetKey);
  const sourceGroup = groupForModule(groups, sourceKey);
  if (targetGroup && sourceGroup && targetGroup.id === sourceGroup.id) return null;
  const targetTabs = targetGroup ? [...targetGroup.tabs] : [targetKey];
  const sourceTabs = sourceGroup ? sourceGroup.tabs : [sourceKey];
  const tabs = [...targetTabs];
  for (const key of sourceTabs) {
    if (!tabs.includes(key)) tabs.push(key);
  }
  if (tabs.length < 2) return null;

  let target = targetGroup;
  let nextGroups;
  if (targetGroup) {
    target = { ...targetGroup, tabs };
    nextGroups = groups.map((group) => (
      group.id === targetGroup.id ? target : group
    )).filter((group) => group.id !== sourceGroup?.id);
  } else {
    target = {
      id: createId(),
      tabs,
      active: targetKey,
      autoSwitch: false,
      intervalMs: DEFAULT_TAB_INTERVAL_MS,
    };
    nextGroups = groups.filter((group) => group.id !== sourceGroup?.id);
    nextGroups.push(target);
  }
  return {
    groups: nextGroups,
    group: target,
    sourceGroupId: sourceGroup?.id || null,
    created: !targetGroup,
  };
}

/**
 * Remove one tab from its group. A group that drops below two tabs dissolves.
 */
export function removeModuleFromGroup(groups, key) {
  const group = groupForModule(groups, key);
  if (!group) return null;
  const tabs = group.tabs.filter((tab) => tab !== key);
  const index = groups.indexOf(group);
  if (tabs.length < 2) {
    const nextGroups = groups.filter((entry) => entry.id !== group.id);
    return {
      groups: nextGroups,
      group: null,
      previousAnchor: group.tabs[0],
      remainingKey: tabs[0] || null,
      dissolved: true,
    };
  }
  const active = tabs.includes(group.active) ? group.active : tabs[0];
  const nextGroup = { ...group, tabs, active };
  const nextGroups = [...groups];
  nextGroups[index] = nextGroup;
  return {
    groups: nextGroups,
    group: nextGroup,
    previousAnchor: group.tabs[0],
    remainingKey: null,
    dissolved: false,
  };
}

export function groupTabsAtAnchor(order, tabs, anchorKey = tabs[0]) {
  if (!tabs.length) return [...order];
  const anchor = anchorKey || tabs[0];
  let anchorIndex = order.indexOf(anchor);
  if (anchorIndex < 0) anchorIndex = order.indexOf(tabs[0]);
  if (anchorIndex < 0) return [...order];
  const tabSet = new Set(tabs);
  const insertIndex = order
    .slice(0, anchorIndex)
    .filter((key) => !tabSet.has(key)).length;
  const next = order.filter((key) => !tabSet.has(key));
  next.splice(insertIndex, 0, ...tabs);
  return next;
}

export function reorderGroupTabs(tabs, sourceKey, targetKey, side) {
  if (
    !Array.isArray(tabs)
    || !tabs.includes(sourceKey)
    || !tabs.includes(targetKey)
    || sourceKey === targetKey
  ) {
    return [...(Array.isArray(tabs) ? tabs : [])];
  }
  const next = tabs.filter((key) => key !== sourceKey);
  const index = next.indexOf(targetKey);
  if (index < 0) return [...tabs];
  next.splice(index + (side === 'after' ? 1 : 0), 0, sourceKey);
  return next;
}
