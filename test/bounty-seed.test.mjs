import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeBountyJobs,
  HEX_ALLY_AGENTS,
  normaliseChallengeName,
} from '../public/js/bounty-seed.js';
import { attachSyndicateSeeds } from '../src/official.mjs';
import { BOUNTY_MANIFESTS } from '../public/js/bounty-data.js';

const seed = 32367;
const faction = 'FC_CORPUS';

test('normalises bounty challenge names like the game', () => {
  assert.equal(
    normaliseChallengeName('/Lotus/Types/Challenges/Vania/VaniaDestroyPropsEasy'),
    'VaniaDestroyProps',
  );
  assert.equal(
    normaliseChallengeName('/Lotus/Types/Challenges/Zariman/ZarimanKillCorpusHardChallenge'),
    'ZarimanKillCorpus',
  );
  assert.equal(
    normaliseChallengeName('/Lotus/Types/Challenges/Vania/VaniaSafeCracker'),
    'VaniaSafeCracker',
  );
});

test('preserves the official SyndicateMissions seed during parsing', () => {
  const data = {
    syndicateMissions: [
      { id: '1797175986607HexSyndicate', jobs: [] },
      { id: '1797175986607ZarimanSyndicate', jobs: [] },
    ],
  };
  attachSyndicateSeeds({
    SyndicateMissions: [
      { Tag: 'HexSyndicate', Seed: 32367 },
      { Tag: 'ZarimanSyndicate', Seed: 32367 },
    ],
  }, data);
  assert.equal(data.syndicateMissions[0].seed, 32367);
  assert.equal(data.syndicateMissions[1].seed, 32367);
});

test('reproduces the Zariman bounty cycle from seed 32367', () => {
  const bounties = computeBountyJobs(
    BOUNTY_MANIFESTS.ZarimanSyndicate,
    seed,
    { faction },
  );
  assert.deepEqual(bounties, [
    {
      node: 'SolNode231',
      challenge: '/Lotus/Types/Challenges/Zariman/ZarimanExterminateFastCompleteChallenge',
    },
    {
      node: 'SolNode233',
      challenge: '/Lotus/Types/Challenges/Zariman/ZarimanAssassinateUseAllTurretsChallenge',
    },
    {
      node: 'SolNode232',
      challenge: '/Lotus/Types/Challenges/Zariman/ZarimanDefeatVoidAngelChallenge',
    },
    {
      node: 'SolNode230',
      challenge: '/Lotus/Types/Challenges/Zariman/ZarimanKillCorpusHardChallenge',
    },
    {
      node: 'SolNode235',
      challenge: '/Lotus/Types/Challenges/Zariman/ZarimanExterminateNoPowersChallenge',
    },
  ]);
});

test('reproduces the Cavia bounty cycle from seed 32367', () => {
  const bounties = computeBountyJobs(
    BOUNTY_MANIFESTS.EntratiLabSyndicate,
    seed,
    { faction },
  );
  assert.deepEqual(bounties, [
    {
      node: 'SolNode716',
      challenge: '/Lotus/Types/Challenges/EntratiLab/EntratiLabDefeatDoppelgangerChallenge',
    },
    {
      node: 'SolNode715',
      challenge: '/Lotus/Types/Challenges/EntratiLab/EntratiLabKillVoidRigEasyChallenge',
    },
    {
      node: 'SolNode721',
      challenge: '/Lotus/Types/Challenges/EntratiLab/EntratiLabKillMurmurChallenge',
    },
    {
      node: 'SolNode718',
      challenge: '/Lotus/Types/Challenges/EntratiLab/EntratiLabSummonNecramechChallenge',
    },
    {
      node: 'SolNode717',
      challenge: '/Lotus/Types/Challenges/EntratiLab/EntratiLabKillFlyingMurmurChallenge',
    },
  ]);
});

test('reproduces the Hex bounty cycle from seed 32367', () => {
  const bounties = computeBountyJobs(
    BOUNTY_MANIFESTS.HexSyndicate,
    seed,
    { agents: HEX_ALLY_AGENTS, faction },
  );
  assert.deepEqual(bounties, [
    {
      node: 'SolNode856',
      challenge: '/Lotus/Types/Challenges/Vania/VaniaDestroyPropsEasy',
      ally: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/AoiAllyAgent',
    },
    {
      node: 'SolNode851',
      challenge: '/Lotus/Types/Challenges/Vania/VaniaDestroyBackpacksEasy',
      ally: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/ArthurAllyAgent',
    },
    {
      node: 'SolNode858',
      challenge: '/Lotus/Types/Challenges/Vania/VaniaHighKillNormal',
      ally: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/EleanorAllyAgent',
    },
    {
      node: 'SolNode852',
      challenge: '/Lotus/Types/Challenges/Vania/VaniaSafeCracker',
      ally: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/AmirAllyAgent',
    },
    {
      node: 'SolNode854',
      challenge: '/Lotus/Types/Challenges/Vania/VaniaExplodingInfested',
      ally: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/LettieAllyAgent',
    },
    {
      node: 'SolNode850',
      challenge: '/Lotus/Types/Challenges/Vania/VaniaDestroySpeakersVeryHard',
      ally: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/QuincyAllyAgent',
    },
    {
      node: 'SolNode852',
      challenge: '/Lotus/Types/Challenges/Vania/Lich/LichVaniaDestroyProps',
    },
  ]);
});
