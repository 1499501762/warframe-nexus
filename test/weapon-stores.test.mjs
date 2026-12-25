import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLocalizer } from '../public/js/localize.js';
import {
  WEAPON_ELEMENT_ICONS,
  WEAPON_NAME_ZH,
  WEAPON_STORES,
  WEAPON_STORE_ROTATION_MS,
  formatWeaponStoreBonus,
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
