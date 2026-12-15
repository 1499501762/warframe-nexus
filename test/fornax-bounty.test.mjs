import assert from 'node:assert/strict';
import test from 'node:test';
import { computeBountyJobs } from '../public/js/bounty-seed.js';
import {
  TAU_FORNAX_CHALLENGES,
  TAU_FORNAX_LEVELS,
  TAU_FORNAX_MANIFESTS,
  TAU_FORNAX_NODES,
} from '../public/js/fornax-bounty-data.js';

test('Tau Fornax generates four bounty tiers for each hub', () => {
  for (const [key, manifest] of Object.entries(TAU_FORNAX_MANIFESTS)) {
    assert.equal(manifest.ChallengeMissionDifficultyTiers.length, 4, key);
    assert.equal(TAU_FORNAX_LEVELS[key].length, 4, key);
    const jobs = computeBountyJobs(manifest, 10433);
    assert.equal(jobs.length, 4, key);
    for (const [index, job] of jobs.entries()) {
      assert.ok(TAU_FORNAX_NODES[job.node], `${key} ${job.node}`);
      assert.ok(TAU_FORNAX_CHALLENGES[job.challenge], `${key} ${job.challenge}`);
      assert.equal(TAU_FORNAX_LEVELS[key][index].length, 2, `${key} ${index}`);
    }
  }
});

test('Tau Fornax data covers all three hubs and twelve mission nodes', () => {
  assert.equal(Object.keys(TAU_FORNAX_MANIFESTS).length, 3);
  assert.equal(Object.keys(TAU_FORNAX_NODES).length, 12);
  assert.match(
    TAU_FORNAX_CHALLENGES['/Lotus/Types/Challenges/Tau/TauKillEximusChallenge'].zhDescription,
    /卓越者/,
  );
});
