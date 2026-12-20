#!/usr/bin/env node
/**
 * Recompute content versions and version manifests for the static data tables.
 *
 * Usage:
 *   node scripts/stamp-data-versions.mjs [dataDir]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { computeDataVersion } from './terms-version.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

async function stampJson(filePath, pretty = false) {
  const data = JSON.parse(await fs.readFile(filePath, 'utf8'));
  const version = computeDataVersion(data);
  if (data.meta?.version !== version) {
    data.meta = { ...(data.meta || {}), version };
    await fs.writeFile(
      filePath,
      `${JSON.stringify(data, null, pretty ? 2 : 0)}\n`,
      'utf8',
    );
  }
  return version;
}

export async function stampDataVersions(dataDir) {
  const versions = {};
  versions.terms = await stampJson(path.join(dataDir, 'terms.zh.json'), true);
  versions.drops = await stampJson(path.join(dataDir, 'drops.json'));
  versions.steelPath = await stampJson(path.join(dataDir, 'steel-path-incursions.json'));
  versions.kim = await stampJson(path.join(dataDir, 'kim.json'));
  versions.palette = await stampJson(path.join(dataDir, 'palette.json'));

  const schedule = await fs.readFile(
    path.join(dataDir, 'arbitration-schedule.csv'),
    'utf8',
  );
  const nodes = JSON.parse(
    await fs.readFile(path.join(dataDir, 'arbitration-nodes.json'), 'utf8'),
  );
  const nodeMeta = JSON.parse(
    await fs.readFile(path.join(dataDir, 'arbitration-node-meta.json'), 'utf8'),
  );
  const arbitration = { meta: {}, schedule, nodes, nodeMeta };
  arbitration.meta.version = computeDataVersion(arbitration);
  await fs.writeFile(
    path.join(dataDir, 'arbitration.json'),
    `${JSON.stringify(arbitration)}\n`,
    'utf8',
  );
  versions.arbitration = arbitration.meta.version;
  await fs.writeFile(
    path.join(dataDir, 'versions.json'),
    `${JSON.stringify(versions, null, 2)}\n`,
    'utf8',
  );
  for (const legacyName of [
    'terms-version.json',
    'drops-version.json',
    'steel-path-version.json',
    'arbitration-version.json',
  ]) {
    await fs.rm(path.join(dataDir, legacyName), { force: true });
  }
  return versions;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dataDir = path.resolve(process.argv[2] || path.join(ROOT, 'public', 'data'));
  stampDataVersions(dataDir).then((versions) => {
    console.log(`Stamped data versions in ${dataDir}`);
    console.log(`  terms=${versions.terms} drops=${versions.drops} steel-path=${versions.steelPath} arbitration=${versions.arbitration} kim=${versions.kim} palette=${versions.palette}`);
  }).catch((error) => {
    console.error('Could not stamp data versions:', error);
    process.exitCode = 1;
  });
}
