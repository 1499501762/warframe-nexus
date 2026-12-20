import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { computeDataVersion } from '../scripts/terms-version.mjs';

test('committed versioned data files match their manifests', () => {
  const versions = JSON.parse(fs.readFileSync('public/data/versions.json', 'utf8'));
  const files = [
    ['terms.zh.json', 'terms'],
    ['arbitration.json', 'arbitration'],
    ['drops.json', 'drops'],
    ['steel-path-incursions.json', 'steelPath'],
    ['kim.json', 'kim'],
    ['palette.json', 'palette'],
  ];
  assert.deepEqual(Object.keys(versions).sort(), ['arbitration', 'drops', 'kim', 'palette', 'steelPath', 'terms']);
  for (const [dataName, versionKey] of files) {
    const data = JSON.parse(fs.readFileSync(`public/data/${dataName}`, 'utf8'));
    assert.equal(data.meta?.version, computeDataVersion(data), dataName);
    assert.equal(versions[versionKey], data.meta?.version, versionKey);
  }
  for (const legacyName of [
    'terms-version.json',
    'arbitration-version.json',
    'drops-version.json',
    'steel-path-version.json',
  ]) {
    assert.equal(fs.existsSync(`public/data/${legacyName}`), false, legacyName);
  }
});
