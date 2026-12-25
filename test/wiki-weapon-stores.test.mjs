import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bundledWeaponStores,
  codaBatchAt,
  fetchWikiWeaponStores,
  parseCodaWikitext,
  parseTenetWikitext,
} from '../src/wiki-weapon-stores.mjs';

const now = Date.UTC(2026, 11, 25, 10, 36, 53);

const tenetText = `
<table>
<tr><th>Weapon</th><th>Element</th><th>Bonus %</th></tr>
<tr><td>{{Weapon|Tenet Ferrox}}</td><td>{{D|Heat}}</td><td>{{ValenceBonusPercentageColor|31}}</td></tr>
<tr><td>{{Weapon|Tenet Exec}}</td><td>{{D|Radiation}}</td><td>{{ValenceBonusPercentageColor|32.7}}</td></tr>
</table>`;

const codaText = `
<table>
<tr><th>Weapon (Batch A)</th><th>Element</th><th>Bonus %</th></tr>
<tr><td>Coda Mire</td><td>{{D|Toxin}}</td><td>{{ValenceBonusPercentageColor|30}}</td></tr>
</table>
<table>
<tr><th>Weapon (Batch B)</th><th>Element</th><th>Bonus %</th></tr>
<tr><td>Coda Bubonico</td><td>{{D|Impact}}</td><td>{{ValenceBonusPercentageColor|56.4}}</td></tr>
<tr><td>Coda Tysis</td><td>{{D|Magnetic}}</td><td>{{ValenceBonusPercentageColor|36.7}}</td></tr>
</table>`;

test('Tenet and Coda wikitext tables parse into validated offers', () => {
  assert.deepEqual(parseTenetWikitext(tenetText), [
    { en: 'Tenet Ferrox', element: 'Heat', bonus: 31 },
    { en: 'Tenet Exec', element: 'Radiation', bonus: 32.7 },
  ]);
  assert.deepEqual(parseCodaWikitext(codaText, now), {
    batch: 'B',
    offers: [
      { en: 'Coda Bubonico', element: 'Impact', bonus: 56.4 },
      { en: 'Coda Tysis', element: 'Magnetic', bonus: 36.7 },
    ],
  });
});

test('Coda batch flips at the four-day epoch boundary', () => {
  assert.equal(codaBatchAt(now), 'B');
  assert.equal(codaBatchAt(Date.UTC(2026, 11, 26)), 'A');
});

test('wiki parsing rejects unknown elements and invalid percentages', () => {
  assert.throws(() => parseTenetWikitext(tenetText.replace('Heat', 'Glitter')), /Unknown Tenet element/);
  assert.throws(() => parseTenetWikitext(tenetText.replace('|31}}', '|131}}')), /Invalid Tenet valence bonus/);
  assert.throws(() => parseCodaWikitext(codaText.replace('Coda Tysis', 'Coda Bubonico'), now), /Invalid Coda weapon name/);
});

test('wiki fetch uses MediaWiki revision queries and calculates local resets', async () => {
  const calls = [];
  const timestamps = {
    Tenet_Weapons: '2026-12-25T00:09:45Z',
    Coda_Weapons: '2026-12-22T00:16:25Z',
  };
  const fetchImpl = async (url) => {
    calls.push(String(url));
    const page = new URL(url).searchParams.get('titles');
    return {
      ok: true,
      status: 200,
      json: async () => ({
        query: {
          pages: [{
            title: page.replaceAll('_', ' '),
            revisions: [{
              timestamp: timestamps[page],
              slots: { main: { content: page === 'Tenet_Weapons' ? tenetText : codaText } },
            }],
          }],
        },
      }),
    };
  };
  const data = await fetchWikiWeaponStores({ fetchImpl, now });
  assert.equal(calls.length, 2);
  assert.ok(calls.some((url) => url.includes('titles=Tenet_Weapons')));
  assert.ok(calls.some((url) => url.includes('titles=Coda_Weapons')));
  assert.equal(data.tenet.resetsAt, '2026-12-29T00:00:00.000Z');
  assert.equal(data.coda.resetsAt, '2026-12-26T00:00:00.000Z');
  assert.equal(data.coda.batch, 'B');
  assert.equal(data.tenet.revisionAtMs, Date.parse(timestamps.Tenet_Weapons));
  assert.equal(data.coda.revisionAtMs, Date.parse(timestamps.Coda_Weapons));
});

test('bundled fallback returns local reset times without wiki state', () => {
  const data = bundledWeaponStores(now);
  assert.equal(data.tenet.offers.length, 5);
  assert.equal(data.coda.offers.length, 7);
  assert.equal(data.snapshot, '2026-12-25');
});
