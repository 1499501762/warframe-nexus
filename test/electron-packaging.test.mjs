import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { prepareElectronRenderer } from '../scripts/build-electron-renderer.mjs';
import {
  DEFAULT_WORLDSTATE_DATA_SOURCE,
  prepareElectronWorldstateData,
} from '../scripts/build-electron-worldstate-data.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const packageJson = JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8'));

async function writeFile(root, relative, content = '') {
  const target = path.join(root, relative);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content, 'utf8');
}

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

test('Tesseract is a development dependency while browser OCR assets stay bundled', async () => {
  assert.equal(packageJson.dependencies['tesseract.js'], undefined);
  assert.ok(packageJson.devDependencies['tesseract.js']);
  for (const asset of ['tesseract.min.js', 'worker.min.js', 'tesseract-core-lstm.wasm.js']) {
    assert.equal(await exists(path.join(ROOT, 'public/assets/ocr', asset)), true, asset);
    assert.equal(await exists(path.join(ROOT, 'docs/assets/ocr', asset)), true, `docs/${asset}`);
  }
});

test('desktop staging keeps runtime files and removes web-only output', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'wfnexus-renderer-'));
  const source = path.join(fixture, 'docs');
  const out = path.join(fixture, 'electron-docs');
  try {
    await writeFile(source, 'index.html', [
      '<!doctype html>',
      '<head>',
      '  <meta name="wf-nexus-api" content="https://example.test">',
      '  <meta name="wf-ocr-base" content="./assets/ocr/">',
      '  <link rel="manifest" href="./manifest.json">',
      '</head>',
      '<script type="module" src="./js/app.js"></script>',
      '',
    ].join('\n'));
    await writeFile(source, 'js/app.js', 'console.log("app");');
    await writeFile(source, 'js/features.js', 'export const FEATURES = [];');
    await writeFile(source, 'js/pages/live.js', 'export function createLivePage() {}');
    await writeFile(source, 'data/arbitration.json', '{"meta":{"version":"a"}}');
    await writeFile(source, 'data/versions.json', '{"arbitration":"a"}');
    await writeFile(source, 'data/worldstate.json', '{"data":{}}');
    await writeFile(source, 'data/arbitration-schedule.csv', 'stamp,node');
    await writeFile(source, 'data/arbitration-nodes.json', '{}');
    await writeFile(source, 'data/arbitration-node-meta.json', '{}');
    await writeFile(source, 'data/build.json', '{}');
    await writeFile(source, 'assets/ocr/tesseract.min.js', '// ocr');
    await writeFile(source, 'assets/css/styles.css', 'body { color: red; }');
    await writeFile(source, 'manifest.json', '{}');
    await writeFile(source, 'sw.js', '// service worker');
    await writeFile(source, '.nojekyll');

    const result = await prepareElectronRenderer({
      sourceDir: source,
      outDir: out,
      log: () => {},
    });

    assert.equal(await exists(path.join(out, 'js/app.js')), true);
    assert.equal(await exists(path.join(out, 'js/pages')), false);
    assert.equal(await exists(path.join(out, 'js/features.js')), false);
    assert.equal(await exists(path.join(out, 'data/arbitration.json')), true);
    assert.equal(await exists(path.join(out, 'data/worldstate.json')), true);
    assert.equal(await exists(path.join(out, 'assets/ocr/tesseract.min.js')), true);
    assert.equal(await exists(path.join(out, 'assets/css/styles.css')), true);
    assert.equal(await exists(path.join(out, 'manifest.json')), false);
    assert.equal(await exists(path.join(out, 'sw.js')), false);
    assert.equal(await exists(path.join(out, '.nojekyll')), false);
    for (const removed of [
      'data/arbitration-schedule.csv',
      'data/arbitration-nodes.json',
      'data/arbitration-node-meta.json',
      'data/build.json',
    ]) {
      assert.equal(await exists(path.join(out, removed)), false, removed);
    }
    const html = await fs.readFile(path.join(out, 'index.html'), 'utf8');
    assert.doesNotMatch(html, /rel="manifest"/);
    assert.doesNotMatch(html, /wf-nexus-api/);
    assert.match(html, /js\/app\.js/);
    assert.equal(result.removedModuleEntries, 2);
    assert.equal(result.removedFiles.length, 7);
  } finally {
    await fs.rm(fixture, { recursive: true, force: true });
  }
});

