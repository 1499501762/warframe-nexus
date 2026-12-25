import test from 'node:test';
import assert from 'node:assert/strict';
import { nextWeaponStoreReset } from '../public/js/weapon-stores.js';
import { WeaponStoreService } from '../src/weapon-store-service.mjs';

const START = Date.UTC(2026, 11, 25, 10, 36, 53);
const TENET_EXPIRY = Date.UTC(2026, 11, 29);
const CODA_EXPIRY = Date.UTC(2026, 11, 26);

const OFFERS = {
  tenet: [
    { en: 'Tenet Ferrox', element: 'Heat', bonus: 31 },
    { en: 'Tenet Exec', element: 'Radiation', bonus: 32.7 },
  ],
  coda: [
    { en: 'Coda Bubonico', element: 'Impact', bonus: 56.4 },
    { en: 'Coda Tysis', element: 'Magnetic', bonus: 36.7 },
  ],
};

function vendorSnapshot(scope, now, { expiry = scope === 'tenet' ? TENET_EXPIRY : CODA_EXPIRY, offers = OFFERS[scope] } = {}) {
  return {
    offers,
    ...(scope === 'coda' ? { batch: now >= CODA_EXPIRY ? 'A' : 'B' } : {}),
    resetsAt: new Date(expiry).toISOString(),
    expiresAtMs: expiry,
  };
}

function wikiSnapshot(scope, now, {
  offers = OFFERS[scope],
  revisionAtMs = START,
} = {}) {
  return {
    offers,
    ...(scope === 'coda' ? { batch: now >= CODA_EXPIRY ? 'A' : 'B' } : {}),
    resetsAt: nextWeaponStoreReset(scope, now).toISOString(),
    revisionAtMs,
  };
}

function createService({ fetchVendor, fetchWiki, fetchBundled, now }) {
  return new WeaponStoreService({
    fetchVendor,
    fetchWiki,
    fetchBundled,
    now: () => now.value,
    schedule: () => ({}),
    cancel: () => {},
    logger: { warn() {} },
  });
}

function createCalls() {
  return { vendor: [], wiki: [] };
}

function initialMocks(calls, overrides = {}) {
  return {
    fetchVendor: async (scope, { now }) => {
      calls.vendor.push(scope);
      return overrides.fetchVendor?.(scope, now) ?? vendorSnapshot(scope, now);
    },
    fetchWiki: async (scope, { now }) => {
      calls.wiki.push(scope);
      return overrides.fetchWiki?.(scope, now) ?? wikiSnapshot(scope, now);
    },
    fetchBundled: overrides.fetchBundled ?? (() => ({
      tenet: { offers: OFFERS.tenet, resetsAt: new Date(TENET_EXPIRY).toISOString() },
      coda: { batch: 'B', offers: OFFERS.coda, resetsAt: new Date(CODA_EXPIRY).toISOString() },
    })),
  };
}

test('preferred source is used while valid and only the expired store enters the retry schedule', async () => {
  const now = { value: START };
  const calls = createCalls();
  const service = createService({ ...initialMocks(calls), now });

  let envelope = await service.getEnvelope();
  assert.equal(envelope.data.tenet.source, 'vendor-rotation');
  assert.equal(envelope.data.coda.source, 'vendor-rotation');
  assert.equal(envelope.data.tenet.expired, false);
  assert.equal(envelope.data.coda.expired, false);
  assert.deepEqual(calls.vendor, ['tenet', 'coda']);
  assert.equal(calls.wiki.length, 0);

  now.value = CODA_EXPIRY - 1;
  envelope = await service.getEnvelope();
  assert.equal(envelope.data.coda.expired, false);
  assert.equal(calls.vendor.length, 2);

  now.value = CODA_EXPIRY + 30_000;
  envelope = await service.getEnvelope();
  assert.equal(envelope.data.coda.expired, false);
  assert.equal(envelope.data.tenet.expired, false);
  assert.equal(calls.vendor.length, 2);
  assert.equal(calls.wiki.length, 0);

  now.value = CODA_EXPIRY + 60_000;
  envelope = await service.getEnvelope();
  assert.deepEqual(calls.vendor, ['tenet', 'coda', 'coda']);
  assert.equal(calls.wiki.length, 0);
  assert.equal(envelope.data.coda.expired, false);
  assert.equal(envelope.data.tenet.source, 'vendor-rotation');
});

