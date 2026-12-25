#!/usr/bin/env node
/**
 * Prepare the pruned renderer payload that is embedded in the Electron app.
 *
 * `npm run build:pages` still produces the complete GitHub Pages site. This
 * script copies it to a staging directory and removes browser-only files that
 * the desktop shell never reads:
 *
 * - source modules already bundled into `js/app.js`
 * - build-time input tables that are not used at runtime
 * - the web app manifest, service worker, and Jekyll marker
 *
 * The source `docs/` tree remains untouched so GitHub Pages keeps working.
 * `electron-builder.yml` maps this staging directory back to `docs/` inside
 * app.asar, which keeps Electron's renderer root unchanged.
 *
 * Usage:
 *   node scripts/build-electron-renderer.mjs [--source docs] [--out .cache/electron-docs]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const DEFAULT_RENDERER_SOURCE = path.join(ROOT, 'docs');
export const DEFAULT_RENDERER_OUT = path.join(ROOT, '.cache', 'electron-docs');

const REMOVED_FILES = [
  '.nojekyll',
  'manifest.json',
  'sw.js',
  'data/arbitration-schedule.csv',
  'data/arbitration-nodes.json',
  'data/arbitration-node-meta.json',
  'data/build.json',
];

async function removeUnusedRendererModules(outDir) {
  const jsDir = path.join(outDir, 'js');
  const entries = await fs.readdir(jsDir, { withFileTypes: true });
  await Promise.all(entries.map(async (entry) => {
    if (entry.name === 'app.js' && entry.isFile()) return;
    await fs.rm(path.join(jsDir, entry.name), { recursive: true, force: true });
  }));
}

async function stripDesktopUnusedHeadTags(indexPath) {
  const html = await fs.readFile(indexPath, 'utf8');
  const stripped = html
    .replace(/\s*<link\s+rel="manifest"[^>]*>/i, '')
    .replace(/\s*<meta\s+name="wf-nexus-api"[^>]*>/i, '');
  if (stripped === html) {
    throw new Error(`Desktop index is missing expected web-only tags: ${indexPath}`);
  }
  await fs.writeFile(indexPath, stripped, 'utf8');
}

async function assertRequiredRendererFiles(outDir) {
  for (const relative of ['index.html', 'js/app.js', 'data/arbitration.json', 'data/versions.json', 'assets/ocr/tesseract.min.js']) {
    const target = path.join(outDir, relative);
    await fs.access(target).catch(() => {
      throw new Error(`Desktop renderer is missing required file: ${target}`);
    });
  }
}

/**
 * Copy the built Pages site into a desktop-only staging directory.
 *
 * @param {{ sourceDir?: string, outDir?: string, log?: (message: string) => void }} options
 * @returns {Promise<{ sourceDir: string, outDir: string, removedFiles: string[], removedModuleEntries: number }>}
 */
export async function prepareElectronRenderer({
  sourceDir = DEFAULT_RENDERER_SOURCE,
  outDir = DEFAULT_RENDERER_OUT,
  log = console.log,
} = {}) {
  const source = path.resolve(sourceDir);
  const out = path.resolve(outDir);
  if (source === out || source.startsWith(`${out}${path.sep}`) || out.startsWith(`${source}${path.sep}`)) {
    throw new Error('Desktop renderer source and output must be separate directories');
  }
  await fs.access(path.join(source, 'index.html')).catch(() => {
    throw new Error(`Missing ${path.join(source, 'index.html')}. Run "npm run build:pages" first.`);
  });

  const beforeModules = new Set(await fs.readdir(path.join(source, 'js')));
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  await fs.cp(source, out, { recursive: true });

  await removeUnusedRendererModules(out);
  for (const relative of REMOVED_FILES) {
    await fs.rm(path.join(out, relative), { force: true });
  }
  await stripDesktopUnusedHeadTags(path.join(out, 'index.html'));
  await assertRequiredRendererFiles(out);

  const afterModules = new Set(await fs.readdir(path.join(out, 'js')));
  const removedModuleEntries = [...beforeModules].filter((name) => !afterModules.has(name)).length;
  log(`Prepared Electron renderer in ${out}`);
  log(`  removed ${REMOVED_FILES.length} web/build files and ${removedModuleEntries} unused JS entries`);

  return {
    sourceDir: source,
    outDir: out,
    removedFiles: [...REMOVED_FILES],
    removedModuleEntries,
  };
}

function parseArgs(argv) {
  const args = {
    source: DEFAULT_RENDERER_SOURCE,
    out: DEFAULT_RENDERER_OUT,
  };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--source') args.source = argv[++index];
    else if (argv[index] === '--out') args.out = argv[++index];
    else if (argv[index] === '--help' || argv[index] === '-h') {
      console.log('node scripts/build-electron-renderer.mjs [--source <docs>] [--out <dir>]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${argv[index]}`);
    }
  }
  return args;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const cliArgs = parseArgs(process.argv.slice(2));
  prepareElectronRenderer({ sourceDir: cliArgs.source, outDir: cliArgs.out }).catch((error) => {
    console.error('Electron renderer preparation failed:', error);
    process.exit(1);
  });
}
