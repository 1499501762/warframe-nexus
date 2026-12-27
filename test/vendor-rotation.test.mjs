import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bundledWeaponStores,
  codaBatchAt,
  fetchVendorWeaponStores,
  VENDOR_ROTATION_BASE_URL,
} from '../src/vendor-rotation.mjs';

const now = Date.UTC(2026, 11, 25, 10, 36, 53);

function tenetPayload(overrides = {}) {
  return {
    schema: 1,
    kind: 'rotation',
    vendor: 'tenet',
    expires_at_ms: Date.UTC(2026, 11, 29),
    item_count: 2,
    items: [
      { display_name: 'Tenet Ferrox', element: 'Heat', percent: 30.9722, percent_1dp: 31.0 },
      { display_name: 'Tenet Exec', element: 'Radiation', percent: 32.6534, percent_1dp: 32.7 },
    ],
    ...overrides,
  };
}

function codaPayload(overrides = {}) {
  return {
    schema: 1,
    kind: 'rotation',
    vendor: 'coda',
    expires_at_ms: Date.UTC(2026, 11, 26),
    item_count: 2,
    items: [
      { display_name: 'Coda Bubonico', element: 'Impact', percent: 56.3507, percent_1dp: 56.4 },
      { display_name: 'Coda Tysis', element: 'Magnetic', percent: 36.6566, percent_1dp: 36.7 },
    ],
    ...overrides,
  };
}

function respondWith(tenet, coda, calls = []) {
  const fetchImpl = async (url) => {
    calls.push(String(url));
    const body = String(url).endsWith('/tenet.json') ? tenet : coda;
    return { ok: true, status: 200, json: async () => body };
  };
  return { fetchImpl, calls };
}

test('vendor rotation JSON maps to offers and reset times', async () => {
  const { fetchImpl, calls } = respondWith(tenetPayload(), codaPayload());
  const data = await fetchVendorWeaponStores({ fetchImpl, now });

  assert.equal(calls.length, 2);
  assert.ok(calls.includes(`${VENDOR_ROTATION_BASE_URL}/tenet.json`));
  assert.ok(calls.includes(`${VENDOR_ROTATION_BASE_URL}/coda.json`));
  assert.deepEqual(data.tenet.offers, [
    { en: 'Tenet Ferrox', element: 'Heat', bonus: 31 },
    { en: 'Tenet Exec', element: 'Radiation', bonus: 32.7 },
  ]);
  assert.equal(data.tenet.resetsAt, '2026-12-29T00:00:00.000Z');
  assert.deepEqual(data.coda.offers, [
    { en: 'Coda Bubonico', element: 'Impact', bonus: 56.4 },
    { en: 'Coda Tysis', element: 'Magnetic', bonus: 36.7 },
  ]);
  assert.equal(data.coda.resetsAt, '2026-12-26T00:00:00.000Z');
  assert.equal(data.coda.batch, 'B');
});

test('Coda batch flips at the four-day epoch boundary', () => {
  assert.equal(codaBatchAt(now), 'B');
  assert.equal(codaBatchAt(Date.UTC(2026, 11, 26)), 'A');
});

test('vendor rotation normalizes internal Coda identifiers to storefront names', async () => {
  const rotation = [
    ['1999InfSporePistolWeapon', 'Dual Coda Torxica'],
    ['CodaSporothrix', 'Coda Sporothrix'],
    ['InfLichHammerWeapon', 'Coda Motovore'],
    ['CodaHema', 'Coda Hema'],
    ['CodaPox', 'Coda Pox'],
    ['CodaMire', 'Coda Mire'],
    ['CodaCatabolyst', 'Coda Catabolyst'],
  ];
  const rawCoda = codaPayload({
    expires_at_ms: Date.UTC(2026, 11, 30),
    item_count: rotation.length,
    items: rotation.map(([display_name], index) => ({
      display_name,
      element: 'Heat',
      percent: 25 + index,
      percent_1dp: 25 + index,
    })),
  });
  const data = await fetchVendorWeaponStores({
    fetchImpl: respondWith(tenetPayload(), rawCoda).fetchImpl,
    now: Date.UTC(2026, 11, 26, 5, 30),
  });
  assert.deepEqual(data.coda.offers.map((offer) => offer.en), rotation.map(([, name]) => name));
  assert.equal(data.coda.batch, 'A');
});

