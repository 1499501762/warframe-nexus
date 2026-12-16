import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const data = JSON.parse(fs.readFileSync('public/data/steel-path-incursions.json', 'utf8'));
const terms = JSON.parse(fs.readFileSync('public/data/terms.zh.json', 'utf8'));

test('Steel Path incursions cover the full generated date range', () => {
  const keys = Object.keys(data.days).map(Number).sort((a, b) => a - b);
  assert.equal(keys.length, 3309);
  assert.equal(new Date(keys[0] * 1000).toISOString().slice(0, 10), '2026-12-10');
  assert.equal(new Date(keys.at(-1) * 1000).toISOString().slice(0, 10), '2035-12-31');
  for (const [key, nodes] of Object.entries(data.days)) {
    assert.equal(nodes.length, 7, key);
    assert.equal(new Set(nodes).size, 7, key);
    for (const node of nodes) assert.ok(data.nodes[node], `${key}: ${node}`);
  }
});

test('Steel Path incursions include the Tau daily node', () => {
  const key = String(Date.UTC(2026, 11, 15) / 1000);
  assert.equal(data.days[key].at(-1), 'TauNode125');
  for (const id of [
    'TauNode102', 'TauNode104', 'TauNode112', 'TauNode124', 'TauNode113', 'TauNode122',
    'TauNode125', 'TauNode120', 'TauNode121', 'TauNode123', 'TauNode103', 'TauNode105',
    'TauNode151', 'TauNode152', 'TauNode153', 'TauNode154', 'TauNode155', 'TauNode156',
  ]) {
    assert.ok(data.nodes[id], id);
  }
});

test('Tau Steel Path nodes have official Chinese names', () => {
  const expected = {
    'lastbloom lounge': '终绽休息室',
    'elder rustgarden': '长者锈园',
    'manifold 90-bf': '万生巢 90-BF',
    olivine: '橄榄石',
    ooid: '卵石',
    garnet: '石榴石',
    silica: '硅石',
    coral: '珊瑚石',
    basalt: '玄武岩',
  };
  for (const [name, chinese] of Object.entries(expected)) {
    assert.equal(terms.nodes[name], chinese, name);
  }
  assert.equal(terms.regions.Fornax, '熔城');
  assert.equal(terms.regions.Perita, '佩里塔');
});
