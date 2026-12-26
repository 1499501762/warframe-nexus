#!/usr/bin/env node
/**
 * Validate the contents of the packaged Electron app after electron-builder has
 * produced `dist-electron/win-unpacked`.
 *
 * This guards the build-time trimming rules so a future config or dependency
 * change cannot silently bring back the full renderer, Chromium locale set,
 * worldstate language data, or the Tesseract npm dependency tree.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const asar = require('@electron/asar');
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const TESSERACT_CLOSURE = [
  'tesseract.js',
  'tesseract.js-core',
  'bmp-js',
  'idb-keyval',
  'is-url',
  'node-fetch',
  'opencollective-postinstall',
  'regenerator-runtime',
  'wasm-feature-detect',
  'zlibjs',
  'tr46',
  'webidl-conversions',
  'whatwg-url',
];
const REMOVED_DOCS_FILES = [
  '/docs/sw.js',
  '/docs/manifest.json',
  '/docs/data/arbitration-schedule.csv',
  '/docs/data/arbitration-nodes.json',
  '/docs/data/arbitration-node-meta.json',
  '/docs/data/build.json',
];
const REQUIRED_FILES = [
  '/src/weekly-vault.mjs',
  '/docs/index.html',
  '/docs/js/app.js',
  '/docs/data/worldstate.json',
  '/docs/data/worldstate-cn.json',
  '/docs/data/palette.json',
  '/docs/data/versions.json',
  '/docs/assets/ocr/tesseract.min.js',
  '/docs/assets/ocr/worker.min.js',
  '/docs/assets/ocr/tesseract-core-lstm.wasm.js',
  '/docs/assets/ocr/lang/chi_sim.traineddata.gz',
  '/docs/assets/ocr/lang/eng.traineddata.gz',
  '/node_modules/warframe-worldstate-data/package.json',
  '/node_modules/warframe-worldstate-data/dist/exports.mjs',
];
const REQUIRED_WORLDSTATE_DATA = ['languages.json', 'solNodes.json', 'sortieData.json', 'steelPath.json'];

export async function verifyElectronPackage(appDir = path.join(ROOT, 'dist-electron', 'win-unpacked')) {
  const appRoot = path.resolve(appDir);
  const asarPath = path.join(appRoot, 'resources', 'app.asar');
  await fs.access(asarPath).catch(() => {
    throw new Error(`Missing ${asarPath}. Run "npm run desktop:pack" first.`);
  });

  const entries = asar.listPackage(asarPath).map((entry) => entry.replaceAll('\\', '/'));
  const failures = [];
  const check = (condition, message) => {
    if (!condition) failures.push(message);
  };

  for (const required of REQUIRED_FILES) check(entries.includes(required), `missing required entry ${required}`);
  for (const removed of REMOVED_DOCS_FILES) check(!entries.includes(removed), `browser-only file is still packaged: ${removed}`);
  for (const moduleName of TESSERACT_CLOSURE) {
    check(
      !entries.some((entry) => entry.startsWith(`/node_modules/${moduleName}/`)),
      `Tesseract dependency is still packaged: node_modules/${moduleName}`,
    );
  }

  const docsJs = entries.filter((entry) => entry.startsWith('/docs/js/'));
  check(docsJs.length === 1 && docsJs[0] === '/docs/js/app.js', `unexpected docs JS entries: ${docsJs.join(', ')}`);
  const paletteIcons = entries.filter((entry) => entry.startsWith('/docs/assets/icons/palettes/'));
  check(paletteIcons.every((entry) => entry.endsWith('.webp')), 'palette icon output still contains non-WebP files');
  check(paletteIcons.length > 0, 'palette icon output is empty');

  const worldstateDataPrefix = '/node_modules/warframe-worldstate-data/dist/data/';
  const worldstateLanguageDirs = [...new Set(entries
    .filter((entry) => entry.startsWith(worldstateDataPrefix))
    .map((entry) => entry.slice(worldstateDataPrefix.length).split('/')[0])
    .filter((segment) => segment && !segment.endsWith('.json') && !segment.endsWith('.html')))];
  check(worldstateLanguageDirs.length === 0, `worldstate language directories are still packaged: ${worldstateLanguageDirs.join(', ')}`);
  for (const file of REQUIRED_WORLDSTATE_DATA) {
    check(entries.includes(`${worldstateDataPrefix}${file}`), `missing English worldstate data: ${file}`);
  }

  let localePaks = [];
  try {
    localePaks = (await fs.readdir(path.join(appRoot, 'locales')))
      .filter((name) => name.endsWith('.pak'))
      .sort();
  } catch {
    failures.push('missing locales directory');
  }
  const expectedLocales = ['en-US.pak', 'zh-CN.pak'];
  check(
    localePaks.length === expectedLocales.length && localePaks.every((name, index) => name === expectedLocales[index]),
    `unexpected Electron locale packs: ${localePaks.join(', ')}`,
  );

  const stat = await fs.stat(asarPath);
  const report = {
    appDir: appRoot,
    appAsarMiB: Number((stat.size / 1048576).toFixed(2)),
    docsJsEntries: docsJs,
    paletteWebpIcons: paletteIcons.length,
    worldstateLanguageDirs,
    tesseractModulesPresent: TESSERACT_CLOSURE.filter((name) => entries.some((entry) => entry.startsWith(`/node_modules/${name}/`))),
    electronLocalePacks: localePaks,
    failures,
  };
  if (failures.length) {
    const error = new Error(`Electron package verification failed:\n- ${failures.join('\n- ')}`);
    error.report = report;
    throw error;
  }
  return report;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  verifyElectronPackage(process.argv[2] ? path.resolve(process.argv[2]) : undefined)
    .then((report) => console.log(JSON.stringify(report, null, 2)))
    .catch((error) => {
      console.error(error.message);
      if (error.report) console.error(JSON.stringify(error.report, null, 2));
      process.exit(1);
    });
}
