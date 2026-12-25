/**
 * Build-output optimizations shared by the Pages and Electron pipelines.
 *
 * These helpers only rewrite generated output. Source files under `public/`
 * remain readable and editable.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { transform } from 'lightningcss';
import sharp from 'sharp';

// The palette thumbnail is rendered at 3rem (48 CSS px) and the 512px source
// icon is far larger than any display case. 128px keeps headroom for high-DPI
// screens without carrying the 512px source pixels into the build output.
export const PALETTE_ICON_OUTPUT_PX = 128;

/**
 * Minify CSS while keeping the browser feature set intact.
 *
 * @param {string | Buffer} css
 * @param {string} filename
 * @returns {string}
 */
export function minifyCss(css, filename = 'styles.css') {
  const result = transform({
    filename,
    code: Buffer.isBuffer(css) ? css : Buffer.from(css),
    minify: true,
  });
  return Buffer.from(result.code).toString('utf8');
}

/**
 * @param {string} filePath
 * @returns {Promise<number>} bytes removed
 */
export async function minifyCssFile(filePath) {
  const css = await fs.readFile(filePath, 'utf8');
  const minified = minifyCss(css, path.basename(filePath));
  await fs.writeFile(filePath, minified, 'utf8');
  return Buffer.byteLength(css) - Buffer.byteLength(minified);
}

/**
 * @param {string} raw
 * @returns {string}
 */
export function compactJsonText(raw) {
  return JSON.stringify(JSON.parse(raw));
}

/**
 * Convert palette icon PNGs to WebP in a generated output tree. Source assets
 * and `public/data/palette.json` stay untouched; `build:pages` calls this only
 * after copying the site into its output directory.
 *
 * @param {string} outputDir generated site root
 * @param {number} targetPx
 * @returns {Promise<{ converted: number, bytesBefore: number, bytesAfter: number, targetPx: number }>}
 */
export async function convertPaletteIconsToWebp(outputDir, targetPx = PALETTE_ICON_OUTPUT_PX) {
  const dataPath = path.join(outputDir, 'data', 'palette.json');
  const iconDir = path.join(outputDir, 'assets', 'icons', 'palettes');
  const data = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  if (!Array.isArray(data.palettes)) throw new Error(`Invalid palette data: ${dataPath}`);

  const icons = [...new Set(data.palettes.map((palette) => palette.icon).filter(Boolean))];
  let converted = 0;
  let bytesBefore = 0;
  let bytesAfter = 0;

  for (const icon of icons) {
    if (icon.endsWith('.webp')) {
      await fs.access(path.join(iconDir, icon));
      continue;
    }
    if (!icon.endsWith('.png')) throw new Error(`Unsupported palette icon format: ${icon}`);
    const source = path.join(iconDir, icon);
    const outputName = `${path.parse(icon).name}.webp`;
    const target = path.join(iconDir, outputName);
    await sharp(source)
      .resize(targetPx, targetPx, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85, alphaQuality: 100, effort: 6 })
      .toFile(target);
    bytesBefore += (await fs.stat(source)).size;
    bytesAfter += (await fs.stat(target)).size;
    await fs.rm(source);
    for (const palette of data.palettes) {
      if (palette.icon === icon) palette.icon = outputName;
    }
    converted += 1;
  }

  const revision = crypto.createHash('sha256');
  for (const icon of [...new Set(data.palettes.map((palette) => palette.icon).filter(Boolean))].sort()) {
    revision.update(icon);
    revision.update(await fs.readFile(path.join(iconDir, icon)));
  }
  data.iconRevision = revision.digest('hex').slice(0, 16);
  data.meta = { ...(data.meta || {}), iconFormat: 'webp', iconWidth: targetPx };
  await fs.writeFile(dataPath, `${JSON.stringify(data)}\n`, 'utf8');
  return { converted, bytesBefore, bytesAfter, targetPx };
}

/**
 * Recursively minify every `.json` file below a generated output directory.
 *
 * @param {string} directory
 * @returns {Promise<{ files: number, bytesRemoved: number }>}
 */
export async function compactJsonTree(directory) {
  let files = 0;
  let bytesRemoved = 0;
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await compactJsonTree(target);
      files += nested.files;
      bytesRemoved += nested.bytesRemoved;
      continue;
    }
    if (!entry.isFile() || path.extname(entry.name).toLowerCase() !== '.json') continue;
    const raw = await fs.readFile(target, 'utf8');
    let compact;
    try {
      compact = compactJsonText(raw);
    } catch (error) {
      throw new Error(`Could not compact JSON output ${target}: ${error.message}`);
    }
    await fs.writeFile(target, compact, 'utf8');
    files += 1;
    bytesRemoved += Buffer.byteLength(raw) - Buffer.byteLength(compact);
  }
  return { files, bytesRemoved };
}
