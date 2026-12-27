import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLocalizer } from '../public/js/localize.js';
import {
  WEAPON_ELEMENT_ICONS,
  WEAPON_NAME_ALIASES,
  WEAPON_NAME_ZH,
  WEAPON_STORES,
  WEAPON_STORE_ROTATION_MS,
  canonicalWeaponStoreName,
  fetchRemoteWeaponStores,
  formatWeaponStoreBonus,
  getCachedRemoteWeaponStores,
  needsWeaponStoreRefresh,
  nextWeaponStoreReset,
} from '../public/js/weapon-stores.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const terms = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/terms.zh.json'), 'utf8'));
const loc = createLocalizer('zh', terms);

test('weapon store snapshots contain the current Tenet and Coda offers', () => {
  const tenet = Object.fromEntries(WEAPON_STORES.tenet.offers.map((offer) => [offer.en, offer]));
  const coda = Object.fromEntries(WEAPON_STORES.coda.offers.map((offer) => [offer.en, offer]));
  assert.equal(WEAPON_STORES.tenet.offers.length, 5);
  assert.equal(WEAPON_STORES.coda.offers.length, 7);
  assert.equal(Object.keys(WEAPON_NAME_ZH).length, 19);
  assert.equal(WEAPON_NAME_ZH['Coda Mire'], '终幕·米尔');
  assert.equal(WEAPON_NAME_ZH['Coda Motovore'], '终幕·噬轮');
  assert.equal(WEAPON_NAME_ZH['Dual Coda Torxica'], '终幕·孢蚀双枪');
  assert.equal(WEAPON_STORES.coda.batch, 'B');
  assert.deepEqual(
    { element: tenet['Tenet Ferrox'].element, bonus: tenet['Tenet Ferrox'].bonus },
    { element: 'Heat', bonus: 31 },
  );
  assert.deepEqual(
    { element: tenet['Tenet Grigori'].element, bonus: tenet['Tenet Grigori'].bonus },
    { element: 'Magnetic', bonus: 39.1 },
  );
  assert.deepEqual(
    { element: tenet['Tenet Exec'].element, bonus: tenet['Tenet Exec'].bonus },
    { element: 'Radiation', bonus: 32.7 },
  );
  assert.deepEqual(
    { element: coda['Coda Bubonico'].element, bonus: coda['Coda Bubonico'].bonus },
    { element: 'Impact', bonus: 56.4 },
  );
  assert.deepEqual(
    { element: coda['Coda Tysis'].element, bonus: coda['Coda Tysis'].bonus },
    { element: 'Magnetic', bonus: 36.7 },
  );
  for (const offer of [...WEAPON_STORES.tenet.offers, ...WEAPON_STORES.coda.offers]) {
    assert.ok(offer.bonus > 0 && offer.bonus <= 100, offer.en);
    assert.ok(offer.zh.includes('·'), `${offer.en} needs its official Chinese name`);
    assert.equal(WEAPON_NAME_ZH[offer.en], offer.zh, offer.en);
    assert.notEqual(offer.zh, offer.en, offer.en);
    assert.ok(WEAPON_ELEMENT_ICONS[offer.element], offer.element);
    assert.notEqual(loc.element(offer.element), offer.element, offer.element);
  }
});

test('internal weapon identifiers resolve to canonical English and official Chinese names', () => {
  assert.equal(Object.keys(WEAPON_NAME_ALIASES).length, 19);
  const currentCodaRotation = {
    '1999InfSporePistolWeapon': 'Dual Coda Torxica',
    CodaSporothrix: 'Coda Sporothrix',
    InfLichHammerWeapon: 'Coda Motovore',
    CodaHema: 'Coda Hema',
    CodaPox: 'Coda Pox',
    CodaMire: 'Coda Mire',
    CodaCatabolyst: 'Coda Catabolyst',
  };
  for (const [raw, canonical] of Object.entries(currentCodaRotation)) {
    assert.equal(canonicalWeaponStoreName(raw), canonical);
    assert.equal(loc.item('', raw), WEAPON_NAME_ZH[canonical]);
  }
  for (const [internalId, canonical] of Object.entries(WEAPON_NAME_ALIASES)) {
    assert.equal(canonicalWeaponStoreName(internalId), canonical, internalId);
    assert.equal(loc.item('', internalId), WEAPON_NAME_ZH[canonical], internalId);
    assert.notEqual(canonical, internalId);
  }
  assert.equal(canonicalWeaponStoreName('Tenet Ferrox'), 'Tenet Ferrox');
  assert.equal(canonicalWeaponStoreName('/Lotus/StoreItems/Types/Items/MiscItems/CodaHema'), 'Coda Hema');
});

