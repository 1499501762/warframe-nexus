import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TAB_INTERVAL_MS,
  DRAG_HOLD_MS,
  DRAG_HOLD_TOLERANCE,
  clampTabIntervalMs,
  dragHoldWithinTolerance,
  groupForModule,
  groupTabsAtAnchor,
  isMergeZonePoint,
  mergeGroupTarget,
  nextGroupTab,
  normalizeGroups,
  removeModuleFromGroup,
} from '../public/js/layout-groups.js';

const modules = ['a', 'b', 'c', 'd'];

test('persisted groups are validated and deduplicated', () => {
  const groups = normalizeGroups([
    { id: 'g1', tabs: ['a', 'missing', 'a', 'b'], active: 'missing', intervalMs: 5000 },
    { id: 'g1', tabs: ['b', 'c'] },
    { id: 'g3', tabs: ['d'] },
  ], modules);
  assert.deepEqual(groups, [{
    id: 'g1',
    tabs: ['a', 'b'],
    active: 'a',
    autoSwitch: false,
    intervalMs: 5000,
  }]);
});

test('tab intervals are clamped to a sane range', () => {
  assert.equal(clampTabIntervalMs(1000), 3000);
  assert.equal(clampTabIntervalMs(10_000), 10_000);
  assert.equal(clampTabIntervalMs(100_000_000), 300_000);
  assert.equal(clampTabIntervalMs('nope'), DEFAULT_TAB_INTERVAL_MS);
});

test('auto switching moves to the next visible tab and wraps', () => {
  const group = { tabs: ['a', 'b', 'c'], active: 'b' };
  assert.equal(nextGroupTab(group, ['a', 'b', 'c']), 'c');
  assert.equal(nextGroupTab({ ...group, active: 'c' }, ['a', 'c']), 'a');
  assert.equal(nextGroupTab(group, ['a']), null);
});

test('merging modules keeps the target group and removes the source group', () => {
  const existing = [
    { id: 'g1', tabs: ['a', 'b'], active: 'b', autoSwitch: true, intervalMs: 5000 },
    { id: 'g2', tabs: ['c', 'd'], active: 'c', autoSwitch: false, intervalMs: 10000 },
  ];
  const result = mergeGroupTarget(existing, 'a', 'c', () => 'new');
  assert.deepEqual(result.groups, [{
    id: 'g1',
    tabs: ['a', 'b', 'c', 'd'],
    active: 'b',
    autoSwitch: true,
    intervalMs: 5000,
  }]);
  assert.equal(groupForModule(result.groups, 'd')?.id, 'g1');
});

test('merging two standalone modules creates a new group at the target', () => {
  const result = mergeGroupTarget([], 'a', 'b', () => 'new');
  assert.equal(result.created, true);
  assert.deepEqual(result.group, {
    id: 'new',
    tabs: ['a', 'b'],
    active: 'a',
    autoSwitch: false,
    intervalMs: DEFAULT_TAB_INTERVAL_MS,
  });
});

test('removing tabs dissolves groups with fewer than two tabs', () => {
  const existing = [{ id: 'g1', tabs: ['a', 'b', 'c'], active: 'b', autoSwitch: false, intervalMs: 10000 }];
  const reduced = removeModuleFromGroup(existing, 'b');
  assert.deepEqual(reduced.group.tabs, ['a', 'c']);
  assert.equal(reduced.group.active, 'a');
  assert.equal(reduced.dissolved, false);

  const dissolved = removeModuleFromGroup(removeModuleFromGroup(existing, 'a').groups, 'b');
  assert.equal(dissolved.dissolved, true);
  assert.equal(dissolved.remainingKey, 'c');
  assert.deepEqual(dissolved.groups, []);
});

test('group tabs can be normalized to stay contiguous after merging', () => {
  assert.deepEqual(groupTabsAtAnchor(['a', 'b', 'c', 'd'], ['c', 'a']), ['b', 'c', 'a', 'd']);
  assert.deepEqual(groupTabsAtAnchor(['a', 'b', 'c'], ['b', 'c']), ['a', 'b', 'c']);
});

test('merge zones exclude an inset ring around each edge', () => {
  const rect = { left: 100, top: 50, width: 400, height: 300 };
  assert.equal(isMergeZonePoint(rect, 300, 200), true);
  assert.equal(isMergeZonePoint(rect, 110, 200), false);
  assert.equal(isMergeZonePoint(rect, 490, 200), false);
  assert.equal(isMergeZonePoint(rect, 300, 55), false);
  assert.equal(isMergeZonePoint(rect, 300, 345), false);
  assert.equal(isMergeZonePoint(rect, 300, 200, 0.3), true);
  assert.equal(isMergeZonePoint({ left: 0, top: 0, width: 0, height: 0 }, 0, 0), false);
});

test('drag hold tolerance accepts small movement only', () => {
  assert.equal(dragHoldWithinTolerance({ x: 100, y: 100 }, { x: 105, y: 104 }), true);
  assert.equal(
    dragHoldWithinTolerance({ x: 100, y: 100 }, { x: 100 + DRAG_HOLD_TOLERANCE + 1, y: 100 }),
    false,
  );
  assert.equal(dragHoldWithinTolerance(null, { x: 100, y: 100 }), false);
  assert.equal(DRAG_HOLD_MS, 300);
});
