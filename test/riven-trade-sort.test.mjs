import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TRADE_SORT,
  nextTradeSortValue,
  sortTradeRows,
  TRADE_SORT_OPTIONS,
  tradeSortOption,
} from '../public/js/riven-trade-sort.js';

const rows = [
  {
    compatibility: 'Soma', itemType: 'Rifle', rerolled: false,
    pop: 50, avg: 200, median: 180, min: 120, max: 300,
  },
  {
    compatibility: 'Boltor', itemType: 'Rifle', rerolled: true,
    pop: 80, avg: 150, median: 140, min: 90, max: 220,
  },
  {
    compatibility: 'Orthos', itemType: 'Melee', rerolled: false,
    pop: 20, avg: 300, median: 280, min: 200, max: 400,
  },
  {
    compatibility: 'Hek', itemType: 'Shotgun', rerolled: true,
    pop: 100, avg: 100, median: 90, min: 50, max: 200,
  },
];

const nameCollator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const typeCollator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const comparators = {
  compareNames: (left, right) => nameCollator.compare(left.compatibility, right.compatibility),
  compareTypes: (left, right) => typeCollator.compare(left.itemType, right.itemType),
};
const order = (sortValue) => sortTradeRows(rows, sortValue, comparators)
  .map((row) => row.compatibility);

test('trade sort options cover every table column in both directions', () => {
  assert.equal(DEFAULT_TRADE_SORT, 'name');
  assert.equal(tradeSortOption('average').column, 'average');
  assert.equal(tradeSortOption('average').direction, 'desc');
  assert.equal(tradeSortOption('unknown').value, 'name');
  assert.equal(TRADE_SORT_OPTIONS.length, 16);
  for (const column of ['name', 'type', 'state', 'heat', 'average', 'median', 'min', 'max']) {
    assert.deepEqual(
      TRADE_SORT_OPTIONS
        .filter((option) => option.column === column)
        .map((option) => option.direction)
        .sort(),
      ['asc', 'desc'],
    );
  }
});

test('header sort chains toggle direction and start numeric columns highest-first', () => {
  assert.equal(nextTradeSortValue('name', 'name'), 'nameDesc');
  assert.equal(nextTradeSortValue('nameDesc', 'name'), 'name');
  assert.equal(nextTradeSortValue('average', 'average'), 'averageAsc');
  assert.equal(nextTradeSortValue('averageAsc', 'average'), 'average');
  assert.equal(nextTradeSortValue('name', 'average'), 'average');
  assert.equal(nextTradeSortValue('average', 'heat'), 'popular');
  assert.equal(nextTradeSortValue('nameDesc', 'min'), 'min');
  assert.equal(nextTradeSortValue('min', 'min'), 'minAsc');
  assert.equal(nextTradeSortValue('maxAsc', 'max'), 'max');
});

test('name, type, and state sorts use the supplied comparators', () => {
  assert.deepEqual(order('name'), ['Boltor', 'Hek', 'Orthos', 'Soma']);
  assert.deepEqual(order('nameDesc'), ['Soma', 'Orthos', 'Hek', 'Boltor']);
  assert.deepEqual(order('type'), ['Orthos', 'Boltor', 'Soma', 'Hek']);
  assert.deepEqual(order('typeDesc'), ['Hek', 'Boltor', 'Soma', 'Orthos']);
  assert.deepEqual(order('state'), ['Orthos', 'Soma', 'Boltor', 'Hek']);
  assert.deepEqual(order('stateDesc'), ['Boltor', 'Hek', 'Orthos', 'Soma']);
});

test('numeric sorts use the displayed field and the same tie-break direction', () => {
  assert.deepEqual(order('popular'), ['Hek', 'Boltor', 'Soma', 'Orthos']);
  assert.deepEqual(order('popularAsc'), ['Orthos', 'Soma', 'Boltor', 'Hek']);
  assert.deepEqual(order('average'), ['Orthos', 'Soma', 'Boltor', 'Hek']);
  assert.deepEqual(order('averageAsc'), ['Hek', 'Boltor', 'Soma', 'Orthos']);
  assert.deepEqual(order('median'), ['Orthos', 'Soma', 'Boltor', 'Hek']);
  assert.deepEqual(order('medianAsc'), ['Hek', 'Boltor', 'Soma', 'Orthos']);
  assert.deepEqual(order('min'), ['Orthos', 'Soma', 'Boltor', 'Hek']);
  assert.deepEqual(order('minAsc'), ['Hek', 'Boltor', 'Soma', 'Orthos']);
  assert.deepEqual(order('max'), ['Orthos', 'Soma', 'Boltor', 'Hek']);
  assert.deepEqual(order('maxAsc'), ['Hek', 'Boltor', 'Soma', 'Orthos']);
});
