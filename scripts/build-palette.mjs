#!/usr/bin/env node
/**
 * Build the bundled palette dataset and icon assets from the cached browse.wf
 * ExportFlavour export, the official Warframe localization TSV, and icons
 * extracted from the local game cache by ee-assets-export.
 *
 * Usage:
 *   node scripts/build-palette.mjs [--source <dir>] [--tsv <path>] [--icons-source <dir>] [--out <path>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stampDataVersions } from './stamp-data-versions.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = {
  source: path.join(ROOT, '..', 'out', 'skill-cache', 'palette'),
  tsv: path.join(ROOT, '..', 'out', 'skill-cache', 'ee-localization', 'Warframe_zh_en.tsv'),
  iconsSource: path.join(ROOT, '..', 'out', 'skill-cache', 'ee-assets-export', 'palette-icons', 'Lotus', 'Interface', 'Icons', 'StoreIcons', 'Palettes'),
  out: path.join(ROOT, 'public', 'data', 'palette.json'),
};
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i] === '--source') args.source = process.argv[++i];
  else if (process.argv[i] === '--tsv') args.tsv = process.argv[++i];
  else if (process.argv[i] === '--icons-source') args.iconsSource = process.argv[++i];
  else if (process.argv[i] === '--out') args.out = process.argv[++i];
  else if (process.argv[i] === '--help' || process.argv[i] === '-h') {
    console.log('node scripts/build-palette.mjs [--source <dir>] [--tsv <path>] [--icons-source <dir>] [--out <path>]');
    process.exit(0);
  }
}

const flavourPath = path.join(args.source, 'ExportFlavour.json');
for (const [label, file] of [
  ['Palette ExportFlavour.json', flavourPath],
  ['Official localization TSV', args.tsv],
  ['ee-assets-export palette icons', args.iconsSource],
]) {
  if (!fs.existsSync(file)) {
    console.error(`${label} not found: ${file}`);
    process.exit(1);
  }
}

function parseOfficialLocalization(file) {
  const rows = new Map();
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) continue;
    const tab = line.indexOf('\t');
    if (tab < 0) continue;
    const tab2 = line.indexOf('\t', tab + 1);
    if (tab2 < 0) continue;
    rows.set(line.slice(0, tab), {
      en: line.slice(tab + 1, tab2),
      zh: line.slice(tab2 + 1),
    });
  }
  return rows;
}

function localizedText(rows, tag) {
  const row = rows.get(tag);
  if (!row) return null;
  const en = String(row.en || '').replace(/\\n/g, '\n');
  const zh = String(row.zh || '').replace(/\\n/g, '\n');
  if (!en && !zh) return null;
  return { en: en || zh, zh: zh || en };
}

function paletteHex(value) {
  const hex = String(value || '').slice(-6).toLowerCase();
  if (!/^[0-9a-f]{6}$/.test(hex)) throw new Error(`Invalid palette colour: ${value}`);
  return `#${hex}`;
}

const official = parseOfficialLocalization(args.tsv);
const flavours = JSON.parse(fs.readFileSync(flavourPath, 'utf8'));
const palettes = [];
const usedIcons = new Set();
let colourCount = 0;

for (const [uniqueName, flavour] of Object.entries(flavours)) {
  if (!Array.isArray(flavour.hexColours) || !flavour.hexColours.length) continue;
  const baseId = uniqueName.split('/').pop();
  const name = localizedText(official, flavour.name) || { en: baseId, zh: baseId };
  const description = localizedText(official, flavour.description);
  const iconFile = path.basename(flavour.icon || '');
  if (!iconFile || !fs.existsSync(path.join(args.iconsSource, iconFile))) {
    console.error(`Missing ee-assets-export palette icon for ${baseId}: ${iconFile || '(empty)'}`);
    process.exit(1);
  }
  usedIcons.add(iconFile);
  const makeEntry = (id, isLegacy, colours) => {
    const colors = colours.map((colour) => paletteHex(colour.value));
    colourCount += colors.length;
    return {
      id,
      baseId,
      isLegacy,
      name,
      icon: iconFile,
      ...(description ? { description } : {}),
      colors,
    };
  };
  palettes.push(makeEntry(baseId, false, flavour.hexColours));
  if (Array.isArray(flavour.legacyColours) && flavour.legacyColours.length) {
    palettes.push(makeEntry(`${baseId}:legacy`, true, flavour.legacyColours));
  }
}

palettes.sort((a, b) => a.name.en.localeCompare(b.name.en, 'en', { numeric: true })
  || Number(a.isLegacy) - Number(b.isLegacy));

const iconsOut = path.join(ROOT, 'public', 'assets', 'icons', 'palettes');
fs.rmSync(iconsOut, { recursive: true, force: true });
fs.mkdirSync(iconsOut, { recursive: true });
let iconBytes = 0;
for (const file of [...usedIcons].sort()) {
  const target = path.join(iconsOut, file);
  fs.copyFileSync(path.join(args.iconsSource, file), target);
  iconBytes += fs.statSync(target).size;
}

const output = {
  meta: {
    generatedAt: new Date().toISOString(),
    source: 'https://browse.wf/warframe-public-export-plus/ExportFlavour.json',
    textSource: 'Warframe official localization TSV (ee-localization)',
    iconSource: 'Warframe game cache via ee-assets-export',
    languages: ['en', 'zh'],
    palettes: palettes.length,
    colors: colourCount,
    icons: usedIcons.size,
  },
  palettes,
};

fs.mkdirSync(path.dirname(args.out), { recursive: true });
fs.writeFileSync(args.out, `${JSON.stringify(output)}\n`, 'utf8');
await stampDataVersions(path.dirname(args.out));
console.log(`Wrote ${args.out}`);
console.log(`  palettes: ${palettes.length} (${palettes.filter((p) => p.isLegacy).length} legacy)`);
console.log(`  colors: ${colourCount}`);
console.log(`  icons: ${usedIcons.size} (${(iconBytes / 1024 / 1024).toFixed(2)} MiB)`);
console.log(`  size: ${(fs.statSync(args.out).size / 1024).toFixed(1)} KiB`);