test('desktop staging refuses to run before build:pages', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'wfnexus-renderer-missing-'));
  try {
    await assert.rejects(
      prepareElectronRenderer({
        sourceDir: path.join(fixture, 'missing-docs'),
        outDir: path.join(fixture, 'out'),
        log: () => {},
      }),
      /npm run build:pages/,
    );
  } finally {
    await fs.rm(fixture, { recursive: true, force: true });
  }
});

test('worldstate staging removes only non-English locale directories from a copy', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'wfnexus-worldstate-'));
  const source = path.join(fixture, 'source');
  const out = path.join(fixture, 'staged');
  try {
    await writeFile(source, 'package.json', JSON.stringify({ name: 'warframe-worldstate-data', version: '9.9.9' }));
    await writeFile(source, 'LICENSE', 'MIT');
    await writeFile(source, 'dist/exports.mjs', 'export default {};');
    await writeFile(source, 'dist/data/languages.json', '{}');
    await writeFile(source, 'dist/data/zh/languages.json', '{"zh":true}');
    await writeFile(source, 'dist/data/ru/languages.json', '{"ru":true}');
    await writeFile(source, 'dist/data/tr/languages.json', '{"tr":true}');
    await writeFile(source, 'dist/data/en-GB/languages.json', '{"en-GB":true}');

    const result = await prepareElectronWorldstateData({ sourceDir: source, outDir: out, log: () => {} });

    assert.deepEqual(result.removedLanguageDirs, ['ru', 'tr', 'zh']);
    assert.equal(await exists(path.join(out, 'dist/data/languages.json')), true);
    assert.equal(await exists(path.join(out, 'dist/data/en-GB/languages.json')), true);
    for (const locale of ['ru', 'tr', 'zh']) {
      assert.equal(await exists(path.join(out, 'dist/data', locale)), false, locale);
      assert.equal(await exists(path.join(source, 'dist/data', locale)), true, `source ${locale}`);
    }
    assert.equal(result.keptDataFiles, 1);
  } finally {
    await fs.rm(fixture, { recursive: true, force: true });
  }
});

test('trimmed worldstate data still imports and falls back to English', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'wfnexus-worldstate-real-'));
  try {
    const staged = path.join(fixture, 'worldstate-data');
    const result = await prepareElectronWorldstateData({
      sourceDir: DEFAULT_WORLDSTATE_DATA_SOURCE,
      outDir: staged,
      log: () => {},
    });
    assert.equal(result.removedLanguageDirs.length, 13);
    assert.ok(result.removedLanguageDirs.includes('zh'));
    assert.equal(result.keptDataFiles > 0, true);

    const imported = await import(`${pathToFileURL(path.join(staged, 'dist', 'exports.mjs')).href}?t=${Date.now()}`);
    const bundle = imported.default;
    assert.ok(bundle.en.languages);
    assert.ok(bundle.locales.includes('zh'));
    assert.strictEqual(bundle.de.languages, bundle.en.languages);
    assert.strictEqual(bundle.zh.languages, bundle.en.languages);
    assert.equal(Object.keys(bundle.en.languages).length > 0, true);
  } finally {
    await fs.rm(fixture, { recursive: true, force: true });
  }
});

test('electron-builder packages the staged renderer, trimmed worldstate data, and packaging-time exclusions', async () => {
  const builderConfig = await fs.readFile(path.join(ROOT, 'electron-builder.yml'), 'utf8');
  assert.match(builderConfig, /from: \.cache\/electron-docs/);
  assert.match(builderConfig, /to: docs/);
  assert.match(builderConfig, /from: \.cache\/electron-node-modules\/warframe-worldstate-data/);
  assert.match(builderConfig, /to: node_modules\/warframe-worldstate-data/);
  assert.match(builderConfig, /!node_modules\/warframe-worldstate-data\/\*\*/);
  assert.match(builderConfig, /electronLanguages:\s*\n\s+- zh-CN\s*\n\s+- en-US/);
  assert.doesNotMatch(builderConfig, /^\s+- docs\/\*\*\s*$/m);
  assert.match(packageJson.scripts['desktop:pack'], /desktop:prepare/);
  assert.match(packageJson.scripts['desktop:build'], /desktop:prepare/);
  assert.match(packageJson.scripts['desktop:prepare'], /build-electron-worldstate-data\.mjs/);
  assert.match(packageJson.scripts['desktop:pack'], /desktop:verify/);
  assert.match(packageJson.scripts['desktop:build'], /desktop:verify/);
  assert.match(packageJson.scripts['desktop:verify'], /verify-electron-package\.mjs/);
  assert.ok(packageJson.devDependencies['@electron/asar']);
});
