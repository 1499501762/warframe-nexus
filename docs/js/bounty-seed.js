/**
 * Deterministic Zariman / Cavia / Hex bounty generator.
 *
 * This mirrors the bounty-cycle algorithm used by browse.wf's oracle:
 * the official worldstate exposes a Seed, and the job manifests contain the
 * node/challenge pools. The original implementation is based on
 * GenerateChallengeMissions in Warframe's SyndicateMissionGenerator.lua.
 */

const MASK_64 = (1n << 64n) - 1n;
const SEED_MULTIPLIER = 0x5851F42D4C957F2Dn;
const SEED_INCREMENT = 0x14057B7EF767814Fn;
const HIGH_MASK = 0x3FFFFFFFn;

export const HEX_ALLY_AGENTS = [
  '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/AmirAllyAgent',
  '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/AoiAllyAgent',
  '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/ArthurAllyAgent',
  '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/EleanorAllyAgent',
  '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/LettieAllyAgent',
  '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/QuincyAllyAgent',
];

const NODE_EXCLUDED_AGENT = {
  SolNode856: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/ArthurAllyAgent',
  SolNode852: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/LettieAllyAgent',
  SolNode851: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/AmirAllyAgent',
  SolNode850: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/EleanorAllyAgent',
  SolNode853: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/AoiAllyAgent',
  SolNode854: '/Lotus/Types/Gameplay/1999Wf/ProtoframeAllies/QuincyAllyAgent',
};

class SeedRandom {
  constructor(seed) {
    this.seed = BigInt(seed) & MASK_64;
  }

  int(min, max) {
    const diff = max - min;
    if (diff !== 0) {
      this.seed = (SEED_MULTIPLIER * this.seed + SEED_INCREMENT) & MASK_64;
      const high = Number((this.seed >> 32n) & HIGH_MASK);
      min += high % (diff + 1);
    }
    return min;
  }
}

function shuffle(values, random) {
  for (let size = values.length; size >= 2; size -= 1) {
    const index = random.int(1, size) - 1;
    const last = size - 1;
    [values[index], values[last]] = [values[last], values[index]];
  }
}

export function normaliseChallengeName(path) {
  const basename = String(path || '').split('/').at(-1) || '';
  let suffix = basename.indexOf('Easy');
  if (suffix < 0) suffix = basename.indexOf('VeryHard');
  if (suffix < 0) suffix = basename.indexOf('Hard');
  if (suffix < 0) suffix = basename.indexOf('Challenge');
  return suffix < 0 ? basename : basename.slice(0, suffix);
}

function matchesNode(entry, node, faction) {
  return (entry.Node === '' || entry.Node === node)
    && (entry.CheckFaction === 0 || entry.Faction === faction);
}

/**
 * @param {object} manifest job manifest `data` object
 * @param {number|bigint|string} seed worldstate seed
 * @param {{ agents?: string[], faction?: string }} [options]
 * @returns {Array<{node: string, challenge: string, ally?: string}>}
 */
export function computeBountyJobs(manifest, seed, { agents = null, faction = null } = {}) {
  if (!manifest || !Array.isArray(manifest.ChallengeMissionNodes)) {
    throw new Error('Invalid bounty manifest');
  }

  const random = new SeedRandom(seed);
  const nodes = manifest.ChallengeMissionNodes.slice();
  shuffle(nodes, random);

  const resolvedFaction = faction
    || ((BigInt(seed) & 1n) ? 'FC_CORPUS' : 'FC_GRINEER');
  const agentPool = Array.isArray(agents) ? agents.slice() : null;
  const lichNodes = agentPool
    ? ['SolNode852', 'SolNode850', 'SolNode854']
    : nodes.slice();

  if (agentPool) {
    if (agentPool.length > 0 && agentPool.length < nodes.length) {
      const candidates = ['SolNode851', 'SolNode852', 'SolNode853', 'SolNode854'];
      shuffle(candidates, random);
      while (agentPool.length < nodes.length && candidates.length > 0) {
        const index = nodes.indexOf(candidates[0]);
        if (index >= 0) nodes.splice(index, 1);
        candidates.shift();
      }
    }

    shuffle(agentPool, random);
    for (let i = 0; i < Math.min(agentPool.length, nodes.length); i += 1) {
      if (agentPool[i] === NODE_EXCLUDED_AGENT[nodes[i]]) {
        const swap = (i + 1) % agentPool.length;
        [agentPool[i], agentPool[swap]] = [agentPool[swap], agentPool[i]];
      }
    }
  }

  const bounties = [];
  const seenChallenges = new Set();
  const tiers = Array.isArray(manifest.ChallengeMissionDifficultyTiers)
    ? manifest.ChallengeMissionDifficultyTiers
    : [];

  for (let i = 0; i < tiers.length; i += 1) {
    const tier = tiers[i];
    const node = i < nodes.length
      ? nodes[i]
      : lichNodes[random.int(1, lichNodes.length) - 1];
    const ally = agentPool ? agentPool[i] : undefined;
    const interesting = [];
    const uninteresting = [];

    for (const entry of Array.isArray(tier.challenges) ? tier.challenges : []) {
      if (!matchesNode(entry, node, resolvedFaction)) continue;
      for (const challenge of Array.isArray(entry.challenges) ? entry.challenges : []) {
        const normalised = normaliseChallengeName(challenge);
        (seenChallenges.has(normalised) ? uninteresting : interesting).push(challenge);
      }
    }

    const pool = interesting.length ? interesting : uninteresting;
    if (!pool.length) throw new Error(`No bounty challenge candidates for tier ${i + 1}`);
    const challenge = pool[random.int(1, pool.length) - 1];
    seenChallenges.add(normaliseChallengeName(challenge));

    const bounty = { node, challenge };
    if (ally !== undefined) bounty.ally = ally;
    bounties.push(bounty);
  }

  return bounties;
}
