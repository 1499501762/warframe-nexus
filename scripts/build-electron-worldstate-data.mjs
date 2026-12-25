#!/usr/bin/env node
/**
 * Stage an Electron-only copy of `warframe-worldstate-data` without its
 * non-English locale directories.
 *
 * The project always parses the official feed in English and applies Chinese
 * localization afterwards from `terms.zh.json`. The upstream package, however,
 * eagerly loads its locale data and ships all language directories. This
 * script copies the package into a build cache, removes the non-English locale
 * directories from that copy, and leaves `node_modules` untouched. The Electron
 * builder then packages this staged package instead of the original.
 *
 * Usage:
 *   node scripts/build-electron-worldstate-data.mjs [--source <dir>] [--out <dir>]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const PACKAGE_NAME = 'warframe-worldstate-data';
export const DEFAULT_WORLDSTATE_DATA_SOURCE = path.join(ROOT, 'node_modules', PACKAGE_NAME);
export const DEFAULT_WORLDSTATE_DATA_OUT = path.join(ROOT, '.cache', 'electron-node-modules', PACKAGE_NAME);

export function isEnglishLocaleDirectory(name) {
  return /^en(?:[-_]|$)/i.test(name);
}

/**
 * Copy the package without its non-English language directories.
 *
 * @param {{ sourceDir?: string, outDir?: string, log?: (message: string) => void }} options
 * @returns {Promise<{ sourceDir: string, outDir: string, removedLanguageDirs: string[], keptDataFiles: number, version: string }>}
 */
export async function prepareElectronWorldstateData({
  sourceDir = DEFAULT_WORLDSTATE_DATA_SOURCE,
  outDir = DEFAULT_WORLDSTATE_DATA_OUT,
  log = console.log,
} = {}) {
  const source = path.resolve(sourceDir);
  const out = path.resolve(outDir);
  if (source === out || source.startsWith(`${out}${path.sep}`) || out.startsWith(`${source}${path.sep}`)) {
    throw new Error('Worldstate data source and output must be separate directories');
  }

  const sourcePackagePath = path.join(source, 'package.json');
  const packageJson = JSON.parse(await fs.readFile(sourcePackagePath, 'utf8').catch(() => {
    throw new Error(`Missing ${sourcePackagePath}. Install dependencies with "npm ci" first.`);
  }));
  if (packageJson.name !== PACKAGE_NAME) {
    throw new Error(`Expected ${PACKAGE_NAME} in ${source}, found ${packageJson.name}`);
  }
  const sourceDataDir = path.join(source, 'dist', 'data');
  await fs.access(sourceDataDir).catch(() => {
    throw new Error(`Missing upstream data directory: ${sourceDataDir}`);
  });

  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  await fs.cp(path.join(source, 'dist'), path.join(out, 'dist'), { recursive: true });
  await fs.copyFile(sourcePackagePath, path.join(out, 'package.json'));
  await fs.copyFile(path.join(source, 'LICENSE'), path.join(out, 'LICENSE'));

  const outDataDir = path.join(out, 'dist', 'data');
  const entries = await fs.readdir(outDataDir, { withFileTypes: true });
  const removedLanguageDirs = entries
    .filter((entry) => entry.isDirectory() && !isEnglishLocaleDirectory(entry.name))
    .map((entry) => entry.name)
    .sort();
  for (const locale of removedLanguageDirs) {
    await fs.rm(path.join(outDataDir, locale), { recursive: true, force: true });
  }

  const keptDataFiles = (await fs.readdir(outDataDir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .length;
  if (keptDataFiles === 0) {
    throw new Error(`No top-level English worldstate data files were staged in ${outDataDir}`);
  }
  for (const required of ['exports.mjs', 'data/languages.json']) {
    await fs.access(path.join(out, 'dist', required)).catch(() => {
      throw new Error(`Staged worldstate data is missing dist/${required}`);
    });
  }

  log(`Prepared Electron worldstate-data in ${out}`);
  log(`  version ${packageJson.version}; removed ${removedLanguageDirs.length} non-English locale directories (${removedLanguageDirs.join(', ') || 'none'})`);
  log(`  kept ${keptDataFiles} top-level English data files`);

  return {
    sourceDir: source,
    outDir: out,
    removedLanguageDirs,
    keptDataFiles,
    version: packageJson.version,
  };
}

function parseArgs(argv) {
  const args = {
    source: DEFAULT_WORLDSTATE_DATA_SOURCE,
    out: DEFAULT_WORLDSTATE_DATA_OUT,
  };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--source') args.source = argv[++index];
    else if (argv[index] === '--out') args.out = argv[++index];
    else if (argv[index] === '--help' || argv[index] === '-h') {
      console.log('node scripts/build-electron-worldstate-data.mjs [--source <dir>] [--out <dir>]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${argv[index]}`);
    }
  }
  return args;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const cliArgs = parseArgs(process.argv.slice(2));
  prepareElectronWorldstateData({ sourceDir: cliArgs.source, outDir: cliArgs.out }).catch((error) => {
    console.error('Electron worldstate-data preparation failed:', error);
    process.exit(1);
  });
}