test('colored element icons are bundled for all weapon-store bonuses', () => {
  for (const file of Object.values(WEAPON_ELEMENT_ICONS)) {
    const target = path.join(ROOT, 'public/assets/icons/elements', file);
    assert.ok(fs.existsSync(target), file);
    assert.equal(fs.readFileSync(target).subarray(1, 4).toString('ascii'), 'PNG', file);
  }
});

test('weapon store bonuses always show one decimal place', () => {
  assert.equal(formatWeaponStoreBonus(31), '31.0%');
  assert.equal(formatWeaponStoreBonus(31.9), '31.9%');
  assert.equal(formatWeaponStoreBonus('25'), '25.0%');
  assert.equal(formatWeaponStoreBonus(Number.NaN), '—');
});

test('weapon store resets are derived locally from the four-day UTC epochs', () => {
  assert.equal(WEAPON_STORE_ROTATION_MS, 4 * 24 * 60 * 60 * 1000);
  const now = Date.UTC(2026, 11, 25, 10, 36, 53);
  assert.equal(nextWeaponStoreReset('tenet', now).toISOString(), '2026-12-29T00:00:00.000Z');
  assert.equal(nextWeaponStoreReset('coda', now).toISOString(), '2026-12-26T00:00:00.000Z');
  assert.equal(nextWeaponStoreReset('coda', Date.UTC(2026, 11, 26)).toISOString(), '2026-12-30T00:00:00.000Z');
  assert.equal(nextWeaponStoreReset('tenet', Date.UTC(2015, 11, 3)).toISOString(), '2015-12-07T00:00:00.000Z');
});

test('weapon stores are only re-requested when missing, expired, or at a rotation boundary', () => {
  const now = Date.UTC(2026, 11, 26, 5, 30);
  const stores = {
    tenet: { offers: WEAPON_STORES.tenet.offers, resetsAt: '2026-12-29T00:00:00.000Z', expired: false },
    coda: { offers: WEAPON_STORES.coda.offers, resetsAt: '2026-12-30T00:00:00.000Z', expired: false },
  };
  assert.equal(needsWeaponStoreRefresh(null, now), true);
  assert.equal(needsWeaponStoreRefresh(stores, now), false);
  assert.equal(needsWeaponStoreRefresh({ ...stores, coda: { ...stores.coda, expired: true } }, now), true);
  assert.equal(needsWeaponStoreRefresh({ ...stores, tenet: { ...stores.tenet, offers: [] } }, now), true);
  assert.equal(needsWeaponStoreRefresh({ ...stores, tenet: { ...stores.tenet, resetsAt: '' } }, now), true);
  assert.equal(needsWeaponStoreRefresh(stores, Date.parse('2026-12-29T00:00:00.000Z')), true);
});

test('fresh remote weapon-store data is reused from local cache until its rotation ends', async () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousDesktop = Object.getOwnPropertyDescriptor(globalThis, 'wfNexusDesktop');
  const now = Date.now();
  const resetsAt = new Date(now + 2 * 24 * 60 * 60 * 1000).toISOString();
  const data = {
    tenet: { offers: WEAPON_STORES.tenet.offers, resetsAt, expired: false, source: 'vendor-rotation' },
    coda: { offers: WEAPON_STORES.coda.offers, resetsAt, expired: false, source: 'vendor-rotation' },
  };
  let calls = 0;
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'wfNexusDesktop', {
    value: { fetchWeaponStores: async () => { calls += 1; return { data, meta: { cacheStatus: 'fresh' } }; } },
    configurable: true,
    writable: true,
  });
  try {
    storage.setItem('wf-nexus-weapon-stores-v1', 'legacy-cache');
    assert.equal(getCachedRemoteWeaponStores(now), null);
    assert.equal(storage.getItem('wf-nexus-weapon-stores-v1'), null);
    const first = await fetchRemoteWeaponStores();
    assert.equal(calls, 1);
    assert.deepEqual(first.data, data);
    assert.deepEqual(getCachedRemoteWeaponStores(now), data);
    const second = await fetchRemoteWeaponStores();
    assert.equal(calls, 1);
    assert.equal(second.meta.cacheStatus, 'local-cache');
    assert.equal(getCachedRemoteWeaponStores(Date.parse(resetsAt)), null);
    await fetchRemoteWeaponStores();
    assert.equal(calls, 2);
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else delete globalThis.localStorage;
    if (previousDesktop) Object.defineProperty(globalThis, 'wfNexusDesktop', previousDesktop);
    else delete globalThis.wfNexusDesktop;
  }
});
