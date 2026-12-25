import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { compactJsonText, convertPaletteIconsToWebp, minifyCss } from '../scripts/optimize-web-output.mjs';

test('CSS output minification shrinks source while preserving modern rules', () => {
  const source = `
    /* keep behavior, drop whitespace */
    :root { --accent: #0d6e72; }
    @container (max-width: 17rem) {
      .card { color: color-mix(in srgb, var(--accent) 60%, white); padding: 0 1rem; }
    }
  `;
  const output = minifyCss(source);
  assert.ok(output.length < source.length);
  assert.match(output, /@container/);
  assert.match(output, /color-mix/);
  assert.match(output, /--accent:#0d6e72/);
});

test('JSON output compaction preserves parsed values', () => {
  const value = { meta: { version: 'abc' }, data: [{ label: '中文', count: 2 }] };
  const source = JSON.stringify(value, null, 2);
  const output = compactJsonText(source);
  assert.ok(output.length < source.length);
  assert.deepEqual(JSON.parse(output), value);
  assert.equal(output.includes('\n'), false);
});

test('palette icon conversion runs on the output tree and rewrites generated data', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'wfnexus-palette-output-'));
  try {
    const iconDir = path.join(fixture, 'assets', 'icons', 'palettes');
    await fs.mkdir(iconDir, { recursive: true });
    await fs.mkdir(path.join(fixture, 'data'), { recursive: true });
    await sharp({
      create: { width: 256, height: 256, channels: 4, background: { r: 20, g: 100, b: 150, alpha: 1 } },
    }).png().toFile(path.join(iconDir, 'Sample.png'));
    await fs.writeFile(path.join(fixture, 'data', 'palette.json'), JSON.stringify({
      meta: { palettes: 2 },
      palettes: [{ id: 'a', icon: 'Sample.png' }, { id: 'b', icon: 'Sample.png' }],
    }));

    const result = await convertPaletteIconsToWebp(fixture);

    assert.equal(result.converted, 1);
    assert.equal(result.targetPx, 128);
    assert.equal((await fs.readdir(iconDir)).join(','), 'Sample.webp');
    const metadata = await sharp(await fs.readFile(path.join(iconDir, 'Sample.webp'))).metadata();
    assert.equal(metadata.width, 128);
    assert.equal(metadata.height, 128);
    const data = JSON.parse(await fs.readFile(path.join(fixture, 'data', 'palette.json'), 'utf8'));
    assert.deepEqual(data.palettes.map((palette) => palette.icon), ['Sample.webp', 'Sample.webp']);
    assert.equal(data.meta.iconFormat, 'webp');
    assert.equal(data.meta.iconWidth, 128);
    assert.match(data.iconRevision, /^[0-9a-f]{16}$/);
  } finally {
    await fs.rm(fixture, { recursive: true, force: true });
  }
});
