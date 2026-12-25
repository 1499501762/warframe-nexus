import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampModuleHeight,
  modulePageScrollTarget,
  modulePageSnapTarget,
  modulePageState,
  modulePaginationActive,
  resizeHeightFromPointer,
  snapModuleHeightUp,
} from '../public/js/layout-height.js';

test('module height bounds clamp safely around the configured minimum and maximum', () => {
  assert.equal(clampModuleHeight(200), 200);
  assert.equal(clampModuleHeight(20), 96);
  assert.equal(clampModuleHeight(9999), 9999);
  assert.equal(clampModuleHeight(20000), 12000);
  assert.equal(clampModuleHeight(Number.NaN), 96);
  assert.equal(clampModuleHeight(160.6), 161);
});

test('height dragging snaps to the natural height and otherwise clamps the result', () => {
  assert.deepEqual(resizeHeightFromPointer({
    startHeight: 400,
    deltaY: 0,
    defaultHeight: 405,
    snap: 12,
  }), { height: 408, auto: true });
  assert.deepEqual(resizeHeightFromPointer({
    startHeight: 400,
    deltaY: 20,
    defaultHeight: 405,
    snap: 12,
  }), { height: 420, auto: false });
  assert.deepEqual(resizeHeightFromPointer({
    startHeight: 400,
    deltaY: -20,
    defaultHeight: 400,
    snap: 12,
  }), { height: 384, auto: false });
  assert.deepEqual(resizeHeightFromPointer({
    startHeight: 100,
    deltaY: -100,
    defaultHeight: 300,
  }), { height: 96, auto: false });
  assert.deepEqual(resizeHeightFromPointer({
    startHeight: 1900,
    deltaY: 11000,
    defaultHeight: 300,
  }), { height: 12000, auto: false });
  assert.deepEqual(resizeHeightFromPointer({
    startHeight: 400,
    deltaY: 7,
    defaultHeight: 700,
  }), { height: 408, auto: false });
  assert.deepEqual(resizeHeightFromPointer({
    startHeight: 400,
    deltaY: -7,
    defaultHeight: 700,
  }), { height: 396, auto: false });
  assert.deepEqual(resizeHeightFromPointer({
    startHeight: 100,
    deltaY: -10,
    defaultHeight: 300,
  }), { height: 96, auto: false });
});

test('default heights snap upward to the next height step', () => {
  assert.equal(snapModuleHeightUp(523), 528);
  assert.equal(snapModuleHeightUp(528), 528);
  assert.equal(snapModuleHeightUp(500), 504);
  assert.equal(snapModuleHeightUp(95), 96);
  assert.equal(snapModuleHeightUp(Number.NaN), 96);
});

test('pagination starts when content length reaches twice the module height', () => {
  assert.equal(modulePaginationActive(800, 400), true);
  assert.equal(modulePaginationActive(799, 400), false);
  assert.equal(modulePaginationActive(400, 400), false);
  assert.equal(modulePaginationActive(300, 0), false);
});

test('page state reports pages and clamps at both ends', () => {
  assert.deepEqual(modulePageState({ scrollTop: 0, clientHeight: 200, scrollHeight: 800 }), {
    page: 1,
    pages: 4,
  });
  assert.deepEqual(modulePageState({ scrollTop: 200, clientHeight: 200, scrollHeight: 800 }), {
    page: 2,
    pages: 4,
  });
  assert.deepEqual(modulePageState({ scrollTop: 600, clientHeight: 200, scrollHeight: 800 }), {
    page: 4,
    pages: 4,
  });
  assert.deepEqual(modulePageState({ scrollTop: 9999, clientHeight: 200, scrollHeight: 800 }), {
    page: 4,
    pages: 4,
  });
  assert.deepEqual(modulePageState({ scrollTop: 0, clientHeight: 0, scrollHeight: 0 }), {
    page: 1,
    pages: 1,
  });
});

test('page scroll target advances one page at a time and clamps at the end', () => {
  const content = { clientHeight: 200, scrollHeight: 800 };
  assert.equal(modulePageScrollTarget({ ...content, scrollTop: 0 }, 1), 200);
  assert.equal(modulePageScrollTarget({ ...content, scrollTop: 200 }, 1), 400);
  assert.equal(modulePageScrollTarget({ ...content, scrollTop: 600 }, 1), 600);
  assert.equal(modulePageScrollTarget({ ...content, scrollTop: 600 }, -1), 400);
  assert.equal(modulePageScrollTarget({ ...content, scrollTop: 0 }, -1), 0);
  assert.equal(
    modulePageScrollTarget({ clientHeight: 200, scrollHeight: 500, scrollTop: 200 }, 1),
    300,
  );
});

test('page sections snap to the nearest valid page boundary', () => {
  const content = { clientHeight: 200, scrollHeight: 800 };
  assert.equal(modulePageSnapTarget({ ...content, scrollTop: 0 }), 0);
  assert.equal(modulePageSnapTarget({ ...content, scrollTop: 60 }), 0);
  assert.equal(modulePageSnapTarget({ ...content, scrollTop: 181 }), 200);
  assert.equal(modulePageSnapTarget({ ...content, scrollTop: 320 }), 400);
  assert.equal(modulePageSnapTarget({ ...content, scrollTop: 999 }), 600);
  assert.equal(
    modulePageSnapTarget({ clientHeight: 200, scrollHeight: 500, scrollTop: 280 }),
    300,
  );
});
