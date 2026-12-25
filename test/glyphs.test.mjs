import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/glyphs.json'), 'utf8'));
const imageDir = path.join(ROOT, 'public/assets/glyphs');
const channels = new Set([
  'code', 'market', 'vendor', 'voidTrader', 'nightwave', 'activity',
  'mission', 'starter', 'creator', 'prime', 'bundle', 'exclusive', 'other',
]);
const tiers = new Set(['free', 'resource', 'platinum', 'paid', 'unknown']);

test('glyph archive contains the complete official asset set', () => {
  assert.ok(data.glyphs.length >= 1700, `only ${data.glyphs.length} glyphs`);
  assert.equal(data.meta.total, data.glyphs.length);
  assert.match(data.meta.imageSource, /Public Export/);
  assert.ok(data.meta.missingImages <= 20, `too many missing images: ${data.meta.missingImages}`);
  let missing = 0;
  const ids = new Set();
  for (const glyph of data.glyphs) {
    assert.ok(glyph.id && /^g-[a-f0-9]{12}$/.test(glyph.id), glyph.id);
    assert.ok(!ids.has(glyph.id), `duplicate ${glyph.id}`);
    ids.add(glyph.id);
    assert.ok(glyph.name && glyph.en, glyph.id);
    assert.equal(glyph.ways.length, 1, `${glyph.id} should have exactly one route`);
    for (const way of glyph.ways) {
      assert.ok(channels.has(way.channel), `${glyph.id}: ${way.channel}`);
      assert.ok(tiers.has(way.tier), `${glyph.id}: ${way.tier}`);
      assert.equal(way.status, undefined, `${glyph.id}: status removed`);
      assert.equal(way.from, undefined, `${glyph.id}: start removed`);
      assert.equal(way.until, undefined, `${glyph.id}: end removed`);
      assert.equal(way.how, undefined, `${glyph.id}: how removed`);
      assert.equal(way.via, undefined, `${glyph.id}: via removed`);
      assert.equal(way.cost, undefined, `${glyph.id}: cost removed`);
      if (way.code) {
        assert.equal(way.code, way.code.toUpperCase(), `${glyph.id}: promo code case`);
      }
    }
    if (!fs.existsSync(path.join(imageDir, `${glyph.id}.webp`))) missing += 1;
  }
  assert.equal(missing, data.meta.missingImages);
});

test('legacy event channels are merged and names are clean', () => {
  assert.equal(
    data.glyphs.some((glyph) => glyph.ways.some((way) => (
      ['seasonal', 'event', 'tennocon'].includes(way.channel)
    ))),
    false,
  );
  assert.equal(
    data.glyphs.some((glyph) => /TennoCon/i.test(glyph.en)
      && glyph.ways.some((way) => way.channel === 'exclusive')),
    false,
  );
  assert.equal(
    data.glyphs.find((glyph) => glyph.en === 'Registered Loser Glyph')?.name,
    '认证渣渣浮印',
  );
});

test('removed Scarlet Spear glyphs stay out of the catalogue', () => {
  assert.equal(
    data.glyphs.some((glyph) => /^Scarlet Spear /i.test(glyph.en)),
    false,
  );
});

test('Tau update glyphs use the correct purchase routes', () => {
  const prime = [
    'Kullervo Prime Glyph - Bright',
    'Kullervo Prime Glyph - Dark',
  ];
  const platinum = [
    'Brysko Glyph - Bright',
    'Brysko Glyph - Dark',
    'Brysko Quarryhunter Glyph - Bright',
    'Brysko Quarryhunter Glyph - Dark',
    'Koumei Enshoujo Glyph',
  ];
  for (const en of prime) {
    const glyph = data.glyphs.find((item) => item.en === en);
    assert.ok(glyph, en);
    assert.deepEqual(glyph.ways, [{ tier: 'paid', channel: 'prime' }], en);
  }
  for (const en of platinum) {
    const glyph = data.glyphs.find((item) => item.en === en);
    assert.ok(glyph, en);
    assert.deepEqual(glyph.ways, [{ tier: 'platinum', channel: 'market' }], en);
  }
});

test('Ironmouse uses the official promo code', () => {
  const glyph = data.glyphs.find((item) => item.en === 'Ironmouse Glyph');
  assert.ok(glyph);
  assert.equal(glyph.ways.length, 1);
  assert.equal(glyph.ways[0].channel, 'code');
  assert.equal(glyph.ways[0].code, 'IRONMOUSE');
});

test('Aztecross uses the free promo code', () => {
  const glyph = data.glyphs.find((item) => item.en === 'Aztecross Glyph');
  assert.ok(glyph);
  assert.deepEqual(glyph.ways, [{ tier: 'free', channel: 'code', code: 'AZTECROSS' }]);
});

test('Hench & Scrap has unknown price and source', () => {
  const glyph = data.glyphs.find((item) => item.en === 'Hench & Scrap Glyph');
  assert.ok(glyph);
  assert.equal(glyph.name, 'Hench & Scrap 浮印');
  assert.equal(glyph.id, 'g-148ba76656cc');
  assert.equal(glyph.uniqueName, '/Lotus/Types/StoreItems/AvatarImages/FanChannel/AvatarImageHenchAndScrapGlyph');
  assert.deepEqual(glyph.ways, [{ tier: 'unknown', channel: 'other' }]);
});

test('Legendary Elof Glyph II uses the official localized name and promo code', () => {
  const glyph = data.glyphs.find((item) => item.en === 'Legendary Elof Glyph II');
  assert.ok(glyph);
  assert.equal(glyph.name, '传奇 Elof 浮印 II');
  assert.equal(glyph.id, 'g-2bb31d4f1884');
  assert.equal(
    glyph.uniqueName,
    '/Lotus/Types/StoreItems/AvatarImages/AvatarImageLegendaryGlyphElof',
  );
  assert.deepEqual(glyph.ways, [{ tier: 'free', channel: 'exclusive', code: 'POTOOSAYSHI' }]);
  assert.ok(fs.existsSync(path.join(imageDir, `${glyph.id}.webp`)));
});

test('glyph images are WebP files', () => {
  const sample = data.glyphs.slice(0, 12);
  for (const glyph of sample) {
    const header = fs.readFileSync(path.join(imageDir, `${glyph.id}.webp`)).subarray(0, 12);
    assert.equal(header.subarray(0, 4).toString('ascii'), 'RIFF', glyph.id);
    assert.equal(header.subarray(8, 12).toString('ascii'), 'WEBP', glyph.id);
  }
});
