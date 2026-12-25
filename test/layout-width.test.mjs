import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampModuleWidth,
  gridSpanFromStyle,
  moduleWidthOptions,
  resizeWidthFromPointer,
} from '../public/js/layout-width.js';

const module = { min: 4, max: 8 };

test('module width bounds and options cover every grid column within min/max', () => {
  assert.deepEqual(moduleWidthOptions(module), [4, 5, 6, 7, 8]);
  assert.deepEqual(moduleWidthOptions({ min: 4, max: 12 }), [4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(moduleWidthOptions({ min: 9, max: 4 }), [9]);
});

test('module width clamps to bounds and falls back to min for invalid values', () => {
  assert.equal(clampModuleWidth(7.4, module), 7);
  assert.equal(clampModuleWidth(2, module), 4);
  assert.equal(clampModuleWidth(12, module), 8);
  assert.equal(clampModuleWidth(Number.NaN, module), 4);
});

test('grid span parsing supports aligned and masonry column declarations', () => {
  assert.equal(gridSpanFromStyle('span 6'), 6);
  assert.equal(gridSpanFromStyle('1 / span 9'), 9);
  assert.equal(gridSpanFromStyle('3 / span 12'), 12);
  assert.equal(gridSpanFromStyle('auto'), null);
});

test('pointer dragging snaps to columns and stops at module min/max', () => {
  assert.equal(resizeWidthFromPointer({
    startWidth: 6,
    deltaX: 91,
    columnPitch: 30,
    module,
  }), 8);
  assert.equal(resizeWidthFromPointer({
    startWidth: 6,
    deltaX: -91,
    columnPitch: 30,
    module,
  }), 4);
  assert.equal(resizeWidthFromPointer({
    startWidth: 6,
    deltaX: 44,
    columnPitch: 30,
    module,
  }), 7);
  assert.equal(resizeWidthFromPointer({
    startWidth: 6,
    deltaX: 200,
    columnPitch: 0,
    module,
  }), 6);
});

test('pointer dragging maps physical grid columns back to 12-column widths', () => {
  assert.equal(resizeWidthFromPointer({
    startWidth: 4,
    deltaX: 30,
    columnPitch: 30,
    module,
    columns: 6,
  }), 6);
  assert.equal(resizeWidthFromPointer({
    startWidth: 4,
    deltaX: -30,
    columnPitch: 30,
    module,
    columns: 6,
  }), 4);
  assert.equal(resizeWidthFromPointer({
    startWidth: 5,
    deltaX: 30,
    columnPitch: 30,
    module,
    columns: 6,
  }), 8);
  assert.equal(resizeWidthFromPointer({
    startWidth: 4,
    deltaX: 30,
    columnPitch: 30,
    module,
    columns: 2,
  }), 4);
});
