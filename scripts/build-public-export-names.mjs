#!/usr/bin/env node
/**
 * Build the compact localized item-name supplement from the official Warframe
 * Public Export zh exports. The source files are the cached files produced by
 * the warframe-public-export skill, not the icon-only ExportManifest.json.
 *
 * Usage:
 *   node scripts/build-public-export-names.mjs [--source <dir>] [--out <path>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = {
  source: path.join(ROOT, '..', 'out', 'skill-cache', 'warframe-public-export'),
  out: path.join(ROOT, 'scripts', 'data', 'public-export.zh.json'),
};
for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i];
  if (arg === '--source') args.source = process.argv[++i];
  else if (arg === '--out') args.out = process.argv[++i];
  else if (arg === '--help' || arg === '-h') {
    console.log('node scripts/build-public-export-names.mjs [--source <dir>] [--out <path>]');
    process.exit(0);
  }
}

if (!fs.existsSync(args.source)) {
  console.error(`Public Export directory not found: ${args.source}`);
  console.error('Refresh the warframe-public-export cache first.');
  process.exit(1);
}

const zhFiles = fs.readdirSync(args.source)
  .filter((file) => /^Export.*_zh\.json$/.test(file))
  .sort();
if (!zhFiles.length) {
  console.error(`No Export*_zh.json files found in: ${args.source}`);
  process.exit(1);
}

const namesByUniqueName = new Map();
const recipeTargets = new Map();

function collect(value) {
  if (Array.isArray(value)) {
    for (const entry of value) collect(entry);
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (typeof value.uniqueName === 'string') {
    if (typeof value.name === 'string' && value.name.trim()) {
      namesByUniqueName.set(value.uniqueName, value.name.trim());
    }
    if (typeof value.resultType === 'string') {
      recipeTargets.set(value.uniqueName, value.resultType);
    }
  }
  for (const entry of Object.values(value)) collect(entry);
}

for (const file of zhFiles) {
  collect(JSON.parse(fs.readFileSync(path.join(args.source, file), 'utf8')));
}

function leafId(uniqueName) {
  const leaf = String(uniqueName).split('/').filter(Boolean).pop() || '';
  return leaf.replace(/[^A-Za-z0-9_']/g, '').toLowerCase();
}

function usableName(name) {
  return typeof name === 'string'
    && name.trim()
    && name.length <= 140
    && !/\[PH\]/i.test(name);
}

const names = {};
const nameConflicts = new Set();
for (const [uniqueName, name] of namesByUniqueName) {
  if (!uniqueName.startsWith('/Lotus/') || !usableName(name)) continue;
  const id = leafId(uniqueName);
  if (!id) continue;
  if (names[id] !== undefined && names[id] !== name) {
    nameConflicts.add(id);
    continue;
  }
  names[id] = name;
}
for (const id of nameConflicts) delete names[id];

const recipeBlueprints = {};
const recipeConflicts = new Set();
for (const [uniqueName, resultType] of recipeTargets) {
  if (!uniqueName.endsWith('Blueprint')) continue;
  const targetName = namesByUniqueName.get(resultType);
  if (!usableName(targetName)) continue;
  const id = leafId(uniqueName);
  if (!id) continue;
  const blueprintName = targetName.endsWith('蓝图') ? targetName : `${targetName} 蓝图`;
  if (recipeBlueprints[id] !== undefined && recipeBlueprints[id] !== blueprintName) {
    recipeConflicts.add(id);
    continue;
  }
  recipeBlueprints[id] = blueprintName;
}
for (const id of recipeConflicts) delete recipeBlueprints[id];

const output = {
  generatedAt: new Date().toISOString(),
  source: 'Warframe Public Export localized zh exports',
  sourceFiles: zhFiles.length,
  names,
  recipeBlueprints,
};

fs.mkdirSync(path.dirname(args.out), { recursive: true });
fs.writeFileSync(args.out, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
console.log(`Wrote ${args.out}`);
console.log(`  export files: ${zhFiles.length}`);
console.log(`  names: ${Object.keys(names).length}`);
console.log(`  recipe blueprints: ${Object.keys(recipeBlueprints).length}`);
console.log(`  dropped name conflicts: ${nameConflicts.size}`);