test('vendor rotation rejects unknown elements and invalid percentages', async () => {
  const badTenet = tenetPayload({
    items: [{ display_name: 'Tenet Ferrox', element: 'Glitter', percent_1dp: 31 }],
    item_count: 1,
  });
  const { fetchImpl } = respondWith(badTenet, codaPayload());
  await assert.rejects(
    fetchVendorWeaponStores({ fetchImpl, now }),
    /Unknown tenet element/,
  );

  const badCoda = codaPayload({
    items: [{ display_name: 'Coda Tysis', element: 'Magnetic', percent_1dp: 131 }],
    item_count: 1,
  });
  await assert.rejects(
    fetchVendorWeaponStores({ fetchImpl: respondWith(tenetPayload(), badCoda).fetchImpl, now }),
    /Invalid coda valence bonus/,
  );

  const duplicateCoda = codaPayload({
    items: [
      { display_name: 'Coda Tysis', element: 'Magnetic', percent_1dp: 36.7 },
      { display_name: 'Coda Tysis', element: 'Cold', percent_1dp: 37.1 },
    ],
  });
  await assert.rejects(
    fetchVendorWeaponStores({ fetchImpl: respondWith(tenetPayload(), duplicateCoda).fetchImpl, now }),
    /Invalid coda weapon name/,
  );
});

test('vendor rotation rejects mismatched expiries and item counts', async () => {
  const badExpiry = tenetPayload({ expires_at_ms: Date.UTC(2026, 11, 28) });
  await assert.rejects(
    fetchVendorWeaponStores({ fetchImpl: respondWith(badExpiry, codaPayload()).fetchImpl, now }),
    /tenet expiry does not match the four-day rotation cycle/,
  );

  const badCount = codaPayload({ item_count: 3 });
  await assert.rejects(
    fetchVendorWeaponStores({ fetchImpl: respondWith(tenetPayload(), badCount).fetchImpl, now }),
    /Mismatched coda item count/,
  );

  const invalidValidation = tenetPayload({
    expiry_validation: { status: 'invalid' },
  });
  await assert.rejects(
    fetchVendorWeaponStores({ fetchImpl: respondWith(invalidValidation, codaPayload()).fetchImpl, now }),
    /Invalid tenet expiry validation/,
  );

  const expiredValidation = tenetPayload({
    expiry_validation: { status: 'expired' },
  });
  const data = await fetchVendorWeaponStores({
    fetchImpl: respondWith(expiredValidation, codaPayload()).fetchImpl,
    now,
  });
  assert.equal(data.tenet.offers.length, 2);
});

test('vendor rotation surfaces HTTP and payload errors', async () => {
  await assert.rejects(
    fetchVendorWeaponStores({
      fetchImpl: async () => ({ ok: false, status: 503 }),
      now,
    }),
    /Vendor tenet data returned HTTP 503|Vendor coda data returned HTTP 503/,
  );

  await assert.rejects(
    fetchVendorWeaponStores({
      fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ schema: 2 }) }),
      now,
    }),
    /Unexpected tenet rotation payload|Unexpected coda rotation payload/,
  );
});

test('bundled fallback returns local reset times without remote state', () => {
  const data = bundledWeaponStores(now);
  assert.equal(data.tenet.offers.length, 5);
  assert.equal(data.coda.offers.length, 7);
  assert.equal(data.snapshot, '2026-12-25');
  assert.equal(data.tenet.resetsAt, '2026-12-29T00:00:00.000Z');
  assert.equal(data.coda.resetsAt, '2026-12-26T00:00:00.000Z');
});