test('a valid first expiry refresh is used immediately', async () => {
  const now = { value: START };
  const calls = createCalls();
  const day = 24 * 60 * 60 * 1000;
  const nextCodaExpiry = CODA_EXPIRY + 4 * day;
  const refreshedOffers = OFFERS.coda.map((offer) => ({ ...offer, bonus: offer.bonus + 1 }));
  const service = createService({
    ...initialMocks(calls, {
      fetchVendor: (scope, timestamp) => {
        if (scope === 'tenet') return vendorSnapshot(scope, timestamp, { expiry: CODA_EXPIRY + 8 * day });
        return vendorSnapshot(scope, timestamp, timestamp >= CODA_EXPIRY + 60_000
          ? { expiry: nextCodaExpiry, offers: refreshedOffers }
          : {});
      },
      fetchWiki: () => {
        throw new Error('Wiki fallback should not be requested for a valid refresh');
      },
    }),
    now,
  });

  await service.getEnvelope();
  now.value = CODA_EXPIRY + 60_000;
  const envelope = await service.getEnvelope();
  assert.equal(calls.wiki.length, 0);
  assert.equal(envelope.data.coda.source, 'vendor-rotation');
  assert.equal(envelope.data.coda.expired, false);
  assert.equal(envelope.data.coda.resetsAt, new Date(nextCodaExpiry).toISOString());
  assert.deepEqual(envelope.data.coda.offers, refreshedOffers);
  assert.equal(envelope.meta.nextCheckAtMs, nextCodaExpiry + 60_000);
});

test('expiry retries use one first attempt plus three 90-second retries before fallback', async () => {
  const now = { value: START };
  const calls = createCalls();
  let wikiRevision = CODA_EXPIRY - 1;
  const service = createService({
    ...initialMocks(calls, {
      fetchWiki: (scope, timestamp) => wikiSnapshot(scope, timestamp, { revisionAtMs: wikiRevision }),
    }),
    now,
  });

  await service.getEnvelope();
  assert.equal(calls.wiki.length, 0);

  const attemptTimes = [
    CODA_EXPIRY + 60_000,
    CODA_EXPIRY + 150_000,
    CODA_EXPIRY + 240_000,
    CODA_EXPIRY + 330_000,
  ];
  for (let index = 0; index < attemptTimes.length; index += 1) {
    now.value = attemptTimes[index];
    const envelope = await service.getEnvelope();
    assert.equal(calls.vendor.length, 2 + index + 1);
    assert.equal(envelope.data.coda.source, index < 3 ? 'vendor-rotation' : 'wiki');
    assert.equal(envelope.data.coda.expired, index === attemptTimes.length - 1);
    if (index < attemptTimes.length - 1) {
      assert.equal(calls.wiki.length, 0);
    }
    if (index === attemptTimes.length - 1) {
      assert.equal(calls.wiki.filter((scope) => scope === 'coda').length, 1);
      assert.equal(envelope.data.tenet.source, 'vendor-rotation');
      assert.equal(envelope.meta.sources.tenet, 'vendor-rotation');
      assert.equal(envelope.meta.sources.coda, 'wiki');
      assert.equal(envelope.meta.expired.coda, true);
      assert.equal(envelope.meta.expired.tenet, false);
    }
  }
});

test('a wiki fallback updated after expiry clears the expired marker', async () => {
  const now = { value: START };
  const calls = createCalls();
  let revision = CODA_EXPIRY - 1;
  const service = createService({
    ...initialMocks(calls, {
      fetchVendor: (scope, timestamp) => vendorSnapshot(scope, timestamp),
      fetchWiki: (scope, timestamp) => wikiSnapshot(scope, timestamp, {
        offers: OFFERS[scope].map((offer) => ({ ...offer, bonus: offer.bonus + 1 })),
        revisionAtMs: revision,
      }),
    }),
    now,
  });

  await service.getEnvelope();
  for (const at of [
    CODA_EXPIRY + 60_000,
    CODA_EXPIRY + 150_000,
    CODA_EXPIRY + 240_000,
    CODA_EXPIRY + 330_000,
  ]) {
    now.value = at;
    await service.getEnvelope();
  }

  revision = CODA_EXPIRY + 1_000;
  now.value = CODA_EXPIRY + 330_000 + 30 * 60 * 1000;
  const fallback = await service.getEnvelope();
  assert.equal(fallback.data.coda.source, 'wiki');
  assert.equal(fallback.data.coda.expired, false);
});

