/**
 * Current weapon-store offers from the English Warframe Wiki pages
 * "Tenet Weapons" and "Coda Weapons".
 *
 * The valence-bonus tables are player-reported snapshots. Values below were
 * observed on 2026-12-25; reset times are calculated locally from the wiki's
 * rotation epochs rather than read from the wiki at runtime.
 */

export const WEAPON_STORE_ROTATION_MS = 4 * 24 * 60 * 60 * 1000;

const tenetEpoch = Date.UTC(2015, 11, 3);
const codaEpoch = Date.UTC(2025, 2, 18);

export const WEAPON_ELEMENT_ICONS = Object.freeze({
  Impact: 'ImpactSymbol.png',
  Cold: 'ColdSymbol.png',
  Magnetic: 'MagneticSymbol.png',
  Radiation: 'RadiationSymbol.png',
  Toxin: 'ToxinSymbol.png',
  Heat: 'HeatSymbol.png',
  Electricity: 'ElectricitySymbol.png',
});

export const WEAPON_STORES = Object.freeze({
  tenet: Object.freeze({
    key: 'tenetWeapons',
    epoch: tenetEpoch,
    snapshot: '2026-12-25',
    offers: Object.freeze([
      Object.freeze({ en: 'Tenet Ferrox', zh: '信条·铁晶磁轨炮', element: 'Heat', bonus: 31 }),
      Object.freeze({ en: 'Tenet Grigori', zh: '信条·格里高利', element: 'Magnetic', bonus: 31.9 }),
      Object.freeze({ en: 'Tenet Livia', zh: '信条·莉薇娅', element: 'Electricity', bonus: 26 }),
      Object.freeze({ en: 'Tenet Exec', zh: '信条·枢密', element: 'Radiation', bonus: 32.7 }),
      Object.freeze({ en: 'Tenet Agendus', zh: '信条·集议', element: 'Toxin', bonus: 25 }),
    ]),
  }),
  coda: Object.freeze({
    key: 'codaWeapons',
    epoch: codaEpoch,
    batch: 'B',
    snapshot: '2026-12-25',
    offers: Object.freeze([
      Object.freeze({ en: 'Coda Bassocyst', zh: '终幕·低音爆囊', element: 'Toxin', bonus: 31.7 }),
      Object.freeze({ en: 'Coda Bubonico', zh: '终幕·横痃重炮', element: 'Impact', bonus: 56.4 }),
      Object.freeze({ en: 'Coda Caustacyst', zh: '终幕·灼蚀变体镰', element: 'Heat', bonus: 25.4 }),
      Object.freeze({ en: 'Coda Hirudo', zh: '终幕·蚂蟥', element: 'Toxin', bonus: 30.7 }),
      Object.freeze({ en: 'Coda Pathocyst', zh: '终幕·病囊飞刃', element: 'Heat', bonus: 25.4 }),
      Object.freeze({ en: 'Coda Synapse', zh: '终幕·突触生化枪', element: 'Cold', bonus: 37.1 }),
      Object.freeze({ en: 'Coda Tysis', zh: '终幕·啐沫者', element: 'Magnetic', bonus: 36.7 }),
    ]),
  }),
});

/** Next 00:00 UTC store rotation boundary strictly after the supplied time. */
export function nextWeaponStoreReset(storeKey, now = Date.now()) {
  const store = WEAPON_STORES[storeKey];
  if (!store) throw new RangeError(`Unknown weapon store: ${storeKey}`);
  const timestamp = now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(timestamp)) throw new TypeError('A finite timestamp is required');
  const next = store.epoch
    + (Math.floor((timestamp - store.epoch) / WEAPON_STORE_ROTATION_MS) + 1) * WEAPON_STORE_ROTATION_MS;
  return new Date(next);
}
