import test from 'node:test';
import assert from 'node:assert/strict';
import {
  horizontalGroupFor,
  insertBesideInHorizontalGroups,
  moveKeyBesideTarget,
  moveKeyRelativeToBlock,
  normalizeHorizontalGroups,
  packRowGroups,
  removeFromHorizontalGroups,
  replaceKeyInHorizontalGroups,
} from '../public/js/layout-rows.js';

const known = ['a', 'b', 'c', 'd', 'e'];

test('horizontal row groups are normalized to unique known pairs', () => {
  assert.deepEqual(
    normalizeHorizontalGroups([['a', 'b'], ['b', 'c'], ['c'], ['d', 'x']], known),
    [['a', 'b']],
  );
  assert.deepEqual(normalizeHorizontalGroups(null, known), []);
  assert.deepEqual(normalizeHorizontalGroups([['a', 'b'], ['a', 'c']], known), [['a', 'b']]);
});

test('sources can join, move beside, and leave a horizontal row', () => {
  const initial = [['a', 'b']];
  assert.deepEqual(horizontalGroupFor(initial, 'b'), ['a', 'b']);
  assert.deepEqual(
    insertBesideInHorizontalGroups(initial, 'c', 'b', 'right'),
    [['a', 'b', 'c']],
  );
  assert.deepEqual(
    insertBesideInHorizontalGroups(initial, 'c', 'a', 'left'),
    [['c', 'a', 'b']],
  );
  assert.deepEqual(
    insertBesideInHorizontalGroups(initial, 'a', 'b', 'right'),
    [['b', 'a']],
  );
  assert.deepEqual(
    removeFromHorizontalGroups([['a', 'b', 'c']], 'b'),
    [['a', 'c']],
  );
  assert.deepEqual(removeFromHorizontalGroups([['a', 'b']], 'b'), []);
});

test('horizontal row membership follows a tab group anchor change', () => {
  assert.deepEqual(
    replaceKeyInHorizontalGroups([['a', 'c'], ['d', 'b']], 'a', 'b'),
    [['b', 'c'], ['d', 'b']],
  );
  assert.deepEqual(replaceKeyInHorizontalGroups([['a', 'c']], 'a', 'a'), [['a', 'c']]);
});

test('layout order moves outside the target row for top/bottom drops', () => {
  const groups = [['a', 'b']];
  assert.deepEqual(
    moveKeyRelativeToBlock(['a', 'b', 'c', 'd'], 'c', 'a', 'before', groups),
    ['c', 'a', 'b', 'd'],
  );
  assert.deepEqual(
    moveKeyRelativeToBlock(['a', 'b', 'c', 'd'], 'd', 'a', 'after', groups),
    ['a', 'b', 'd', 'c'],
  );
  assert.deepEqual(
    moveKeyBesideTarget(['a', 'b', 'c'], 'c', 'a', 'left'),
    ['c', 'a', 'b'],
  );
  assert.deepEqual(
    moveKeyBesideTarget(['a', 'b', 'c'], 'a', 'c', 'right'),
    ['b', 'c', 'a'],
  );
});

test('row groups wrap when neighbouring modules cannot fit', () => {
  const packed = packRowGroups(
    [{ key: 'a', width: 8 }, { key: 'b', width: 8 }],
    12,
  );
  assert.equal(packed.width, 8);
  assert.equal(packed.rows.length, 2);
  assert.deepEqual(packed.rows[0].items, [{ key: 'a', width: 8, column: 0 }]);
  assert.deepEqual(packed.rows[1].items, [{ key: 'b', width: 8, column: 0 }]);

  const full = packRowGroups(
    [{ key: 'a', width: 4 }, { key: 'b', width: 4 }, { key: 'c', width: 4 }],
    12,
  );
  assert.equal(full.width, 12);
  assert.equal(full.rows.length, 1);
  assert.deepEqual(full.rows[0].items.map((item) => item.column), [0, 4, 8]);
});