test('an updated wiki revision still counts as stale when its offers did not change', async () => {
  const now = { value: START };
  const calls = createCalls();
  const service = createService({
    ...initialMocks(calls, {
      fetchWiki: (scope, timestamp) => wikiSnapshot(scope, timestamp, {
        revisionAtMs: CODA_EXPIRY + 1_000,
      }),
    }),
    now,
  });

  await service.getEnvelope();
  for (const at of [
    CODA_EXPIRY + 60_000,
    CODA_EXPIRY + 150_000,
    CODA_EXPIRY + 240_000,
    CODA_EXPIRY + 330_000,
  ]) {
    now.value = at;
    await service.getEnvelope();
  }
  const fallback = await service.getEnvelope();
  assert.equal(fallback.data.coda.source, 'wiki');
  assert.equal(fallback.data.coda.expired, true);
});

test('fallback rechecks the preferred source and recovers when it becomes valid', async () => {
  const now = { value: START };
  const calls = createCalls();
  let useFreshVendor = false;
  const service = createService({
    ...initialMocks(calls, {
      fetchVendor: (scope, timestamp) => vendorSnapshot(scope, timestamp, useFreshVendor
        ? {
          expiry: CODA_EXPIRY + 4 * 24 * 60 * 60 * 1000,
          offers: OFFERS[scope].map((offer) => ({ ...offer, bonus: offer.bonus + 2 })),
        }
        : {}),
      fetchWiki: (scope, timestamp) => wikiSnapshot(scope, timestamp, {
        revisionAtMs: CODA_EXPIRY - 1,
      }),
    }),
    now,
  });

  await service.getEnvelope();
  for (const at of [
    CODA_EXPIRY + 60_000,
    CODA_EXPIRY + 150_000,
    CODA_EXPIRY + 240_000,
    CODA_EXPIRY + 330_000,
  ]) {
    now.value = at;
    await service.getEnvelope();
  }
  assert.equal((await service.getEnvelope()).data.coda.source, 'wiki');

  useFreshVendor = true;
  now.value = CODA_EXPIRY + 330_000 + 30 * 60 * 1000;
  const recovered = await service.getEnvelope();
  assert.equal(recovered.data.coda.source, 'vendor-rotation');
  assert.equal(recovered.data.coda.expired, false);
});

test('preferred-source failure falls back immediately', async () => {
  const now = { value: START };
  const calls = createCalls();
  const service = createService({
    ...initialMocks(calls, {
      fetchVendor: () => {
        throw new Error('vendor unavailable');
      },
      fetchWiki: (scope, timestamp) => wikiSnapshot(scope, timestamp, { revisionAtMs: START }),
    }),
    now,
  });

  const envelope = await service.getEnvelope();
  assert.equal(envelope.data.tenet.source, 'wiki');
  assert.equal(envelope.data.coda.source, 'wiki');
  assert.equal(envelope.data.tenet.expired, false);
  assert.equal(envelope.data.coda.expired, false);
  assert.equal(calls.vendor.length, 2);
  assert.equal(calls.wiki.length, 2);
  assert.equal(envelope.meta.source, 'wiki');
});

test('both remote sources failing falls back to the bundled snapshot and marks the data expired', async () => {
  const now = { value: START };
  const calls = createCalls();
  const service = createService({
    ...initialMocks(calls, {
      fetchVendor: () => {
        throw new Error('vendor unavailable');
      },
      fetchWiki: () => {
        throw new Error('wiki unavailable');
      },
    }),
    now,
  });

  const envelope = await service.getEnvelope();
  assert.equal(envelope.data.tenet.source, 'bundled');
  assert.equal(envelope.data.coda.source, 'bundled');
  assert.equal(envelope.data.tenet.expired, true);
  assert.equal(envelope.data.coda.expired, true);
  assert.equal(envelope.meta.stale, true);
  assert.match(envelope.meta.error, /wiki unavailable/);
});
