import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  closestColors,
  filterPalettes,
  hexToRgb,
  normalizeHex,
  preparePaletteData,
  rankPalettes,
  readableTextColor,
  rgbSimilarity,
  similarityPercent,
} from '../public/js/palette.js';

const data = preparePaletteData(JSON.parse(fs.readFileSync('public/data/palette.json', 'utf8')));

test('bundled Palette data has localized names and complete color arrays', () => {
  assert.equal(data.meta.palettes, 89);
  assert.equal(data.meta.colors, 7961);
  assert.equal(data.meta.icons, 72);
  assert.equal(data.palettes.length, 89);
  assert.equal(data.palettes.filter((palette) => palette.isLegacy).length, 16);
  assert.ok(data.meta.version);
  assert.match(data.meta.textSource, /official localization/i);
  assert.match(data.meta.iconSource, /ee-assets-export/);
  assert.equal(data.palettes.find((palette) => palette.id === 'ColourPickerItem').name.zh, '经典');
  assert.equal(data.palettes.find((palette) => palette.id === 'ColourPickerEmberHeirloom').name.zh, 'Ember 传家宝');
  for (const palette of data.palettes) {
    assert.ok(palette.colors.length > 0, palette.id);
    assert.ok(palette.colors.every((hex) => /^#[0-9a-f]{6}$/.test(hex)), palette.id);
    assert.equal(palette.rgb.length, palette.colors.length, palette.id);
    const iconPath = `public/assets/icons/palettes/${palette.icon}`;
    assert.ok(fs.existsSync(iconPath), palette.icon);
    assert.equal(fs.readFileSync(iconPath).subarray(1, 4).toString('ascii'), 'PNG', palette.icon);
  }
});

test('palette hex validation and RGB conversion handle short and invalid input', () => {
  assert.equal(normalizeHex('#ABC'), '#aabbcc');
  assert.equal(normalizeHex('d7a546'), '#d7a546');
  assert.equal(normalizeHex('#12'), null);
  assert.equal(normalizeHex('#zzzzzz'), null);
  assert.deepEqual(hexToRgb('#d7a546'), [215, 165, 70]);
  assert.equal(hexToRgb('xyz'), null);
  assert.equal(readableTextColor('#000000'), '#ffffff');
  assert.equal(readableTextColor('#ffffff'), '#000000');
});

test('palette similarity ranks palettes and cross-palette swatches by the browse.wf formula', () => {
  assert.equal(rgbSimilarity([10, 20, 30], [10, 20, 30]), 1);
  assert.equal(rgbSimilarity([0, 0, 0], [255, 255, 255]), rgbSimilarity([255, 255, 255], [0, 0, 0]));
  assert.equal(similarityPercent(1), '100%');
  assert.equal(similarityPercent(0.876), '88%');

  const palette = data.palettes.find((entry) => entry.id === 'ColourPickerPrimeWarframesItemA');
  const target = palette.colors[12];
  const ranked = rankPalettes(data, target);
  assert.equal(ranked[0].similarity, 1);
  assert.equal(ranked[0].hex, target);
  assert.ok(ranked[0].palette.colors.includes(target));
  assert.ok(ranked.every((entry, index) => index === 0 || entry.similarity <= ranked[index - 1].similarity));

  const matches = closestColors(data, target, 8);
  assert.equal(matches.length, 8);
  assert.equal(matches[0].hex, target);
  assert.equal(matches[0].similarity, 1);
});

test('palette search covers English, Chinese, legacy filtering, and the legacy switch', () => {
  const ranked = rankPalettes(data, '#d7a546');
  const primes = filterPalettes(ranked, { query: 'prime', includeLegacy: false });
  assert.ok(primes.length > 0);
  assert.ok(primes.every(({ palette }) => !palette.isLegacy));
  assert.ok(primes.some(({ palette }) => palette.name.zh.includes('Prime')));
  assert.ok(filterPalettes(ranked, { query: '传家宝', includeLegacy: false }).length > 0);
  assert.ok(filterPalettes(ranked, { query: 'Twilight', includeLegacy: true }).length
    > filterPalettes(ranked, { query: 'Twilight', includeLegacy: false }).length);
  assert.equal(filterPalettes(ranked, { query: 'this palette does not exist' }).length, 0);
});
