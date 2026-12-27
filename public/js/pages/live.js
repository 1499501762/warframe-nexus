import {
  badge,
  el,
  emptyState,
  meter,
  sectionHeader,
  timeElement,
} from '../dom.js';
import { factionMark } from '../factions.js';
import { icon } from '../icons.js';
import { hasCjk } from '../localize.js';
import { findRivenWeapon } from '../riven-weapons.js';
import { resolveSteelPathIncursions } from '../steel-path-incursions.js';
import {
  WEAPON_ELEMENT_ICONS,
  WEAPON_NAME_ZH,
  WEAPON_STORES,
  canonicalWeaponStoreName,
  fetchRemoteWeaponStores,
  formatWeaponStoreBonus,
  getCachedRemoteWeaponStores,
  needsWeaponStoreRefresh,
  nextWeaponStoreReset,
} from '../weapon-stores.js';
import { computeBountyJobs, HEX_ALLY_AGENTS } from '../bounty-seed.js';
import {
  BOUNTY_ALLY_NAMES,
  BOUNTY_CHALLENGES,
  BOUNTY_LEVELS,
  BOUNTY_MANIFESTS,
  BOUNTY_NODES,
} from '../bounty-data.js';
import {
  TAU_FORNAX_CHALLENGES,
  TAU_FORNAX_LEVELS,
  TAU_FORNAX_MANIFESTS,
  TAU_FORNAX_NODES,
} from '../fornax-bounty-data.js';
import {
  WORLDSTATE_COMPLETED_KEY,
  clearTodoTasksForModules,
  markTodoTasksForModule,
  worldstateCompletionToken as completionToken,
} from '../completion-sync.js';
import {
  GREEN_SCREEN_CONFIG_KEY,
  greenScreenModuleAllowed,
  isGreenScreenActive,
  normalizeGreenScreenConfig,
  setGreenScreenActive,
  subscribeGreenScreen,
} from '../green-screen.js';
import {
  clampModuleWidth,
  gridSpanFromStyle,
  moduleWidthOptions,
  resizeWidthFromPointer,
} from '../layout-width.js';
import {
  clampTabIntervalMs,
  DEFAULT_GROUP_SEED_VERSION,
  DEFAULT_TAB_INTERVAL_MS,
  defaultTabGroups,
  isCenterZonePoint,
  DRAG_HOLD_MS,
  dragHoldWithinTolerance,
  groupForModule,
  groupTabsAtAnchor,
  mergeGroupTarget,
  nextGroupTab,
  normalizeGroups,
  removeModuleFromGroup,
  reorderGroupTabs,
  seedDefaultGroups,
} from '../layout-groups.js';
import {
  horizontalGroupFor,
  insertBesideInHorizontalGroups,
  moveKeyBesideTarget,
  moveKeyRelativeToBlock,
  normalizeHorizontalGroups,
  packRowGroups,
  removeFromHorizontalGroups,
  replaceKeyInHorizontalGroups,
} from '../layout-rows.js';
import {
  MAX_MODULE_HEIGHT,
  MIN_MODULE_HEIGHT,
  modulePageScrollTarget,
  modulePageState,
  modulePaginationActive,
  resizeHeightFromPointer,
  snapModuleHeightUp,
} from '../layout-height.js';

const LAYOUT_KEY = 'wf-nexus-worldstate-layout';
const WIDTH_KEY = 'wf-nexus-worldstate-widths';
const HEIGHT_KEY = 'wf-nexus-worldstate-heights';
const ADAPTIVE_KEY = 'wf-nexus-worldstate-adaptive';
const HIDDEN_KEY = 'wf-nexus-worldstate-hidden';
const GROUPS_KEY = 'wf-nexus-worldstate-groups';
const ROW_GROUPS_KEY = 'wf-nexus-worldstate-layout-rows';
const COMPLETED_KEY = WORLDSTATE_COMPLETED_KEY;
const LAYOUT_VERSION_KEY = 'wf-nexus-worldstate-layout-version';
const LAYOUT_VERSION = '14';
const WEAPON_STORES_MIN_REFRESH_MS = 30_000;
const DEFAULT_GROUPS_VERSION_KEY = 'wf-nexus-worldstate-default-groups-version';

const COMPLETABLE_MODULES = new Set([
  'arbitration', 'sortie', 'archon', 'nightwave', 'circuit',
  'archimedeaDeep', 'archimedeaTemporal', 'steelPathShop', 'steelPathIncursions', 'darvo', 'clanWeekly',
]);

const MODULE_DEFS = [
  { key: 'cycles', labelKey: 'section.cycles', span: 'flex', preferred: 12, min: 4, max: 12 },
  { key: 'events', labelKey: 'section.events', span: 'flex', preferred: 12, min: 4, max: 12 },
  { key: 'bountyCetus', labelKey: 'section.bountyCetus', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'bountySolaris', labelKey: 'section.bountySolaris', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'bountyEntrati', labelKey: 'section.bountyEntrati', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'bountyZariman', labelKey: 'section.bountyZariman', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'bountyCavia', labelKey: 'section.bountyCavia', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'bountyHex', labelKey: 'section.bountyHex', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'bountyFornax', labelKey: 'section.bountyFornax', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'voidTrader', labelKey: 'section.voidTrader', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'alerts', labelKey: 'section.alerts', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'sortie', labelKey: 'section.sortie', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'archon', labelKey: 'section.archon', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'clanWeekly', labelKey: 'section.clanWeekly', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'arbitration', labelKey: 'section.arbitration', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'invasions', labelKey: 'section.invasions', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'nightwave', labelKey: 'section.nightwave', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'circuit', labelKey: 'section.circuit', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'steelPathIncursions', labelKey: 'section.steelPathIncursions', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'steelPathShop', labelKey: 'section.steelPathShop', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'tenetWeapons', labelKey: 'section.tenetWeapons', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'codaWeapons', labelKey: 'section.codaWeapons', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'archimedeaDeep', labelKey: 'section.archimedeaDeep', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'archimedeaTemporal', labelKey: 'section.archimedeaTemporal', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'darvo', labelKey: 'section.darvo', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'fissuresNormal', labelKey: 'section.fissuresNormal', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'fissuresSteel', labelKey: 'section.fissuresSteel', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'fissuresStorm', labelKey: 'section.fissuresStorm', span: 'flex', preferred: 4, min: 4, max: 8 },
  { key: 'sentientAnomaly', labelKey: 'section.sentientAnomaly', span: 'flex', preferred: 4, min: 4, max: 8 },
];

const PREVIOUS_DEFAULT_LAYOUT_V8 = [
  'cycles', 'events', 'voidTrader', 'alerts', 'sortie', 'archon',
  'arbitration', 'invasions', 'nightwave', 'circuit',
  'steelPathIncursions', 'steelPathShop', 'archimedeaDeep', 'archimedeaTemporal',
  'darvo', 'fissuresNormal', 'fissuresSteel', 'fissuresStorm', 'sentientAnomaly',
];

const PREVIOUS_DEFAULT_LAYOUT_V9 = [
  'cycles', 'events',
  'bountyCetus', 'bountySolaris', 'bountyEntrati',
  'bountyZariman', 'bountyCavia', 'bountyHex',
  'voidTrader', 'alerts', 'sortie', 'archon', 'arbitration', 'invasions',
  'nightwave', 'circuit', 'steelPathIncursions', 'steelPathShop',
  'archimedeaDeep', 'archimedeaTemporal', 'darvo',
  'fissuresNormal', 'fissuresSteel', 'fissuresStorm', 'sentientAnomaly',
];

const PREVIOUS_DEFAULT_LAYOUT_V10 = [
  'cycles', 'events',
  'bountyCetus', 'bountySolaris', 'bountyEntrati',
  'bountyZariman', 'bountyCavia', 'bountyHex',
  'sortie', 'archon', 'arbitration',
  'nightwave', 'circuit', 'steelPathIncursions',
  'steelPathShop', 'archimedeaDeep', 'archimedeaTemporal',
  'voidTrader', 'darvo', 'sentientAnomaly',
  'alerts', 'invasions',
  'fissuresNormal', 'fissuresSteel', 'fissuresStorm',
];

const PREVIOUS_DEFAULT_LAYOUT_V11 = [
  'cycles', 'events',
  'alerts', 'invasions', 'voidTrader', 'arbitration',
  'bountyCetus', 'bountySolaris', 'bountyEntrati',
  'bountyZariman', 'bountyCavia', 'bountyHex',
  'fissuresNormal', 'fissuresSteel', 'fissuresStorm',
  'sortie', 'archon', 'nightwave', 'circuit',
  'steelPathIncursions', 'archimedeaDeep', 'archimedeaTemporal',
  'steelPathShop', 'darvo', 'sentientAnomaly',
];

const PREVIOUS_DEFAULT_LAYOUT_V12 = [
  'cycles', 'events',
  'alerts', 'invasions', 'voidTrader', 'arbitration',
  'bountyCetus', 'bountySolaris', 'bountyEntrati',
  'bountyZariman', 'bountyCavia', 'bountyHex',
  'bountyFornax',
  'fissuresNormal', 'fissuresSteel', 'fissuresStorm',
  'sortie', 'archon', 'nightwave', 'circuit',
  'steelPathIncursions', 'archimedeaDeep', 'archimedeaTemporal',
  'steelPathShop', 'darvo', 'sentientAnomaly',
];

const PREVIOUS_DEFAULT_LAYOUT_V13 = [
  'cycles', 'events',
  'alerts', 'invasions', 'voidTrader', 'arbitration',
  'bountyCetus', 'bountySolaris', 'bountyEntrati',
  'bountyZariman', 'bountyCavia', 'bountyHex',
  'bountyFornax',
  'fissuresNormal', 'fissuresSteel', 'fissuresStorm',
  'sortie', 'archon', 'nightwave', 'circuit',
  'steelPathIncursions', 'archimedeaDeep', 'archimedeaTemporal',
  'steelPathShop', 'tenetWeapons', 'codaWeapons', 'darvo', 'sentientAnomaly',
];

const LEGACY_DEFAULT_LAYOUT = [
  'cycles', 'darvo', 'nightwave', 'arbitration', 'alerts', 'invasions', 'events',
  'sortie', 'archon', 'circuit', 'steelPath', 'archimedeaDeep', 'archimedeaTemporal',
  'fissuresNormal', 'fissuresSteel', 'fissuresStorm',
];

const PREVIOUS_DEFAULT_LAYOUT = [
  'cycles', 'arbitration', 'sortie', 'archon',
  'fissuresNormal', 'fissuresSteel', 'fissuresStorm',
  'alerts', 'invasions', 'events', 'nightwave', 'circuit',
  'archimedeaDeep', 'archimedeaTemporal',
  'steelPathIncursions', 'steelPathShop', 'darvo',
];

const PREVIOUS_DEFAULT_LAYOUT_V6 = [
  'cycles', 'events', 'alerts', 'voidTrader', 'sortie', 'archon',
  'arbitration', 'invasions', 'nightwave', 'circuit',
  'steelPathIncursions', 'steelPathShop', 'archimedeaDeep', 'archimedeaTemporal',
  'darvo', 'fissuresNormal', 'fissuresSteel', 'fissuresStorm',
  'sentientAnomaly',
];

const PREVIOUS_DEFAULT_LAYOUT_V5 = [
  'cycles', 'events', 'voidTrader', 'sentientAnomaly', 'alerts',
  'invasions', 'arbitration', 'sortie', 'archon',
  'fissuresNormal', 'fissuresSteel', 'fissuresStorm',
  'nightwave', 'circuit', 'archimedeaDeep', 'archimedeaTemporal',
  'steelPathIncursions', 'steelPathShop', 'darvo',
];

const PREVIOUS_DEFAULT_LAYOUT_V3 = [
  'cycles', 'events', 'arbitration', 'sortie', 'archon',
  'fissuresNormal', 'fissuresSteel', 'fissuresStorm',
  'alerts', 'invasions', 'nightwave', 'circuit',
  'archimedeaDeep', 'archimedeaTemporal',
  'steelPathIncursions', 'steelPathShop', 'darvo',
];

const CIRCUIT_ROTATION = {
  warframes: [
    { label: '1', names: ['Excalibur', 'Trinity', 'Ember'] },
    { label: '2', names: ['Loki', 'Mag', 'Rhino'] },
    { label: '3', names: ['Ash', 'Frost', 'Nyx'] },
    { label: '4', names: ['Saryn', 'Vauban', 'Nova'] },
    { label: '5', names: ['Nekros', 'Valkyr', 'Oberon'] },
    { label: '6', names: ['Hydroid', 'Mirage', 'Limbo'] },
    { label: '7', names: ['Mesa', 'Chroma', 'Atlas'] },
    { label: '8', names: ['Ivara', 'Inaros', 'Titania'] },
    { label: '9', names: ['Nidus', 'Octavia', 'Harrow'] },
    { label: '10', names: ['Gara', 'Khora', 'Revenant'] },
    { label: '11', names: ['Garuda', 'Baruuk', 'Hildryn'] },
  ],
  incarnons: [
    { label: 'A', names: ['Braton', 'Lato', 'Skana', 'Paris', 'Kunai'] },
    { label: 'B', names: ['Boar', 'Gammacor', 'Angstrum', 'Gorgon', 'Anku'] },
    { label: 'C', names: ['Bo', 'Latron', 'Furis', 'Furax', 'Strun'] },
    { label: 'D', names: ['Lex', 'Magistar', 'Boltor', 'Bronco', 'Ceramic Dagger'] },
    { label: 'E', names: ['Torid', 'Dual Toxocyst', 'Dual Ichor', 'Miter', 'Atomos'] },
    { label: 'F', names: ['Ack & Brunt', 'Soma', 'Vasto', 'Nami Solo', 'Burston'] },
    { label: 'G', names: ['Zylok', 'Sibear', 'Dread', 'Despair', 'Hate'] },
    { label: 'H', names: ['Dera', 'Sybaris', 'Cestra', 'Sicarus', 'Okina'] },
    { label: 'I', names: ['Vectis', 'Stug', 'Ballistica', 'Destreza', 'Obex'] },
  ],
};

const DEFAULT_LAYOUT = [
  'cycles', 'events',
  'alerts', 'invasions', 'voidTrader', 'arbitration',
  'bountyCetus', 'bountySolaris', 'bountyEntrati',
  'bountyZariman', 'bountyCavia', 'bountyHex',
  'bountyFornax',
  'fissuresNormal', 'fissuresSteel', 'fissuresStorm',
  'sortie', 'archon', 'clanWeekly', 'nightwave', 'circuit',
  'steelPathIncursions', 'archimedeaDeep', 'archimedeaTemporal',
  'steelPathShop', 'tenetWeapons', 'codaWeapons', 'darvo', 'sentientAnomaly',
];
const MODULE_BY_KEY = new Map(MODULE_DEFS.map((module) => [module.key, module]));
const MASONRY_ROW_HEIGHT = 1;

// Saved layouts can outlive a module. Drop every entry that is no longer
// present in MODULE_DEFS so removed modules never leave empty slots behind.
function filterKnownModuleKeys(keys) {
  return keys.filter((key) => MODULE_BY_KEY.has(key));
}

function loadLayoutOrder() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LAYOUT_KEY) || 'null');
    if (!Array.isArray(parsed)) {
      const next = [...DEFAULT_LAYOUT];
      saveLayoutOrder(next);
      return next;
    }
    const expanded = [];
    for (const key of parsed) {
      if (key === 'archimedea') expanded.push('archimedeaDeep', 'archimedeaTemporal');
      else if (key === 'fissures') expanded.push('fissuresNormal', 'fissuresSteel', 'fissuresStorm');
      else if (key === 'steelPath') expanded.push('steelPathIncursions', 'steelPathShop');
      else expanded.push(key);
    }
    const valid = filterKnownModuleKeys(expanded);
    const expandDefault = (keys) => keys.flatMap((key) => {
      if (key === 'archimedea') return ['archimedeaDeep', 'archimedeaTemporal'];
      if (key === 'fissures') return ['fissuresNormal', 'fissuresSteel', 'fissuresStorm'];
      if (key === 'steelPath') return ['steelPathIncursions', 'steelPathShop'];
      return [key];
    });
    const version = localStorage.getItem(LAYOUT_VERSION_KEY);
    const knownDefaults = [
      PREVIOUS_DEFAULT_LAYOUT_V13,
      PREVIOUS_DEFAULT_LAYOUT_V12,
      PREVIOUS_DEFAULT_LAYOUT_V11,
      PREVIOUS_DEFAULT_LAYOUT_V10,
      PREVIOUS_DEFAULT_LAYOUT_V9,
      PREVIOUS_DEFAULT_LAYOUT_V8,
      PREVIOUS_DEFAULT_LAYOUT_V6,
      PREVIOUS_DEFAULT_LAYOUT_V5,
      PREVIOUS_DEFAULT_LAYOUT_V3,
      PREVIOUS_DEFAULT_LAYOUT,
      expandDefault(LEGACY_DEFAULT_LAYOUT),
    ];
    const isKnownDefault = knownDefaults.some(
      (layout) => valid.join('\u0000') === layout.join('\u0000'),
    );
    if (version !== LAYOUT_VERSION && isKnownDefault) {
      localStorage.removeItem(WIDTH_KEY);
      localStorage.removeItem(ROW_GROUPS_KEY);
      const next = [...DEFAULT_LAYOUT];
      saveLayoutOrder(next);
      return next;
    }
    for (const key of DEFAULT_LAYOUT) {
      if (!valid.includes(key)) valid.push(key);
    }
    saveLayoutOrder(valid);
    return valid;
  } catch {
    try {
      localStorage.removeItem(ROW_GROUPS_KEY);
    } catch {
      // Storage may be unavailable.
    }
    saveLayoutOrder([...DEFAULT_LAYOUT]);
    return [...DEFAULT_LAYOUT];
  }
}

function saveLayoutOrder(order) {
  try {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(order));
    localStorage.setItem(LAYOUT_VERSION_KEY, LAYOUT_VERSION);
  } catch {
    // Storage may be unavailable (private mode / file:// restrictions).
  }
}

function loadLayoutWidths() {
  try {
    const parsed = JSON.parse(localStorage.getItem(WIDTH_KEY) || 'null');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      saveLayoutWidths({});
      return {};
    }
    const widths = Object.fromEntries(
      Object.entries(parsed)
        .filter(([key, width]) => {
          const module = MODULE_BY_KEY.get(key);
          return module
            && Number.isInteger(width)
            && width >= module.min
            && width <= module.max;
        })
        .map(([key, width]) => [key, width]),
    );
    saveLayoutWidths(widths);
    return widths;
  } catch {
    saveLayoutWidths({});
    return {};
  }
}

function saveLayoutWidths(widths) {
  try {
    localStorage.setItem(WIDTH_KEY, JSON.stringify(widths));
  } catch {
    // Storage may be unavailable (private mode / file:// restrictions).
  }
}

function loadTabGroups() {
  try {
    const parsed = JSON.parse(localStorage.getItem(GROUPS_KEY) || '[]');
    const storedVersion = localStorage.getItem(DEFAULT_GROUPS_VERSION_KEY);
    const groups = seedDefaultGroups(
      parsed,
      [...MODULE_BY_KEY.keys()],
      storedVersion,
      DEFAULT_GROUP_SEED_VERSION,
    );
    if (storedVersion !== DEFAULT_GROUP_SEED_VERSION) {
      localStorage.setItem(DEFAULT_GROUPS_VERSION_KEY, DEFAULT_GROUP_SEED_VERSION);
    }
    saveTabGroups(groups);
    return groups;
  } catch {
    saveTabGroups([]);
    return [];
  }
}

function saveTabGroups(groups) {
  try {
    localStorage.setItem(GROUPS_KEY, JSON.stringify(groups));
  } catch {
    // Storage may be unavailable (private mode / file:// restrictions).
  }
}

function loadHorizontalGroups() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ROW_GROUPS_KEY) || '[]');
    const groups = normalizeHorizontalGroups(parsed, MODULE_BY_KEY.keys());
    saveHorizontalGroups(groups);
    return groups;
  } catch {
    saveHorizontalGroups([]);
    return [];
  }
}

function saveHorizontalGroups(groups) {
  try {
    localStorage.setItem(ROW_GROUPS_KEY, JSON.stringify(groups));
  } catch {
    // Storage may be unavailable (private mode / file:// restrictions).
  }
}

function loadLayoutHeights() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HEIGHT_KEY) || 'null');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      saveLayoutHeights({});
      return {};
    }
    const heights = Object.fromEntries(
      Object.entries(parsed)
        .filter(([key, height]) => {
          const module = MODULE_BY_KEY.get(key);
          return module
            && Number.isFinite(height)
            && height >= MIN_MODULE_HEIGHT
            && height <= MAX_MODULE_HEIGHT;
        })
        .map(([key, height]) => [key, Math.round(height)]),
    );
    saveLayoutHeights(heights);
    return heights;
  } catch {
    saveLayoutHeights({});
    return {};
  }
}

function saveLayoutHeights(heights) {
  try {
    localStorage.setItem(HEIGHT_KEY, JSON.stringify(heights));
  } catch {
    // Storage may be unavailable (private mode / file:// restrictions).
  }
}

function loadAdaptiveLayout() {
  try {
    return localStorage.getItem(ADAPTIVE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function saveAdaptiveLayout(enabled) {
  try {
    localStorage.setItem(ADAPTIVE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Storage may be unavailable (private mode / file:// restrictions).
  }
}

function loadGreenScreenConfig() {
  try {
    const parsed = JSON.parse(localStorage.getItem(GREEN_SCREEN_CONFIG_KEY) || 'null');
    return normalizeGreenScreenConfig(parsed, [...MODULE_BY_KEY.keys()]);
  } catch {
    return normalizeGreenScreenConfig(null, [...MODULE_BY_KEY.keys()]);
  }
}

function saveGreenScreenConfig(config) {
  try {
    localStorage.setItem(
      GREEN_SCREEN_CONFIG_KEY,
      JSON.stringify(normalizeGreenScreenConfig(config, [...MODULE_BY_KEY.keys()])),
    );
  } catch {
    // Storage may be unavailable (private mode / file:// restrictions).
  }
}

function loadHiddenModules() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]');
    if (!Array.isArray(parsed)) {
      saveHiddenModules(new Set());
      return new Set();
    }
    const hidden = new Set(filterKnownModuleKeys(parsed));
    saveHiddenModules(hidden);
    return hidden;
  } catch {
    saveHiddenModules(new Set());
    return new Set();
  }
}

function saveHiddenModules(hidden) {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify([...hidden]));
  } catch {
    // Storage may be unavailable (private mode / file:// restrictions).
  }
}

function loadCompletedModules() {
  try {
    const parsed = JSON.parse(localStorage.getItem(COMPLETED_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      saveCompletedModules({});
      return {};
    }
    const completed = Object.fromEntries(
      Object.entries(parsed).filter(([key, token]) => (
        COMPLETABLE_MODULES.has(key) && typeof token === 'string'
      )),
    );
    saveCompletedModules(completed);
    return completed;
  } catch {
    saveCompletedModules({});
    return {};
  }
}

function saveCompletedModules(completed) {
  try {
    localStorage.setItem(COMPLETED_KEY, JSON.stringify(completed));
  } catch {
    // Storage may be unavailable (private mode / file:// restrictions).
  }
}



function marked(tag, text, loc, className = '') {
  const node = el(tag, { class: className, text });
  if (loc.isZh && text && !hasCjk(text) && /[A-Za-z]/.test(text)) node.setAttribute('lang', 'en');
  return node;
}

function localized(tag, value, loc, className = '') {
  return marked(tag, loc.text(value), loc, className);
}

function localizedSentence(tag, value, loc, className = '') {
  return marked(tag, loc.sentence(value), loc, className);
}

function localizedNode(value, loc, className = '') {
  const text = loc.node(value);
  const node = el('span', { class: className, text });
  if (loc.isZh && text && !hasCjk(text) && /[A-Za-z]/.test(text)) node.setAttribute('lang', 'en');
  return node;
}

const NEXT_CYCLE_STATE = {
  day: 'night',
  night: 'day',
  warm: 'cold',
  cold: 'warm',
  fass: 'vome',
  vome: 'fass',
  corpus: 'grineer',
  grineer: 'corpus',
  joy: 'anger',
  anger: 'envy',
  envy: 'sorrow',
  sorrow: 'fear',
  fear: 'joy',
  spring: 'summer',
  summer: 'autumn',
  autumn: 'winter',
  fall: 'winter',
  winter: 'spring',
};

function cycleStateLabel(i18n, state) {
  const key = `cycle.state.${state}`;
  return i18n.messages[key] ? i18n.t(key) : state;
}

function section(id, i18n, titleKey, content, options = {}) {
  const { count, hintKey, titleBadge } = options;
  return el('section', { class: 'panel', id, attrs: { 'aria-labelledby': `${id}-title` } },
    sectionHeader(i18n, i18n.t(titleKey), {
      id: `${id}-title`,
      count,
      hint: hintKey ? i18n.t(hintKey) : '',
      titleBadge,
    }),
    content,
  );
}

function renderCycles(model, i18n, loc) {
  const grid = el('div', { class: 'cycle-grid' });
  for (const reset of [
    { id: 'daily-reset', labelKey: 'cycle.dailyReset', hintKey: 'cycle.dailyResetHint', end: model.dailyReset },
    { id: 'weekly-reset', labelKey: 'cycle.weeklyReset', hintKey: 'cycle.weeklyResetHint', end: model.weeklyReset },
  ]) {
    if (!reset.end) continue;
    grid.append(el('article', { class: 'cycle-card cycle-card--reset' },
      el('div', { class: 'cycle-card__top' },
        el('h3', { text: i18n.t(reset.labelKey) }),
      ),
      el('div', { class: 'cycle-card__timer' },
        timeElement(i18n, reset.end, 'countdown countdown--large'),
      ),
    ));
  }
  for (const cycle of model.cycles) {
    if (cycle.id === 'earth') continue;
    const stateKey = `cycle.state.${cycle.state}`;
    const stateLabel = i18n.messages[stateKey] ? i18n.t(stateKey) : cycle.state;
    const labelKey = cycle.id === 'cetus' ? 'cycle.earthCetus' : `cycle.${cycle.id}`;
    const nextState = NEXT_CYCLE_STATE[cycle.state];
    grid.append(el('article', { class: 'cycle-card' },
      el('div', { class: 'cycle-card__top' },
        el('h3', { text: i18n.t(labelKey) }),
        badge(stateLabel, 'gold'),
      ),
      el('div', { class: 'cycle-card__timer' },
        timeElement(i18n, cycle.end, 'countdown countdown--large'),
      ),
      nextState ? el('div', { class: 'cycle-card__next' },
        el('span', { class: 'label', text: i18n.t('cycle.nextState') }),
        badge(cycleStateLabel(i18n, nextState), 'blue'),
      ) : null,
    ));
  }
  return section('cycles', i18n, 'section.cycles', grid);
}

function bountyDescription(value, count) {
  const text = String(value || '')
    .replace(/\|OPEN_COLOR\||\|CLOSE_COLOR\||\|ALLY\|/g, '')
    .replace(/\|COUNT\|/g, String(count ?? ''))
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .pop();
  return text || '';
}

function bountyLevels(i18n, levels, { steelOnly = false, addSteel = false } = {}) {
  if (!Array.isArray(levels) || levels.length !== 2) return null;
  const rows = [];
  const addRow = (labelKey, modifier, kind) => {
    rows.push(el('span', { class: `bounty-level bounty-level--${kind}` },
      el('span', {
        class: 'bounty-level__label',
        text: `${i18n.t(labelKey)}：`,
      }),
      el('span', {
        class: 'bounty-level__value',
        text: `${levels[0] + modifier}–${levels[1] + modifier}`,
      }),
    ));
  };
  if (!steelOnly) addRow('bounty.normal', 0, 'normal');
  if (steelOnly || addSteel) addRow('bounty.steel', steelOnly ? 0 : 100, 'steel');
  return el('div', { class: 'bounty-levels' }, ...rows);
}

const HEX_LOCATIONS = {
  SolNode850: { zh: '科宾西城区', en: 'Köbinn West' },
  SolNode851: { zh: '米契塔工事', en: 'Mischta Ramparts' },
  SolNode852: { zh: '康德鲁克旧城区', en: 'Old Konderuk' },
  SolNode853: { zh: '陵墓东城区', en: 'Mausoleum East' },
  SolNode854: { zh: '鲁家庄园', en: 'Rou Estate' },
  SolNode856: { zh: '凯旋广场', en: 'Victory Plaza' },
  SolNode858: { zh: '至日广场', en: 'Solstice Square' },
};

function bountyRow({
  name,
  typeTag,
  objective,
  levelNode,
  factions = [],
  tags = [],
  showName = true,
  footerTag = null,
}) {
  const tagRow = el('div', { class: 'bounty-item__tags' });
  if (typeTag) tagRow.append(badge(typeTag, 'blue'));
  for (const faction of factions.filter(Boolean)) {
    tagRow.append(el('span', { class: 'badge badge--muted bounty-faction' },
      el('span', {
        class: `faction-icon faction-icon--${faction.slug}`,
        attrs: { 'aria-hidden': 'true' },
      }),
      el('span', { class: 'bounty-faction__text', text: faction.label }),
    ));
  }
  for (const tag of tags.filter(Boolean)) {
    tagRow.append(badge(tag, 'muted'));
  }
  const objectiveNode = objective
    ? el('p', { class: 'bounty-item__objective', text: objective })
    : null;
  return el('article', { class: 'bounty-item' },
    showName
      ? el('div', { class: 'bounty-item__head' },
        el('h3', { class: 'bounty-item__name', text: name }),
        levelNode,
      )
      : levelNode,
    tagRow,
    footerTag
      ? el('div', { class: 'bounty-item__footer' },
        objectiveNode,
        badge(footerTag, 'muted'),
      )
      : objectiveNode,
  );
}

function renderBountyModule(model, i18n, loc, {
  key,
  regionKey,
  titleKey,
  manifestKey = null,
  agents = null,
}) {
  const region = model.bounties?.find((entry) => entry.key === regionKey);
  const rows = [];
  const lang = loc.isZh ? 'zh' : 'en';
  const factionLabel = (name) => i18n.t(`bounty.faction.${name}`);
  const factionTag = (slug, labelName = slug) => ({
    slug,
    label: factionLabel(labelName),
  });
  const hexFactions = (nodeId) => {
    if (nodeId === 'SolNode856' || nodeId === 'SolNode851' || nodeId === 'SolNode853') {
      return [factionTag('scaldra')];
    }
    if (nodeId === 'SolNode858') return [factionTag('scaldra'), factionTag('techrot')];
    if (nodeId === 'SolNode852' || nodeId === 'SolNode854' || nodeId === 'SolNode850') {
      return [factionTag('techrot')];
    }
    return [];
  };
  const zarimanState = model.cycles?.find((cycle) => cycle.id === 'zariman')?.state;
  const zarimanFaction = zarimanState === 'corpus'
    ? factionLabel('corpus')
    : zarimanState === 'grineer' ? factionLabel('grineer') : '';

  if (manifestKey && region?.seed) {
    const manifest = BOUNTY_MANIFESTS[manifestKey];
    if (manifest) {
      const computed = computeBountyJobs(manifest, region.seed, { agents });
      computed.forEach((bounty, index) => {
        const node = BOUNTY_NODES[bounty.node] || {};
        const challenge = BOUNTY_CHALLENGES[bounty.challenge] || {};
        const factions = key === 'bountyCavia'
          ? [factionTag('murmur')]
          : key === 'bountyZariman'
            ? (zarimanFaction ? [factionTag(zarimanState)] : [])
            : key === 'bountyHex' ? hexFactions(bounty.node) : [];
        const location = key === 'bountyHex'
          ? (HEX_LOCATIONS[bounty.node]?.[lang] || node[`${lang}Name`] || bounty.node)
          : (node[`${lang}Name`] || bounty.node);
        rows.push(bountyRow({
          name: location,
          typeTag: node[`${lang}Mission`] || '',
          objective: bountyDescription(
            challenge[`${lang}Description`],
            challenge.count,
          ),
          levelNode: bountyLevels(i18n, BOUNTY_LEVELS[manifestKey]?.[index], {
            addSteel: true,
          }),
          factions,
          footerTag: key === 'bountyHex'
            ? (bounty.ally
              ? i18n.t('bounty.ally', {
                name: loc.text(BOUNTY_ALLY_NAMES[bounty.ally] || ''),
              })
              : i18n.t('bounty.antivirus'))
            : null,
        }));
      });
    }
  } else {
    for (const job of region?.jobs || []) {
      const narmer = /narmer/i.test(job.type);
      const factions = regionKey === 'ostrons'
        ? [factionTag(narmer ? 'narmer' : 'grineer')]
        : regionKey === 'solaris'
          ? [factionTag(narmer ? 'narmer' : 'corpus')]
          : regionKey === 'entrati' ? [factionTag('deimos', 'infestedDeimos')] : [];
      rows.push(bountyRow({
        name: loc.bountyType(job.type).replace(/\s*(?:（合一众）|\(Narmer\))$/u, ''),
        levelNode: bountyLevels(i18n, job.levels, {
          steelOnly: Array.isArray(job.levels) && job.levels[0] >= 100,
        }),
        factions,
      }));
    }
  }

  const list = el('div', { class: 'bounty-list' });
  if (rows.length) list.append(...rows);
  else list.append(emptyState(i18n.t('bounty.empty')));
  const content = el('div', { class: 'bounty-content' });
  content.append(list);
  const node = section(key, i18n, titleKey, content, { count: rows.length });
  node.classList.add('bounty-module');
  if (region?.end) {
    node.querySelector('.section-heading')?.append(
      el('span', { class: 'module-countdown' },
        timeElement(i18n, region.end, 'countdown'),
      ),
    );
  }
  return node;
}

const FORNAX_BOUNTY_HUBS = [
  { manifestKey: 'TauCasinoJobManifest', titleKey: 'bounty.hub.casino' },
  { manifestKey: 'TauDocksJobManifest', titleKey: 'bounty.hub.docks' },
  { manifestKey: 'TauJunkyardJobManifest', titleKey: 'bounty.hub.junkyard' },
];

function renderFornaxBountyModule(model, i18n, loc) {
  const region = model.bounties?.find((entry) => entry.key === 'fornax');
  const lang = loc.isZh ? 'zh' : 'en';
  const content = el('div', { class: 'bounty-content' });
  let count = 0;

  if (region?.seed) {
    const factions = [{
      slug: 'drowners',
      label: i18n.t('bounty.faction.drowners'),
    }];
    for (const hub of FORNAX_BOUNTY_HUBS) {
      const manifest = TAU_FORNAX_MANIFESTS[hub.manifestKey];
      if (!manifest) continue;
      const list = el('div', { class: 'bounty-list' });
      computeBountyJobs(manifest, region.seed).forEach((bounty, index) => {
        const node = TAU_FORNAX_NODES[bounty.node] || {};
        const challenge = TAU_FORNAX_CHALLENGES[bounty.challenge] || {};
        list.append(bountyRow({
          name: node[`${lang}Name`] || bounty.node,
          showName: false,
          typeTag: node[`${lang}Mission`] || '',
          objective: bountyDescription(challenge[`${lang}Description`], challenge.count),
          levelNode: bountyLevels(i18n, TAU_FORNAX_LEVELS[hub.manifestKey]?.[index], {
            addSteel: true,
          }),
          factions,
        }));
        count += 1;
      });
      content.append(el('section', { class: 'bounty-submodule' },
        el('h3', { class: 'bounty-submodule__title', text: i18n.t(hub.titleKey) }),
        list,
      ));
    }
  }

  if (!count) content.append(emptyState(i18n.t('bounty.empty')));
  const node = section('bountyFornax', i18n, 'section.bountyFornax', content, { count });
  node.classList.add('bounty-module');
  if (region?.end) {
    node.querySelector('.section-heading')?.append(
      el('span', { class: 'module-countdown' },
        timeElement(i18n, region.end, 'countdown'),
      ),
    );
  }
  return node;
}

function renderDarvo(model, i18n, loc) {
  const content = model.darvo
    ? el('div', { class: 'darvo-card' },
      el('div', { class: 'darvo-card__head' },
        el('div', { class: 'darvo-card__title' },
          marked('h3', loc.item(model.darvo.item, model.darvo.uniqueName), loc),
          model.darvo.discount > 0
            ? badge(i18n.t('darvo.discount', { discount: model.darvo.discount }), 'gold')
            : null,
        ),
      ),
      el('dl', { class: 'stat-list' },
        el('div', {}, el('dt', { text: i18n.t('darvo.sale') }), el('dd', { text: `${i18n.formatNumber(model.darvo.salePrice)} ${i18n.t('darvo.platinum')}` })),
        el('div', {}, el('dt', { text: i18n.t('darvo.original') }), el('dd', { class: 'muted darvo-original-price' }, el('s', { text: `${i18n.formatNumber(model.darvo.originalPrice)} ${i18n.t('darvo.platinum')}` }))),
        el('div', {}, el('dt', { text: i18n.t('darvo.stock') }), el('dd', { text: i18n.formatNumber(Math.max(0, model.darvo.total - model.darvo.sold)) })),
      ),
    )
    : emptyState(i18n.t('darvo.empty'));
  const sectionNode = section('darvo', i18n, 'section.darvo', content);
  if (model.darvo?.end) {
    sectionNode.querySelector('.section-heading')?.append(
      el('span', { class: 'module-countdown' },
        timeElement(i18n, model.darvo.end),
      ),
    );
  }
  return sectionNode;
}

function renderWeaponStore(storeKey, i18n, loc, remoteStores = null) {
  const store = WEAPON_STORES[storeKey];
  const iconBase = globalThis.__WF_NEXUS_EMBEDDED__?.elementIconBase
    || './assets/icons/elements/';
  const remoteOffers = remoteStores?.[storeKey]?.offers;
  const offers = Array.isArray(remoteOffers) && remoteOffers.length ? remoteOffers : store.offers;
  const resetsAt = remoteStores?.[storeKey]?.resetsAt
    || nextWeaponStoreReset(storeKey).toISOString();
  const expired = Boolean(remoteStores?.[storeKey]?.expired);
  const rows = offers.map((offer) => {
    const element = loc.element(offer.element);
    const icon = new URL(`${iconBase}${WEAPON_ELEMENT_ICONS[offer.element]}`, document.baseURI).href;
    const enName = canonicalWeaponStoreName(offer.en);
    const zhName = offer.zh || WEAPON_NAME_ZH[enName] || loc.item('', offer.en) || enName;
    return el('li', { class: 'weapon-store-item' },
      el('span', { class: 'weapon-store-item__name', text: loc.isZh ? zhName : enName }),
      el('span', { class: 'weapon-store-item__bonus' },
        el('span', { class: 'weapon-store-item__element' },
          el('img', {
            class: 'weapon-store-item__element-icon',
            src: icon,
            alt: '',
            width: '18',
            height: '18',
            decoding: 'async',
          }),
          el('span', { class: 'weapon-store-item__element-text', text: element }),
        ),
        el('span', { class: 'weapon-store-item__percent', text: formatWeaponStoreBonus(offer.bonus) }),
      ),
    );
  });
  const sectionNode = section(store.key, i18n, `section.${store.key}`, el('ul', {
    class: 'weapon-store-list',
  }, ...rows), {
    titleBadge: expired ? badge(i18n.t('weaponStore.expired'), 'danger') : null,
  });
  sectionNode.querySelector('.section-heading')?.append(
    el('span', { class: 'module-countdown' },
      timeElement(i18n, resetsAt),
    ),
  );
  return sectionNode;
}

const CURRENCY_ICON_PATHS = {
  ducats: './assets/icons/currency/ducats.png',
  credits: './assets/icons/currency/credits.png',
  steel: './assets/icons/currency/steel-essence.png',
};

function currencyIcon(kind) {
  return el('img', {
    class: `currency-icon currency-icon--${kind}`,
    src: CURRENCY_ICON_PATHS[kind],
    alt: '',
    width: 64,
    height: 64,
    attrs: { 'aria-hidden': 'true' },
  });
}

function traderPrice(kind, value, i18n) {
  const label = `${i18n.formatNumber(value)} ${i18n.t(kind === 'ducats' ? 'voidTrader.ducats' : 'voidTrader.credits')}`;
  return el('span', {
    class: `trader-price trader-price--${kind}`,
    attrs: { 'aria-label': label, title: label },
  }, currencyIcon(kind), el('span', { text: i18n.formatNumber(value) }));
}

function traderPrices(item, i18n) {
  const prices = [];
  if (item.ducats > 0) prices.push(traderPrice('ducats', item.ducats, i18n));
  if (item.credits > 0) prices.push(traderPrice('credits', item.credits, i18n));
  return prices.length ? el('span', { class: 'trader-prices' }, ...prices) : null;
}

function renderVoidTrader(model, i18n, loc) {
  const trader = model.voidTrader;
  if (!trader) {
    return section('voidTrader', i18n, 'section.voidTrader', emptyState(i18n.t('voidTrader.empty')));
  }
  const content = el('div', { class: 'void-trader' },
    el('dl', { class: 'stat-list' },
      trader.location
        ? el('div', {},
          el('dt', { text: i18n.t('voidTrader.location') }),
          el('dd', {}, localizedNode(trader.location, loc)),
        )
        : null,
    ),
    trader.active
      ? (trader.inventory.length
        ? el('ul', { class: 'trader-inventory' }, trader.inventory.map((item) => el('li', {},
          el('span', { class: 'trader-inventory__name', text: loc.item(item.name, item.uniqueName) }),
          traderPrices(item, i18n),
        )))
        : emptyState(i18n.t('voidTrader.noInventory')))
      : null,
  );
  const sectionNode = section('voidTrader', i18n, 'section.voidTrader', content, {
    count: trader.active ? trader.inventory.length : undefined,
    titleBadge: badge(
      i18n.t(trader.active ? 'voidTrader.here' : 'voidTrader.next'),
      trader.active ? 'gold' : 'muted',
    ),
  });
  sectionNode.querySelector('.section-heading')?.append(
    el('span', { class: 'module-countdown' },
      timeElement(i18n, trader.active ? trader.end : trader.activation, 'countdown'),
    ),
  );
  return sectionNode;
}

function renderSentientAnomaly(model, i18n, loc) {
  const anomaly = model.sentientOutpost;
  if (!anomaly?.active) {
    return section('sentientAnomaly', i18n, 'section.sentientAnomaly',
      emptyState(i18n.t('sentientAnomaly.empty')));
  }
  const content = el('div', { class: 'sentient-anomaly' },
    el('div', { class: 'sentient-anomaly__location' },
      localizedNode(anomaly.node, loc, 'sentient-anomaly__node'),
    ),
    el('div', { class: 'sentient-anomaly__badges' },
      anomaly.type ? badge(loc.missionType('', anomaly.type), 'blue') : null,
      anomaly.faction
        ? factionMark(loc, { faction: anomaly.faction }, { className: 'badge badge--muted' })
        : null,
    ),
  );
  const sectionNode = section('sentientAnomaly', i18n, 'section.sentientAnomaly', content);
  sectionNode.querySelector('.section-heading')?.append(
    el('span', { class: 'module-countdown' },
      timeElement(i18n, anomaly.end, 'countdown'),
    ),
  );
  return sectionNode;
}

function renderNightwave(model, i18n, loc) {
  const nightwave = model.nightwave;
  if (!nightwave || (!nightwave.daily.length && !nightwave.weekly.length)) {
    return section('nightwave', i18n, 'section.nightwave', emptyState(i18n.t('nightwave.empty')));
  }

  const list = (challenges, typeKey) => {
    if (!challenges.length) return emptyState(i18n.t('common.empty'));
    return el('ul', { class: 'challenge-list' }, challenges.map((challenge) => el('li', { class: 'challenge' },
      el('div', { class: 'challenge__head' },
        localized('strong', challenge.title, loc),
        el('span', { class: 'challenge__badges' },
          challenge.isElite ? badge(i18n.t('nightwave.elite'), 'gold') : null,
          challenge.reputation > 0 ? badge(i18n.t('nightwave.reputation', { value: i18n.formatNumber(challenge.reputation) }), 'muted') : null,
        ),
      ),
      localizedSentence('p', challenge.description, loc, 'challenge__desc'),
      challenge.end ? el('div', { class: 'challenge__foot' },
        el('span', { class: 'muted', text: i18n.t('common.endsAt') }),
        timeElement(i18n, challenge.end, 'countdown countdown--small'),
      ) : null,
    )));
  };

  const nightwaveEndMs = nightwave.end ? new Date(nightwave.end).getTime() : NaN;
  const nightwaveRemaining = nightwaveEndMs - Date.now();
  const showNightwaveEnd = Number.isFinite(nightwaveRemaining)
    && nightwaveRemaining > 0
    && nightwaveRemaining <= 14 * 86_400_000;
  const content = el('div', {},
    el('div', { class: 'nightwave-head' },
      badge(i18n.t('nightwave.season', { season: nightwave.season }), 'blue'),
      showNightwaveEnd ? el('span', { class: 'muted', text: i18n.t('nightwave.ends') }) : null,
      showNightwaveEnd ? timeElement(i18n, nightwave.end) : null,
    ),
    el('div', { class: 'nightwave-columns' },
      el('div', {},
        el('h3', { class: 'subheading', text: i18n.t('nightwave.daily') }),
        list(nightwave.daily, 'daily'),
      ),
      el('div', {},
        el('h3', { class: 'subheading', text: i18n.t('nightwave.weekly') }),
        list(nightwave.weekly, 'weekly'),
      ),
    ),
  );
  return section('nightwave', i18n, 'section.nightwave', content, {
    count: nightwave.daily.length + nightwave.weekly.length,
  });
}

function renderArbitration(model, i18n, loc) {
  const current = model.arbitration;
  const next = model.nextArbitration;
  const upcoming = model.arbitrationUpcoming || [];

  if (!current && !next) {
    return section('arbitration', i18n, 'section.arbitration',
      el('div', {},
        emptyState(i18n.t('arbitration.empty')),
        el('p', { class: 'fine-print', text: i18n.t('arbitration.note') }),
        el('a', { class: 'text-link', href: '#/arbitration', text: i18n.t('arbitration.viewSchedule') }),
      ),
    );
  }

  const content = el('div', { class: 'arbitration-module' });

  if (current) {
    content.append(el('div', { class: 'arbitration-card' },
      el('div', { class: 'arbitration-card__main' },
        el('div', { class: 'arbitration-card__head' },
          el('span', { class: 'muted', text: i18n.t('arbitration.current') }),
          el('div', { class: 'arbitration-card__time' },
            timeElement(i18n, current.end, 'countdown countdown--large'),
          ),
        ),
        el('div', { class: 'arbitration-card__title' },
          el('h3', { attrs: { title: loc.node(current.node) } }, localizedNode(current.node, loc)),
          current.type ? badge(loc.missionType(current.typeKey, current.type), 'blue') : null,
          factionMark(loc, resolveZarimanFaction(model, current), { className: 'badge badge--muted' }),
        ),
      ),
    ));
  }

  if (upcoming.length) {
    content.append(el('div', { class: 'arbitration-upcoming' },
      el('span', { class: 'label', text: i18n.t('arbitration.upcoming') }),
      el('ul', { class: 'arbitration-list' }, upcoming.map((item) => el('li', {},
        el('time', { datetime: item.activation, text: i18n.formatClock(item.activation) }),
        localizedNode(item.node, loc, 'arbitration-list__node'),
        el('span', { class: 'arbitration-list__tags' },
          item.type ? badge(loc.missionType(item.typeKey, item.type), 'blue') : null,
          factionMark(loc, resolveZarimanFaction(model, item), { className: 'badge badge--muted' }),
        ),
        timeElement(i18n, item.activation, 'countdown countdown--small'),
      ))),
    ));
  }

  content.append(el('a', { class: 'text-link', href: '#/arbitration', text: i18n.t('arbitration.viewSchedule') }));
  return section('arbitration', i18n, 'section.arbitration', content);
}

function rewardChips(values) {
  if (!values.length) return null;
  return el('ul', { class: 'reward-list' }, values.map((value) => el('li', { text: value })));
}

function renderAlerts(model, i18n, loc) {
  if (!model.alerts.length) {
    return section('alerts', i18n, 'section.alerts', emptyState(i18n.t('alerts.empty')));
  }
  const list = el('div', { class: 'stack' }, model.alerts.map((alert) => el('article', { class: 'alert-card' },
    el('div', { class: 'alert-card__head' },
      timeElement(i18n, alert.end, 'countdown countdown--small'),
    ),
    localizedNode(alert.node, loc, 'alert-card__node'),
    el('div', { class: 'alert-card__summary' },
      badge(loc.missionType(alert.typeKey, alert.type), 'blue'),
      factionMark(loc, resolveZarimanFaction(model, alert), { className: 'badge badge--muted' }),
    ),
    alert.minLevel || alert.maxLevel
      ? el('div', { class: 'alert-card__level muted', text: i18n.t('alerts.level', { min: alert.minLevel, max: alert.maxLevel }) })
      : null,
    el('div', { class: 'alert-card__reward' },
      el('span', { class: 'label', text: i18n.t('alerts.reward') }),
      rewardChips(loc.reward(alert.reward)) || el('span', { class: 'muted', text: i18n.t('common.notAvailable') }),
    ),
  )));
  return section('alerts', i18n, 'section.alerts', list, { count: model.alerts.length });
}

function sideLabel(i18n, sideKey) {
  return i18n.t(`invasions.${sideKey}`);
}

function resolveZarimanFaction(model, item, node = item?.node) {
  const location = String(node || '');
  const source = `${item?.faction || ''} ${item?.factionKey || ''}`;
  if (!/zariman|扎里曼/i.test(location) || !/crossfire|双方交战|多方交战/i.test(source)) {
    return item;
  }
  const cycle = model.cycles?.find((entry) => entry.id === 'zariman');
  if (cycle?.state === 'corpus') {
    return { ...item, faction: 'Corpus', factionKey: 'FC_CORPUS' };
  }
  if (cycle?.state === 'grineer') {
    return { ...item, faction: 'Grineer', factionKey: 'FC_GRINEER' };
  }
  return item;
}

function renderInvasions(model, i18n, loc) {
  if (!model.invasions.length) {
    return section('invasions', i18n, 'section.invasions', emptyState(i18n.t('invasions.empty')));
  }
  const list = el('div', { class: 'stack' }, model.invasions.map((invasion) => {
    const sides = [
      { key: 'attacker', data: invasion.attacker },
      { key: 'defender', data: invasion.defender },
    ];
    return el('article', { class: 'invasion-card' },
      el('div', { class: 'invasion-card__head' },
        localizedNode(invasion.node, loc, 'invasion-card__node'),
      ),
      el('div', { class: 'invasion-sides' }, sides.map(({ key, data }) => el('div', { class: 'invasion-side' },
        el('span', { class: 'label', text: sideLabel(i18n, key) }),
        el('strong', {}, factionMark(loc, resolveZarimanFaction(model, data, invasion.node), { node: invasion.node })),
        data.reward.items.length || data.reward.credits
          ? rewardChips(loc.reward(data.reward))
          : el('span', { class: 'muted', text: i18n.t('common.notAvailable') }),
      ))),
      el('div', { class: 'invasion-progress' },
        el('div', { class: 'invasion-progress__label' },
          el('span', { text: i18n.t('invasions.progress') }),
          el('span', { text: `${Math.round(invasion.completion)}%` }),
        ),
        meter(invasion.completion, i18n.t('invasions.progress'), invasion.completion >= 100 ? 'ok' : ''),
      ),
    );
  }));
  return section('invasions', i18n, 'section.invasions', list, { count: model.invasions.length });
}

function renderActivities(model, i18n, loc) {
  const eventCards = model.events.map((event) => el('article', { class: 'event-card' },
    el('div', { class: 'event-card__head' },
      localized('h3', event.title || i18n.t('live.untitled'), loc),
      event.end ? timeElement(i18n, event.end, 'countdown countdown--small') : null,
    ),
    event.progress != null
      ? el('div', { class: 'event-card__progress' },
        meter(event.progress, i18n.t('live.progress')),
      )
      : null,
  ));
  if (!eventCards.length) {
    return section('events', i18n, 'section.events', emptyState(i18n.t('live.empty')));
  }
  return section('events', i18n, 'section.events',
    el('div', {
      class: `event-list${eventCards.length >= 3 ? ' event-list--three' : ''}`,
    }, ...eventCards),
    { count: eventCards.length },
  );
}

const ARCHON_SHARDS = [
  { pattern: /amar|欺谋狼主/i, slug: 'crimson', labelKey: 'archon.shardCrimson' },
  { pattern: /boreal|诡文枭主/i, slug: 'azure', labelKey: 'archon.shardAzure' },
  { pattern: /nira|混沌蛇主/i, slug: 'amber', labelKey: 'archon.shardAmber' },
];

function archonShardMark(i18n, boss) {
  const shard = ARCHON_SHARDS.find((entry) => entry.pattern.test(String(boss || '')));
  if (!shard) return null;
  return el('span', { class: 'badge badge--muted archon-shard' },
    el('span', {
      class: `shard-icon shard-icon--${shard.slug}`,
      attrs: { 'aria-hidden': 'true' },
    }),
    el('span', { text: i18n.t(shard.labelKey) }),
  );
}

function renderSortieLike({ model, i18n, loc, key, titleKey, emptyKey }) {
  const data = model[key];
  if (!data) return section(key, i18n, titleKey, emptyState(i18n.t(emptyKey)));
  const content = el('div', {},
    el('div', { class: 'run-head' },
      el('div', {},
        el('div', { class: 'run-head__title' },
          localized('h3', data.boss, loc),
          factionMark(loc, resolveZarimanFaction(model, data, data.missions?.[0]?.node), {
            className: 'badge badge--muted',
            node: data.missions?.[0]?.node,
          }),
          key === 'archon' ? archonShardMark(i18n, data.boss) : null,
        ),
      ),
    ),
    el('ol', { class: 'mission-list' }, data.missions.map((mission, index) => el('li', { class: 'mission' },
      el('span', { class: 'mission__index', text: String(index + 1).padStart(2, '0') }),
      el('div', { class: 'mission__body' },
        el('div', { class: 'mission__head' },
          badge(loc.missionType(mission.typeKey, mission.type), 'blue'),
          localizedNode(mission.node, loc, 'mission__node'),
        ),

      ),
    ))),
  );
  const sectionNode = section(key, i18n, titleKey, content, { count: data.missions.length });
  if (data.end) {
    sectionNode.querySelector('.section-heading')?.append(
      el('span', { class: 'module-countdown' },
        timeElement(i18n, data.end, 'countdown'),
      ),
    );
  }
  return sectionNode;
}

function circuitChoiceName(loc, name, weapon = false) {
  const spaced = String(name || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  if (weapon) {
    const match = findRivenWeapon(spaced);
    if (match) return loc.isZh ? match.zh : match.en;
  }
  return loc.item(spaced) || String(name || '');
}

function circuitCanonical(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function circuitCurrentGroup(kind, circuit) {
  const groups = CIRCUIT_ROTATION[kind] || [];
  const selected = new Set((kind === 'warframes' ? circuit.warframes : circuit.incarnons)
    .map(circuitCanonical));
  return groups.find((group) => group.names.length === selected.size
    && group.names.every((name) => selected.has(circuitCanonical(name)))) || null;
}

function openCircuitRotation(kind, circuit, i18n, loc) {
  const groups = CIRCUIT_ROTATION[kind] || [];
  const current = circuitCurrentGroup(kind, circuit);
  const titleId = `circuit-rotation-${kind}`;
  const title = i18n.t(kind === 'warframes' ? 'circuit.warframesRotation' : 'circuit.incarnonsRotation');
  const dialog = el('dialog', {
    class: 'circuit-dialog',
    attrs: { 'aria-labelledby': titleId, closedby: 'any' },
  },
    el('div', { class: 'circuit-dialog__head' },
      el('h1', { id: titleId, text: title }),
      el('button', {
        type: 'button',
        class: 'circuit-dialog__close',
        text: '×',
        attrs: { 'aria-label': i18n.t('circuit.close'), autofocus: '' },
        onclick: () => dialog.close(),
      }),
    ),
    el('div', {
      class: 'circuit-dialog__body',
      attrs: { tabindex: '0', role: 'region', 'aria-labelledby': titleId },
    },
      el('ol', { class: 'circuit-rotation-list' }, groups.map((group) => {
        const isCurrent = group === current;
        return el('li', { class: isCurrent ? 'is-current' : null },
          el('span', { class: 'circuit-rotation__names' },
            group.names.map((name) => el('span', {
              text: circuitChoiceName(loc, name, kind === 'incarnons'),
            })),
          ),
          isCurrent ? badge(i18n.t('circuit.current'), 'gold') : null,
        );
      })),
    ),
  );
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

function renderCircuit(model, i18n, loc) {
  const circuit = model.circuit;
  if (!circuit || (!circuit.warframes.length && !circuit.incarnons.length)) {
    return section('circuit', i18n, 'section.circuit', emptyState(i18n.t('circuit.empty')));
  }
  const group = (titleKey, items, kind) => el('div', { class: 'circuit-group' },
    el('div', { class: 'circuit-group__head' },
      el('h3', { class: 'subheading', text: i18n.t(titleKey) }),
      el('button', {
        type: 'button',
        class: 'circuit-view-button',
        text: i18n.t('circuit.viewRotation'),
        onclick: () => openCircuitRotation(kind, circuit, i18n, loc),
      }),
    ),
    items.length
      ? el('ul', { class: 'circuit-list' }, items.map((name) => el('li', {
        class: 'circuit-item',
        text: circuitChoiceName(loc, name, kind === 'incarnons'),
      })))
      : emptyState(i18n.t('common.notAvailable')),
  );
  const content = el('div', { class: 'circuit-module' },
    group('circuit.warframes', circuit.warframes, 'warframes'),
    group('circuit.incarnons', circuit.incarnons, 'incarnons'),
  );
  const sectionNode = section('circuit', i18n, 'section.circuit', content, {
    count: circuit.warframes.length + circuit.incarnons.length,
  });
  if (model.weeklyReset) {
    sectionNode.querySelector('.section-heading')?.append(
      el('span', { class: 'module-countdown module-countdown--below' },
        timeElement(i18n, model.weeklyReset),
      ),
    );
  }
  return sectionNode;
}

function steelPathOffering(loc, item, i18n) {
  return el('li', {},
    el('span', { class: 'steel-path-item__name', text: loc.item(item.name) }),
    el('span', { class: 'steel-path-item__cost' },
      currencyIcon('steel'),
      el('span', { text: i18n.t('steelPath.cost', { cost: i18n.formatNumber(item.cost) }) }),
    ),
  );
}

function steelPathJobs(steelPath, loc) {
  const schedule = resolveSteelPathIncursions(new Date());
  return schedule
    ? schedule.nodes.map((job) => {
      const en = job.en || [];
      return {
        name: loc.node(en[0] || job.id || ''),
        type: loc.missionType('', en[1] || ''),
        faction: en[2] || '',
      };
    })
    : (steelPath.incursions?.jobs || []).map((job) => ({
      name: job.node || '',
      type: job.type || job.missionType || '',
      faction: job.faction || '',
      factionKey: job.factionKey || '',
    }));
}

function renderSteelPathShop(model, i18n, loc) {
  const steelPath = model.steelPath;
  if (!steelPath) {
    return section('steelPathShop', i18n, 'section.steelPathShop', emptyState(i18n.t('steelPath.empty')));
  }
  const rotation = steelPath.rotation || [];
  const current = steelPath.currentReward;
  const rotationBlock = rotation.length
    ? el('div', { class: 'steel-path-rotation' },
      el('ol', { class: 'steel-path-list' }, rotation.map((item) => {
        const node = steelPathOffering(loc, item, i18n);
        if (current && item.name === current.name) node.classList.add('is-current');
        return node;
      })),
    )
    : emptyState(i18n.t('steelPath.empty'));
  const sectionNode = section('steelPathShop', i18n, 'section.steelPathShop', rotationBlock, { count: rotation.length });
  if (steelPath.expiry) {
    sectionNode.querySelector('.section-heading')?.append(
      el('span', { class: 'module-countdown' },
        timeElement(i18n, steelPath.expiry, 'countdown'),
      ),
    );
  }
  return sectionNode;
}

function renderSteelPathIncursions(model, i18n, loc) {
  const steelPath = model.steelPath;
  if (!steelPath) {
    return section('steelPathIncursions', i18n, 'section.steelPathIncursions', emptyState(i18n.t('steelPath.empty')));
  }
  const jobs = steelPathJobs(steelPath, loc);
  const content = el('div', { class: 'steel-path-incursions' },
    jobs.length
      ? el('ul', { class: 'steel-path-list steel-path-list--incursions' }, jobs.slice(0, 7).map((job) => el('li', {},
        el('span', { class: 'steel-path-item__name', text: job.name }),
        el('span', { class: 'steel-path-item__badges' },
          job.type ? badge(job.type, 'blue') : null,
          job.faction
            ? factionMark(loc, resolveZarimanFaction(model, { faction: job.faction, factionKey: job.factionKey }, job.name), {
              className: 'badge badge--muted',
              node: job.name,
            })
            : null,
        ),
      )))
      : emptyState(i18n.t('steelPath.incursionEmpty')),
  );
  const sectionNode = section('steelPathIncursions', i18n, 'section.steelPathIncursions', content, { count: jobs.length });
  if (steelPath.incursions?.expiry) {
    sectionNode.querySelector('.section-heading')?.append(
      el('span', { class: 'module-countdown' },
        timeElement(i18n, steelPath.incursions.expiry, 'countdown'),
      ),
    );
  }
  return sectionNode;
}

function renderArchimedea(model, i18n, loc, kind) {
  const key = kind === 'temporal' ? 'archimedeaTemporal' : 'archimedeaDeep';
  const titleKey = `section.${key}`;
  const archimedea = model.archimedeas.find((entry) => entry.kind === kind);
  if (!archimedea) {
    return section(key, i18n, titleKey, emptyState(i18n.t('archimedea.empty')));
  }

  const personalBlock = archimedea.personalModifiers.length
    ? el('div', { class: 'archimedea-block archimedea-block--personal' },
      el('span', { class: 'label', text: i18n.t('archimedea.personal') }),
      el('ul', { class: 'modifier-list' }, archimedea.personalModifiers.map((modifier) => {
        const description = loc.personal(modifier.key, 'description', modifier.description);
        return el('li', {},
          marked('strong', loc.personal(modifier.key, 'name', modifier.name), loc),
          description
            ? marked('span', description, loc, 'fine-print')
            : el('span', { class: 'fine-print muted', text: i18n.t('archimedea.valueUnavailable') }),
        );
      })),
    )
    : null;
  const content = el('div', { class: 'archimedea-grid archimedea-grid--single' },
    el('article', { class: `archimedea-card archimedea-card--${kind}` },
      personalBlock,
      el('div', { class: 'archimedea-missions' }, archimedea.missions.map((mission, index) => el('div', { class: 'archimedea-mission' },
        el('div', { class: 'archimedea-mission__head' },
          el('span', { class: 'mission__index', text: String(index + 1).padStart(2, '0') }),
          badge(loc.missionType(mission.missionTypeKey, mission.missionType), 'blue'),
          kind === 'deep'
            ? factionMark(loc, { factionKey: 'FC_MURMUR', faction: 'The Murmur' }, { className: 'badge badge--muted' })
            : factionMark(loc, resolveZarimanFaction(model, mission), { className: 'badge badge--muted' }),
        ),
        mission.deviation.name ? (() => {
          const description = loc.conquest(kind, mission.deviation.key, 'description', mission.deviation.description);
          return el('div', { class: 'archimedea-block' },
            el('span', { class: 'label', text: i18n.t('archimedea.deviation') }),
            marked('strong', loc.conquest(kind, mission.deviation.key, 'name', mission.deviation.name), loc),
            description ? marked('p', description, loc, 'fine-print') : null,
          );
        })() : null,
        mission.risks.length ? el('div', { class: 'archimedea-block' },
          el('span', { class: 'label', text: i18n.t('archimedea.risks') }),
          el('ul', { class: 'risk-list' }, mission.risks.map((risk) => {
            const description = loc.conquest('conditions', risk.key, 'description', risk.description);
            return el('li', {},
              el('span', { class: 'risk-title' },
                marked('strong', loc.conquest('conditions', risk.key, 'name', risk.name), loc),
                risk.isHard ? badge(i18n.t('archimedea.hard'), 'gold') : null,
              ),
              description ? marked('span', description, loc, 'fine-print') : null,
            );
          })),
        ) : null,
      ))),
    ),
  );
  const sectionNode = section(key, i18n, titleKey, content);
  if (archimedea.end) {
    sectionNode.querySelector('.section-heading')?.append(
      el('span', { class: 'module-countdown module-countdown--below' },
        timeElement(i18n, archimedea.end, 'countdown'),
      ),
    );
  }
  return sectionNode;
}

function renderClanWeekly(model, i18n, loc) {
  const weeks = Array.isArray(model.clanWeekly?.weeks) ? model.clanWeekly.weeks : [];
  const titleBadge = badge(i18n.t('clanWeekly.weekly'), 'blue');
  if (!weeks.length) {
    return section('clanWeekly', i18n, 'section.clanWeekly',
      emptyState(i18n.t('clanWeekly.empty')), { titleBadge });
  }
  const content = el('div', { class: 'clan-weekly-weeks' }, weeks.map((week, index) => {
    const weekNumber = week.week == null
      ? ''
      : i18n.t('clanWeekly.weekNumber', { week: i18n.formatNumber(week.week) });
    const title = index === 0
      ? i18n.t('clanWeekly.currentWeek')
      : index === 1
        ? i18n.t('clanWeekly.nextWeek')
        : weekNumber;
    const rewards = (week.rewards || []).map((reward) => {
      const points = reward.pointsRequired == null
        ? '—'
        : i18n.formatNumber(reward.pointsRequired);
      const count = reward.count == null ? '—' : i18n.formatNumber(reward.count);
      return el('li', {
        text: i18n.t('clanWeekly.reward', {
          points,
          count,
          item: loc.item(reward.reward, reward.uniqueName),
        }),
      });
    });
    return el('article', { class: 'clan-weekly-week' },
      el('div', { class: 'clan-weekly-week__head' },
        el('h3', { text: title }),
        weekNumber ? badge(weekNumber, 'muted') : null,
      ),
      el('div', { class: 'clan-weekly-week__region' },
        el('span', { class: 'label', text: i18n.t('clanWeekly.bonusRegion') }),
        el('strong', { text: loc.item(week.bonusRegion, week.regionUniqueName) }),
      ),
      rewards.length ? el('ul', { class: 'reward-list' }, rewards) : null,
    );
  }));
  const sectionNode = section('clanWeekly', i18n, 'section.clanWeekly', content, { titleBadge });
  if (Number.isFinite(Date.parse(model.clanWeekly?.updatedAt))) {
    sectionNode.append(el('div', {
      class: 'clan-weekly-updated',
      text: i18n.t('clanWeekly.updatedAt', {
        time: i18n.formatDateTime(model.clanWeekly.updatedAt),
      }),
    }));
  }
  return sectionNode;
}

const FISSURE_FILTER_STATE = new Map();
const FISSURE_TIER_ORDER = ['Lith', 'Meso', 'Neo', 'Axi', 'Requiem', 'Omnia'];

function renderFissureModule(model, i18n, loc, key, itemsKey, titleKey) {
  const items = model.fissures[itemsKey] || [];
  if (!items.length) return section(key, i18n, titleKey, emptyState(i18n.t('fissure.empty')));

  const tierValues = new Map();
  const typeValues = new Map();
  for (const fissure of items) {
    if (fissure.tierKey || fissure.tier) {
      tierValues.set(fissure.tierKey || fissure.tier, loc.tier(fissure.tierKey, fissure.tier));
    }
    if (fissure.missionTypeKey || fissure.missionType) {
      typeValues.set(
        fissure.missionTypeKey || fissure.missionType,
        loc.missionType(fissure.missionTypeKey, fissure.missionType),
      );
    }
  }
  const tierRank = new Map(FISSURE_TIER_ORDER.map((tier, index) => [tier, index]));
  const sortedTiers = [...tierValues.entries()].sort((left, right) => {
    const rank = (tierRank.get(left[0]) ?? 999) - (tierRank.get(right[0]) ?? 999);
    return rank || left[1].localeCompare(right[1], i18n.locale);
  });
  const sortedTypes = [...typeValues.entries()].sort((left, right) => (
    left[1].localeCompare(right[1], i18n.locale)
  ));

  const saved = FISSURE_FILTER_STATE.get(key) || {};
  const tierSelect = el('select', {
    class: 'fissure-filter__select',
    id: `${key}-tier-filter`,
    attrs: { 'aria-label': i18n.t('fissure.filterTier') },
  },
    el('option', { value: '', text: i18n.t('fissure.allTiers') }),
    ...sortedTiers.map(([value, label]) => el('option', { value, text: label })),
  );
  const typeSelect = el('select', {
    class: 'fissure-filter__select',
    id: `${key}-type-filter`,
    attrs: { 'aria-label': i18n.t('fissure.filterType') },
  },
    el('option', { value: '', text: i18n.t('fissure.allTypes') }),
    ...sortedTypes.map(([value, label]) => el('option', { value, text: label })),
  );
  tierSelect.value = sortedTiers.some(([value]) => value === saved.tier) ? saved.tier : '';
  typeSelect.value = sortedTypes.some(([value]) => value === saved.type) ? saved.type : '';

  const listHost = el('div', { class: 'fissure-results' });
  const filters = el('div', { class: 'fissure-filters' },
    el('label', { class: 'fissure-filter', for: `${key}-tier-filter` },
      el('span', { class: 'label', text: i18n.t('fissure.filterTier') }),
      tierSelect,
    ),
    el('label', { class: 'fissure-filter', for: `${key}-type-filter` },
      el('span', { class: 'label', text: i18n.t('fissure.filterType') }),
      typeSelect,
    ),
  );

  function renderFissureList() {
    const tier = tierSelect.value;
    const type = typeSelect.value;
    FISSURE_FILTER_STATE.set(key, { tier, type });
    const filtered = items.filter((fissure) => (
      (!tier || (fissure.tierKey || fissure.tier) === tier)
      && (!type || (fissure.missionTypeKey || fissure.missionType) === type)
    ));
    if (!filtered.length) {
      listHost.replaceChildren(emptyState(i18n.t('fissure.noMatch')));
      return;
    }
    listHost.replaceChildren(el('ul', { class: 'fissure-list' }, filtered.map((fissure) => {
      const soon = fissure.remainingMs > 0 && fissure.remainingMs < 5 * 60 * 1000;
      return el('li', { class: `fissure${soon ? ' fissure--soon' : ''}` },
        el('div', { class: 'fissure__top' },
          el('div', { class: 'fissure__identity' },
            badge(loc.tier(fissure.tierKey, fissure.tier), 'gold'),
            badge(loc.missionType(fissure.missionTypeKey, fissure.missionType), 'blue'),
            factionMark(loc, resolveZarimanFaction(model, { factionKey: fissure.enemyKey, faction: fissure.enemy }, fissure.node), {
              className: 'badge badge--muted fissure__faction',
              node: fissure.node,
            }),
          ),
          soon ? el('div', { class: 'fissure__soon' },
            badge(i18n.t('fissure.endingSoon'), 'danger'),
          ) : null,
        ),
        el('div', { class: 'fissure__meta' },
          localizedNode(fissure.node, loc, 'fissure__node'),
          timeElement(i18n, fissure.end, 'countdown countdown--small'),
        ),
      );
    })));
  }

  tierSelect.addEventListener('change', renderFissureList);
  typeSelect.addEventListener('change', renderFissureList);
  renderFissureList();

  return section(
    key,
    i18n,
    titleKey,
    el('div', { class: 'fissure-panel' }, filters, listHost),
  );
}

function renderLoading(i18n) {
  return el('div', { class: 'loading-panel', attrs: { role: 'status' } },
    icon('refresh', 'icon icon--spin'),
    el('p', { text: i18n.t('live.loading') }),
  );
}

function renderError(i18n, message) {
  return el('div', { class: 'error-panel', attrs: { role: 'alert' } },
    icon('alert', 'icon'),
    el('div', {},
      el('h2', { text: i18n.t('live.errorTitle') }),
      el('p', { text: i18n.t('live.errorBody') }),
      message ? el('p', { class: 'fine-print', text: message }) : null,
    ),
  );
}

export function createLivePage({ i18n, loc, model = null, meta = null, error = null, region = 'global', onRefresh, onRegionChange }) {
  let currentModel = model;
  let currentMeta = meta;
  let currentError = error;
  let loading = false;
  let remoteWeaponStores = getCachedRemoteWeaponStores();
  let weaponStoresAlive = true;
  let weaponStoresLoading = false;
  let weaponStoresLoadedAt = 0;
  let layoutOrder = loadLayoutOrder();
  let currentModules = null;
  let currentWarning = null;
  let masonryFrame = 0;
  const headingMetricCache = new Map();
  let widthOverrides = loadLayoutWidths();
  let heightOverrides = loadLayoutHeights();
  let adaptiveLayout = loadAdaptiveLayout();
  let hiddenModules = loadHiddenModules();
  let completedModules = loadCompletedModules();
  let greenScreenConfig = loadGreenScreenConfig();
  let greenScreenDialog = null;
  let groups = loadTabGroups();
  let horizontalGroups = loadHorizontalGroups();
  let currentGroups = new Map();
  const groupRuntimes = new Map();
  let groupSequence = 0;
  let groupTicker = 0;
  let completedTimer = 0;
  let editorOpen = false;
  let dragKey = null;
  let dragStartOrder = null;
  let dragSourceNode = null;
  let dragPointerX = 0;
  let dragPointerY = 0;
  let autoScrollFrame = 0;
  let pointerDragCleanup = null;
  let resizeState = null;
  let mergeTarget = null;
  let mergeCandidate = null;
  let mergeHoldTimer = 0;
  let reorderCandidate = null;
  let tabDrag = null;
  let tabPointerDrag = null;
  const pagedWheelLocks = new WeakMap();
  const moduleScrollSnapTimers = new WeakMap();
  const AUTO_SCROLL_EDGE = 96;
  const AUTO_SCROLL_MAX = 8;
  const PAGED_WHEEL_COOLDOWN_MS = 320;

  const refreshLabel = el('span', { text: i18n.t('live.refresh') });
  const refreshButton = el('button', {
    class: 'button button--primary live-refresh-button',
    type: 'button',
    onClick: () => onRefresh?.(),
  }, icon('refresh', 'icon'), refreshLabel);

  const layoutLabel = el('span', { text: i18n.t('layout.customize') });
  const layoutButton = el('button', {
    class: 'button button--ghost',
    type: 'button',
    attrs: { 'aria-expanded': 'false', 'aria-controls': 'layout-editor' },
  }, icon('layout', 'icon'), layoutLabel);
  const greenScreenButton = el('button', {
    class: 'button button--ghost',
    type: 'button',
    text: i18n.t('greenScreen.enter'),
  });
  const greenScreenOptionsButton = el('button', {
    class: 'button button--ghost',
    type: 'button',
    text: i18n.t('greenScreen.options'),
    attrs: {
      'aria-haspopup': 'dialog',
      'aria-controls': 'green-screen-dialog',
      'aria-expanded': 'false',
    },
  });

  const statusHost = el('div', { class: 'live-status', attrs: { role: 'status', 'aria-live': 'polite' } });
  const serverStartHint = el('span', {
    class: 'server-start-hint',
    hidden: true,
    attrs: { role: 'status', 'aria-live': 'polite' },
  });
  const body = el('div', { class: 'live-body' });
  const layoutList = el('ol', { class: 'layout-list' });
  const layoutStatus = el('p', { class: 'layout-status', attrs: { role: 'status', 'aria-live': 'polite' } });

  const resetLayoutButton = el('button', {
    class: 'button button--ghost',
    type: 'button',
    text: i18n.t('layout.reset'),
  });
  const showCompletedButton = el('button', {
    class: 'button button--ghost',
    type: 'button',
    text: i18n.t('layout.showCompleted'),
  });
  const showAllButton = el('button', {
    class: 'button button--ghost',
    type: 'button',
    text: i18n.t('layout.showAll'),
  });
  const closeLayoutButton = el('button', {
    class: 'button button--ghost',
    type: 'button',
    text: i18n.t('layout.close'),
  });
  const layoutModeSwitch = el('div', {
    class: 'switch-group layout-mode-switch',
    attrs: { role: 'group', 'aria-label': i18n.t('layout.arrangement') },
  },
    el('button', {
      type: 'button',
      text: i18n.t('layout.compact'),
      attrs: { 'aria-pressed': 'true' },
      class: 'is-active',
    }),
    el('button', {
      type: 'button',
      text: i18n.t('layout.aligned'),
      attrs: { 'aria-pressed': 'false' },
    }),
  );
  const adaptiveControl = el('div', { class: 'layout-mode' },
    el('span', { class: 'label', text: i18n.t('layout.arrangement') }),
    layoutModeSwitch,
  );

  function syncAdaptiveButton() {
    const [compactButton, alignedButton] = layoutModeSwitch.querySelectorAll('button');
    compactButton.classList.toggle('is-active', adaptiveLayout);
    compactButton.setAttribute('aria-pressed', String(adaptiveLayout));
    alignedButton.classList.toggle('is-active', !adaptiveLayout);
    alignedButton.setAttribute('aria-pressed', String(!adaptiveLayout));
  }

  function setAdaptiveLayout(enabled) {
    if (adaptiveLayout === enabled) return;
    adaptiveLayout = enabled;
    saveAdaptiveLayout(adaptiveLayout);
    syncAdaptiveButton();
    applyLayout();
    announceSaved();
  }

  const regionSwitch = el('div', {
    class: 'switch-group region-switch',
    attrs: { role: 'group', 'aria-label': i18n.t('region.label') },
  },
    el('button', {
      type: 'button',
      dataset: { region: 'global' },
      text: i18n.t('region.global'),
      attrs: { 'aria-pressed': region === 'global' ? 'true' : 'false' },
      class: region === 'global' ? 'is-active' : '',
      onclick: () => onRegionChange?.('global'),
    }),
    el('button', {
      type: 'button',
      dataset: { region: 'cn' },
      text: i18n.t('region.cn'),
      attrs: { 'aria-pressed': region === 'cn' ? 'true' : 'false' },
      class: region === 'cn' ? 'is-active' : '',
      onclick: () => onRegionChange?.('cn'),
    }),
  );

  const layoutEditor = el('section', {
    class: 'layout-editor',
    id: 'layout-editor',
    hidden: true,
    attrs: { 'aria-labelledby': 'layout-title' },
  },
    el('div', { class: 'layout-editor__head' },
      el('div', {},
        el('h2', { id: 'layout-title', text: i18n.t('layout.title') }),
        el('p', { id: 'layout-hint', class: 'section-hint', text: i18n.t('layout.hint') }),
      ),
      el('div', { class: 'layout-editor__actions' },
        adaptiveControl,
        showCompletedButton,
        showAllButton,
        resetLayoutButton,
        closeLayoutButton,
      ),
    ),
    layoutList,
    layoutStatus,
  );

  const page = el('div', { class: 'live-page' },
    el('div', { class: 'page-heading page-heading--live' },
      el('p', { class: 'eyebrow', text: i18n.t('live.eyebrow') }),
      el('div', { class: 'page-heading__title' },
        el('h1', { text: i18n.t('live.title') }),
        regionSwitch,
      ),
      el('div', { class: 'page-heading__actions' },
        el('div', { class: 'live-heading-actions' },
          refreshButton,
          layoutButton,
          greenScreenButton,
          greenScreenOptionsButton,
        ),
        serverStartHint,
      ),
    ),
    statusHost,
    layoutEditor,
    body,
  );

  function setEditorOpen(open) {
    editorOpen = Boolean(open);
    layoutEditor.hidden = !editorOpen;
    layoutButton.setAttribute('aria-expanded', String(editorOpen));
    if (!editorOpen) {
      endResize(false);
      endDrag(true);
      if (!isGreenScreenActive()) layoutButton.focus({ preventScroll: true });
    }
    syncModuleEditing();
  }

  layoutButton.addEventListener('click', () => {
    setEditorOpen(layoutEditor.hidden);
  });
  layoutModeSwitch.querySelectorAll('button').forEach((button, index) => {
    button.addEventListener('click', () => setAdaptiveLayout(index === 0));
  });
  showCompletedButton.addEventListener('click', showCompletedModules);
  showAllButton.addEventListener('click', showAllModules);
  closeLayoutButton.addEventListener('click', () => setEditorOpen(false));

  function renderGreenScreenOptions() {
    const config = greenScreenConfig;
    const defaultAll = !config.onlySelected && config.modules.length === 0;
    const selected = new Set(config.modules);
    const moduleInputs = new Map();
    const moduleRows = layoutOrder.map((key) => {
      const module = MODULE_BY_KEY.get(key);
      if (!module) return null;
      const checked = config.modules.length ? selected.has(key) : defaultAll;
      const input = el('input', {
        type: 'checkbox',
        value: key,
        checked,
        dataset: { greenModule: key },
      });
      moduleInputs.set(key, input);
      return el('label', { class: 'green-module-option' },
        input,
        el('span', { text: i18n.t(module.labelKey) }),
      );
    }).filter(Boolean);
    const onlySelectedInput = el('input', {
      type: 'checkbox',
      checked: config.onlySelected,
    });
    onlySelectedInput.addEventListener('change', () => {
      if (!onlySelectedInput.checked) return;
      if ([...moduleInputs.values()].every((input) => !input.checked)) {
        for (const input of moduleInputs.values()) input.checked = true;
      }
    });
    const closeButton = el('button', {
      type: 'button',
      class: 'color-dialog__close',
      attrs: { 'aria-label': i18n.t('greenScreen.close') },
    }, icon('close', 'icon'));
    closeButton.addEventListener('click', () => greenScreenDialog.close());
    const cancelButton = el('button', {
      type: 'button',
      class: 'button button--ghost',
      text: i18n.t('greenScreen.cancel'),
    });
    cancelButton.addEventListener('click', () => greenScreenDialog.close());
    const saveButton = el('button', {
      type: 'button',
      class: 'button button--primary',
      text: i18n.t('greenScreen.save'),
    });
    saveButton.addEventListener('click', () => {
      const modules = [...moduleInputs.entries()]
        .filter(([, input]) => input.checked)
        .map(([key]) => key);
      greenScreenConfig = normalizeGreenScreenConfig({
        onlySelected: onlySelectedInput.checked,
        modules,
      }, [...MODULE_BY_KEY.keys()]);
      saveGreenScreenConfig(greenScreenConfig);
      greenScreenDialog.close();
      if (isGreenScreenActive()) applyLayout();
    });
    greenScreenDialog.replaceChildren(
      el('div', { class: 'color-dialog__layout' },
        el('div', { class: 'color-dialog__head' },
          el('div', { class: 'color-dialog__heading' },
            el('div', { class: 'color-dialog__title' },
              el('h2', {
                id: 'green-screen-dialog-title',
                text: i18n.t('greenScreen.settingsTitle'),
              }),
            ),
            el('p', {
              class: 'color-dialog__description',
              id: 'green-screen-dialog-description',
              text: i18n.t('greenScreen.settingsDescription'),
            }),
          ),
          closeButton,
        ),
        el('div', { class: 'color-dialog__body' },
          el('label', { class: 'green-screen-only' },
            onlySelectedInput,
            el('span', { text: i18n.t('greenScreen.onlySelected') }),
          ),
          el('p', { class: 'green-screen-note', text: i18n.t('greenScreen.hiddenNote') }),
          el('fieldset', { class: 'green-module-fieldset' },
            el('legend', { text: i18n.t('greenScreen.modules') }),
            el('div', { class: 'green-module-grid' }, ...moduleRows),
          ),
        ),
        el('div', { class: 'color-dialog__footer' },
          cancelButton,
          saveButton,
        ),
      ),
    );
  }

  function openGreenScreenOptions() {
    if (!greenScreenDialog) {
      greenScreenDialog = el('dialog', {
        id: 'green-screen-dialog',
        class: 'color-dialog green-dialog',
        attrs: {
          'aria-labelledby': 'green-screen-dialog-title',
          'aria-describedby': 'green-screen-dialog-description',
        },
      });
      greenScreenDialog.addEventListener('close', () => {
        greenScreenOptionsButton.setAttribute('aria-expanded', 'false');
      });
      greenScreenDialog.addEventListener('click', (event) => {
        if (event.target === greenScreenDialog) greenScreenDialog.close();
      });
      document.body.append(greenScreenDialog);
    }
    if (greenScreenDialog.open) return;
    renderGreenScreenOptions();
    greenScreenDialog.showModal();
    greenScreenOptionsButton.setAttribute('aria-expanded', 'true');
    greenScreenDialog.querySelector('.green-screen-only input')?.focus({ preventScroll: true });
  }

  greenScreenButton.addEventListener('click', () => {
    if (isGreenScreenActive()) {
      setGreenScreenActive(false);
      return;
    }
    setGreenScreenActive(true);
  });
  greenScreenOptionsButton.addEventListener('click', openGreenScreenOptions);

  function onDocumentDragOver(event) {
    if (tabDrag) {
      if (Number.isFinite(event.clientX)) tabDrag.x = event.clientX;
      if (Number.isFinite(event.clientY)) tabDrag.y = event.clientY;
      updateTabDropIndicator(tabDrag, tabDrag.x, tabDrag.y);
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      event.preventDefault();
      return;
    }
    if (!dragKey) return;
    dragPointerX = Number.isFinite(event.clientX) ? event.clientX : dragPointerX;
    dragPointerY = Number.isFinite(event.clientY) ? event.clientY : dragPointerY;
    startAutoScroll();
    previewAtPoint();
  }
  document.addEventListener('dragover', onDocumentDragOver);

  function announceSaved() {
    layoutStatus.textContent = i18n.t('layout.saved');
  }

  function isModuleHidden(key) {
    return hiddenModules.has(key) || Boolean(completedModules[key]);
  }

  function isModuleAutoHidden(key) {
    if (key === 'alerts') return !currentModel?.alerts?.length;
    if (key === 'events') return !currentModel?.events?.length;
    return false;
  }

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function createGroupId() {
    let id;
    do {
      groupSequence += 1;
      id = `tab-group-${groupSequence}`;
    } while (groups.some((group) => group.id === id));
    return id;
  }

  function groupVisibleTabs(group) {
    const greenScreen = isGreenScreenActive();
    return group.tabs.filter((key) => (
      !isModuleHidden(key)
      && !isModuleAutoHidden(key)
      && greenScreenModuleAllowed(key, greenScreen, greenScreenConfig)
    ));
  }

  function groupRuntime(group) {
    let runtime = groupRuntimes.get(group.id);
    if (!runtime) {
      runtime = {
        remainingMs: group.intervalMs,
        lastTick: Date.now(),
        pauseHover: false,
        pauseFocus: false,
      };
      groupRuntimes.set(group.id, runtime);
    }
    runtime.remainingMs = Math.max(0, Math.min(group.intervalMs, runtime.remainingMs));
    return runtime;
  }

  function resetGroupRuntime(group) {
    const runtime = groupRuntime(group);
    runtime.remainingMs = group.intervalMs;
    runtime.lastTick = Date.now();
  }

  function syncGroupTicker() {
    const needsTicker = groups.some((group) => group.autoSwitch);
    if (needsTicker && !groupTicker) {
      groupTicker = window.setInterval(tickGroupSwitcher, 100);
    } else if (!needsTicker && groupTicker) {
      window.clearInterval(groupTicker);
      groupTicker = 0;
    }
  }

  function refreshGroupProgress(group) {
    const ui = currentGroups.get(group.id);
    if (!ui) return;
    const runtime = groupRuntime(group);
    const visible = group.autoSwitch && groupVisibleTabs(group).length > 1;
    ui.node.classList.toggle('is-auto-switching', visible);
    if (!ui.progress) return;
    ui.progress.hidden = !visible;
    if (!visible) return;
    const ratio = Math.max(0, Math.min(group.intervalMs > 0 ? runtime.remainingMs / group.intervalMs : 0, 1));
    if (ui.progressFill) ui.progressFill.style.transform = `scaleX(${ratio})`;
    const percent = Math.round(ratio * 100);
    if (ui.progress.getAttribute('aria-valuenow') !== String(percent)) {
      ui.progress.setAttribute('aria-valuenow', String(percent));
    }
  }

  function tickGroupSwitcher() {
    const now = Date.now();
    const pageVisible = document.visibilityState === 'visible';
    const reduceMotion = prefersReducedMotion();
    for (const group of groups) {
      const runtime = groupRuntimes.get(group.id);
      if (!runtime) continue;
      const ui = currentGroups.get(group.id);
      if (!pageVisible || reduceMotion || editorOpen || !ui || !group.autoSwitch) {
        runtime.lastTick = now;
        continue;
      }
      const tabs = groupVisibleTabs(group);
      if (tabs.length < 2) {
        runtime.lastTick = now;
        refreshGroupProgress(group);
        continue;
      }
      if (runtime.pauseHover || runtime.pauseFocus) {
        runtime.lastTick = now;
        continue;
      }
      runtime.remainingMs -= Math.max(0, now - runtime.lastTick);
      runtime.lastTick = now;
      if (runtime.remainingMs <= 0) {
        const next = nextGroupTab(group, tabs);
        if (next) activateGroupTab(group, next, { focus: false, resetTimer: true });
        else runtime.remainingMs = group.intervalMs;
      }
      refreshGroupProgress(group);
    }
  }

  function activateGroupTab(group, key, { focus = false, resetTimer = true } = {}) {
    if (!group.tabs.includes(key)) return;
    group.active = key;
    saveTabGroups(groups);
    const ui = currentGroups.get(group.id);
    if (ui) {
      for (const [tabKey, button] of ui.tabs) {
        const selected = tabKey === key;
        button.setAttribute('aria-selected', String(selected));
        button.classList.toggle('is-active', selected);
        button.tabIndex = selected ? 0 : -1;
      }
      for (const [tabKey, panel] of ui.panels) {
        const selected = tabKey === key;
        panel.classList.toggle('is-current', selected);
        panel.setAttribute('aria-hidden', String(!selected));
        panel.toggleAttribute('inert', !selected);
      }
      if (focus) ui.tabs.get(key)?.focus({ preventScroll: true });
      const content = moduleContentNode(ui.node);
      if (content) {
        content.scrollTop = 0;
        updateModulePager(ui.node);
      }
    }
    if (resetTimer) resetGroupRuntime(group);
    refreshGroupProgress(group);
    scheduleMasonry();
  }

  function transitionLayout(update, leavingKey = null) {
    if (prefersReducedMotion()) {
      update();
      return;
    }

    const run = () => update();
    if (typeof body.startViewTransition === 'function') {
      try {
        body.startViewTransition(run);
        return;
      } catch {
        // Fall through to the document-level API or FLIP fallback.
      }
    }
    if (typeof document.startViewTransition === 'function') {
      try {
        document.startViewTransition(run);
        return;
      } catch {
        // Fall through to the FLIP fallback.
      }
    }

    // FLIP fallback for browsers without View Transitions.
    const oldNodes = [...body.querySelectorAll(':scope > .module')];
    const oldKeys = new Set(oldNodes.map((node) => node.dataset.moduleKey));
    const previous = capturePositions(oldNodes);
    const finish = () => {
      update();
      const entering = [...body.querySelectorAll(':scope > .module')]
        .filter((node) => !oldKeys.has(node.dataset.moduleKey));
      for (const node of entering) node.classList.add('module--entering');
      animatePositions(previous);
      if (entering.length) {
        window.setTimeout(() => {
          for (const node of entering) node.classList.remove('module--entering');
        }, 260);
      }
    };
    const leaving = leavingKey ? currentModules?.[leavingKey] : null;
    if (leaving?.isConnected) {
      leaving.classList.add('module--leaving');
      window.setTimeout(finish, 160);
    } else {
      finish();
    }
  }

  function restoreCompletedModules() {
    if (!currentModel) return false;
    let changed = false;
    const expiredModules = [];
    for (const key of Object.keys(completedModules)) {
      const token = completionToken(key, currentModel);
      if (!token || completedModules[key] !== token) {
        delete completedModules[key];
        expiredModules.push(key);
        changed = true;
      }
    }
    if (changed) {
      saveCompletedModules(completedModules);
      clearTodoTasksForModules(expiredModules);
      if (currentModules) applyLayout();
      renderLayoutEditor();
    }
    return changed;
  }

  function hideModule(key) {
    hiddenModules.add(key);
    saveHiddenModules(hiddenModules);
    transitionLayout(() => applyLayout(), key);
    renderLayoutEditor();
    announceSaved();
  }

  function markModuleCompleted(key) {
    const token = completionToken(key, currentModel) || 'pending';
    completedModules[key] = token;
    saveCompletedModules(completedModules);
    markTodoTasksForModule(key, currentModel);
    transitionLayout(() => applyLayout(), key);
    renderLayoutEditor();
    announceSaved();
  }

  function showCompletedModules() {
    const restored = Object.keys(completedModules);
    completedModules = {};
    saveCompletedModules(completedModules);
    clearTodoTasksForModules(restored);
    transitionLayout(() => applyLayout());
    renderLayoutEditor();
    announceSaved();
  }

  function showAllModules() {
    const restored = Object.keys(completedModules);
    hiddenModules.clear();
    completedModules = {};
    saveHiddenModules(hiddenModules);
    saveCompletedModules(completedModules);
    clearTodoTasksForModules(restored);
    transitionLayout(() => applyLayout());
    renderLayoutEditor();
    announceSaved();
  }

  function toggleModuleVisibility(key) {
    const wasHidden = isModuleHidden(key);
    const wasCompleted = Boolean(completedModules[key]);
    if (wasHidden) {
      hiddenModules.delete(key);
      delete completedModules[key];
    } else {
      hiddenModules.add(key);
      delete completedModules[key];
    }
    saveHiddenModules(hiddenModules);
    saveCompletedModules(completedModules);
    if (wasCompleted) clearTodoTasksForModules([key]);
    transitionLayout(() => applyLayout(), wasHidden ? null : key);
    renderLayoutEditor();
    announceSaved();
  }

  function attachModuleActions() {
    for (const [key, node] of Object.entries(currentModules || {})) {
      const heading = node.querySelector(':scope > .section-heading');
      if (!heading) continue;
      const module = MODULE_BY_KEY.get(key);
      const name = i18n.t(module.labelKey);
      const actions = el('div', { class: 'module-actions' });
      if (COMPLETABLE_MODULES.has(key)) {
        const completedButton = el('button', {
          class: 'module-action',
          type: 'button',
          text: i18n.t('layout.markCompleted'),
          attrs: {
            'aria-label': i18n.t('layout.markCompletedFor', { name }),
            title: i18n.t('layout.markCompletedFor', { name }),
          },
        });
        completedButton.addEventListener('click', () => markModuleCompleted(key));
        actions.append(completedButton);
      }
      const hideButton = el('button', {
        class: 'module-action',
        type: 'button',
        text: i18n.t('layout.hideModule'),
        attrs: {
          'aria-label': i18n.t('layout.hideModuleFor', { name }),
          title: i18n.t('layout.hideModuleFor', { name }),
        },
      });
      hideButton.addEventListener('click', () => hideModule(key));
      actions.append(hideButton);
      heading.append(actions);
    }
  }

  function isInnerGroupModule(node) {
    return Boolean(node?.closest?.('.tab-group') && !node.classList.contains('tab-group'));
  }

  function isTopLevelLayoutKey(key) {
    const group = groupForModule(groups, key);
    return !group || group.tabs[0] === key;
  }

  function sanitizeHorizontalGroups(persist = false) {
    let next = normalizeHorizontalGroups(horizontalGroups, MODULE_BY_KEY.keys())
      .map((group) => group.filter((key) => isTopLevelLayoutKey(key)))
      .filter((group) => group.length >= 2);
    const topOrder = layoutOrder.filter((key) => (
      MODULE_BY_KEY.has(key) && isTopLevelLayoutKey(key)
    ));
    next = next.filter((group) => {
      const positions = group.map((key) => topOrder.indexOf(key));
      if (positions.some((position) => position < 0)) return false;
      if (!positions.every((position, index) => index === 0 || position > positions[index - 1])) {
        return false;
      }
      return positions.every((position, index) => (
        index === 0 || position === positions[index - 1] + 1
      ));
    });
    const changed = JSON.stringify(next) !== JSON.stringify(horizontalGroups);
    if (changed) {
      horizontalGroups = next;
      if (persist) saveHorizontalGroups(horizontalGroups);
    }
    return changed;
  }

  function currentSlotNodes() {
    const nodes = new Map();
    for (const node of body.children) {
      if (!node.classList.contains('module')) continue;
      const key = node.dataset.moduleKey;
      if (key) nodes.set(key, node);
    }
    return nodes;
  }

  function resolveDragTarget(element) {
    if (!element) return null;
    const listItem = element.closest('.layout-item');
    if (listItem) {
      return {
        node: listItem,
        key: listItem.dataset.layoutKey,
        isList: true,
      };
    }
    const raw = element.closest('.module');
    if (!raw) return null;
    const groupNode = raw.closest('.tab-group');
    if (groupNode) {
      const group = currentGroups.get(groupNode.dataset.groupId)?.group;
      if (!group) return null;
      return {
        node: groupNode,
        key: group.tabs[0],
        isList: false,
        isGroup: true,
      };
    }
    const key = raw.dataset.moduleKey;
    if (!key) return null;
    return { node: raw, key, isList: false };
  }

  function canMergeWith(info) {
    if (!info || info.isList || !info.key || info.key === dragKey) return false;
    const sourceGroup = groupForModule(groups, dragKey);
    if (sourceGroup && sourceGroup.tabs[0] !== dragKey) return false;
    const targetGroup = groupForModule(groups, info.key);
    if (sourceGroup && targetGroup && sourceGroup.id === targetGroup.id) return false;
    return true;
  }

  function edgeInsetsFor(node) {
    const style = getComputedStyle(node);
    const px = (value) => Number.parseFloat(value) || 0;
    return {
      top: px(style.borderTopWidth) + px(style.paddingTop),
      right: px(style.borderRightWidth) + px(style.paddingRight),
      bottom: px(style.borderBottomWidth) + px(style.paddingBottom),
      left: px(style.borderLeftWidth) + px(style.paddingLeft),
    };
  }

  function isMergeZone(info) {
    if (!info || info.isList) return false;
    const rect = info.node.getBoundingClientRect();
    return isCenterZonePoint(rect, dragPointerX, dragPointerY, edgeInsetsFor(info.node));
  }

  function neighborSideFor(info) {
    if (info.isList) {
      const rect = info.node.getBoundingClientRect();
      return dragPointerX > rect.left + rect.width / 2 ? 'after' : 'before';
    }
    const rect = info.node.getBoundingClientRect();
    const insets = edgeInsetsFor(info.node);
    const distances = {
      top: dragPointerY - rect.top,
      right: rect.right - dragPointerX,
      bottom: rect.bottom - dragPointerY,
      left: dragPointerX - rect.left,
    };
    let side = null;
    let nearest = Number.POSITIVE_INFINITY;
    for (const candidate of ['top', 'right', 'bottom', 'left']) {
      const distance = distances[candidate];
      if (distance >= 0 && distance <= insets[candidate] + 0.5 && distance < nearest) {
        side = candidate;
        nearest = distance;
      }
    }
    if (side) return side;
    nearest = Number.POSITIVE_INFINITY;
    for (const candidate of ['top', 'right', 'bottom', 'left']) {
      const distance = distances[candidate];
      if (distance < nearest) {
        side = candidate;
        nearest = distance;
      }
    }
    return side || 'bottom';
  }

  function clearMergeCandidate() {
    if (mergeHoldTimer) {
      window.clearTimeout(mergeHoldTimer);
      mergeHoldTimer = 0;
    }
    mergeCandidate?.node.classList.remove('is-merge-candidate');
    mergeCandidate = null;
  }

  function startMergeCandidate(info) {
    const point = { x: dragPointerX, y: dragPointerY };
    if (
      mergeCandidate
      && mergeCandidate.key === info.key
      && mergeCandidate.node === info.node
      && dragHoldWithinTolerance(mergeCandidate.point, point)
    ) {
      return;
    }
    clearMergeCandidate();
    mergeCandidate = {
      key: info.key,
      node: info.node,
      point,
    };
    info.node.classList.add('is-merge-candidate');
    mergeHoldTimer = window.setTimeout(() => {
      mergeHoldTimer = 0;
      const candidate = mergeCandidate;
      if (!candidate || !dragKey) {
        clearMergeCandidate();
        return;
      }
      const current = resolveDragTarget(document.elementFromPoint(dragPointerX, dragPointerY));
      if (
        !current
        || current.key !== candidate.key
        || current.node !== candidate.node
        || !canMergeWith(current)
        || !isMergeZone(current)
      ) {
        clearMergeCandidate();
        return;
      }
      candidate.node.classList.remove('is-merge-candidate');
      mergeCandidate = null;
      setMergeTarget(current);
    }, DRAG_HOLD_MS);
  }

  function setMergeTarget(info) {
    const next = info ? { key: info.key, node: info.node } : null;
    if (mergeTarget?.key === next?.key && mergeTarget?.node === next?.node) return;
    mergeTarget?.node.classList.remove('is-merge-target');
    mergeTarget = next;
    if (mergeTarget) {
      restorePreviewOrder();
      mergeTarget.node.classList.add('is-merge-target');
    }
  }

  function clearReorderCandidate() {
    reorderCandidate?.node.classList.remove('is-reorder-candidate');
    reorderCandidate?.node.removeAttribute('data-reorder-side');
    reorderCandidate = null;
  }

  function startReorderCandidate(info, side) {
    if (
      reorderCandidate
      && reorderCandidate.key === info.key
      && reorderCandidate.node === info.node
      && reorderCandidate.side === side
    ) {
      return;
    }
    clearReorderCandidate();
    reorderCandidate = {
      key: info.key,
      node: info.node,
      side,
      isList: info.isList,
    };
    info.node.classList.add('is-reorder-candidate');
    info.node.dataset.reorderSide = side;
  }

  function previewAtPoint() {
    if (!dragKey) return;
    const info = resolveDragTarget(document.elementFromPoint(dragPointerX, dragPointerY));
    if (!info) {
      clearMergeCandidate();
      clearReorderCandidate();
      setMergeTarget(null);
      return;
    }
    if (!info.isList && canMergeWith(info) && isMergeZone(info)) {
      clearReorderCandidate();
      if (mergeTarget && (mergeTarget.key !== info.key || mergeTarget.node !== info.node)) {
        setMergeTarget(null);
      }
      if (!mergeTarget) startMergeCandidate(info);
      return;
    }
    clearMergeCandidate();
    setMergeTarget(null);
    if (!info.key || info.key === dragKey) {
      clearReorderCandidate();
      return;
    }
    startReorderCandidate(info, neighborSideFor(info));
  }

  function autoScrollStep() {
    autoScrollFrame = 0;
    if (!dragKey) return;
    let delta = 0;
    if (dragPointerY > 0 && dragPointerY < AUTO_SCROLL_EDGE) {
      delta = -Math.max(2, Math.ceil((1 - dragPointerY / AUTO_SCROLL_EDGE) * AUTO_SCROLL_MAX));
    } else if (dragPointerY > window.innerHeight - AUTO_SCROLL_EDGE) {
      const distance = Math.max(0, window.innerHeight - dragPointerY);
      delta = Math.max(2, Math.ceil((1 - distance / AUTO_SCROLL_EDGE) * AUTO_SCROLL_MAX));
    }
    if (delta) {
      const before = window.scrollY;
      window.scrollBy(0, delta);
      if (window.scrollY !== before) previewAtPoint();
    }
    autoScrollFrame = requestAnimationFrame(autoScrollStep);
  }

  function startAutoScroll() {
    if (!autoScrollFrame) autoScrollFrame = requestAnimationFrame(autoScrollStep);
  }

  function stopAutoScroll() {
    if (autoScrollFrame) cancelAnimationFrame(autoScrollFrame);
    autoScrollFrame = 0;
  }

  function orderWithMove(sourceKey, targetKey, after) {
    const next = layoutOrder.filter((key) => key !== sourceKey);
    const targetIndex = next.indexOf(targetKey);
    if (targetIndex < 0) return null;
    next.splice(targetIndex + (after ? 1 : 0), 0, sourceKey);
    return next;
  }

  function finishAnimations(nodes) {
    for (const node of nodes) {
      for (const animation of node.getAnimations?.() || []) {
        animation.finish();
      }
    }
  }

  function capturePositions(nodes) {
    return new Map(nodes.map((node) => [node, node.getBoundingClientRect()]));
  }

  function animatePositions(previous) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const [node, before] of previous) {
      if (node === dragSourceNode || typeof node.animate !== 'function') continue;
      const after = node.getBoundingClientRect();
      const x = before.left - after.left;
      const y = before.top - after.top;
      if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) continue;
      node.animate(
        [
          { transform: `translate(${x}px, ${y}px)` },
          { transform: 'translate(0, 0)' },
        ],
        { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      );
    }
  }

  function reorderChildren(container, orderedNodes, source) {
    if (!source || !orderedNodes.includes(source)) {
      for (const node of orderedNodes) container.append(node);
      return;
    }
    const sourceIndex = orderedNodes.indexOf(source);
    for (const node of orderedNodes.slice(0, sourceIndex)) {
      container.insertBefore(node, source);
    }
    for (const node of orderedNodes.slice(sourceIndex + 1).reverse()) {
      container.insertBefore(node, source.nextSibling);
    }
  }

  function applyPreviewOrder(next) {
    if (!next || next.join('\u0000') === layoutOrder.join('\u0000')) return;
    const nodes = [
      ...[...body.children].filter((node) => node.classList.contains('module')),
      ...layoutList.children,
    ];
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    finishAnimations(nodes);
    const previous = capturePositions(nodes);
    layoutOrder = next;

    // Move existing nodes around the drag source instead of rebuilding the
    // grid. The source stays connected, so the native drag remains active.
    const slots = currentSlotNodes();
    const moduleNodes = layoutOrder.map((key) => slots.get(key)).filter(Boolean);
    reorderChildren(body, moduleNodes, dragSourceNode);
    const itemNodes = layoutOrder
      .map((key) => layoutList.querySelector(`[data-layout-key="${key}"]`))
      .filter(Boolean);
    reorderChildren(layoutList, itemNodes, dragSourceNode);
    for (const [index, key] of layoutOrder.entries()) {
      const item = layoutList.querySelector(`[data-layout-key="${key}"]`);
      const number = item?.querySelector('.layout-item__index');
      if (number) number.textContent = String(index + 1).padStart(2, '0');
    }
    if (adaptiveLayout) applyMasonry();
    else applyStandardLayout();
    animatePositions(previous);
    if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
      window.scrollTo(scrollX, scrollY);
    }
  }

  function previewReorder(sourceKey, targetKey, after) {
    applyPreviewOrder(orderWithMove(sourceKey, targetKey, after));
  }

  function restorePreviewOrder() {
    if (!dragStartOrder) return;
    applyPreviewOrder(dragStartOrder);
  }

  function savePreview() {
    if (!dragStartOrder || layoutOrder.join('\u0000') === dragStartOrder.join('\u0000')) return;
    saveLayoutOrder(layoutOrder);
    announceSaved();
  }

  function persistLayoutState() {
    sanitizeHorizontalGroups();
    saveLayoutOrder(layoutOrder);
    saveHorizontalGroups(horizontalGroups);
  }

  function commitLayoutChange({ focusKey = null } = {}) {
    persistLayoutState();
    applyLayout();
    renderLayoutEditor();
    announceSaved();
    if (focusKey) {
      const item = layoutList.querySelector(`[data-layout-key="${focusKey}"]`);
      requestAnimationFrame(() => item?.focus({ preventScroll: true }));
    }
  }

  function commitReorderCandidate(sourceKey, candidate) {
    if (!candidate) return false;
    if (candidate.isList) {
      horizontalGroups = removeFromHorizontalGroups(horizontalGroups, sourceKey);
      const direction = candidate.side === 'before' ? 'before' : 'after';
      layoutOrder = moveKeyRelativeToBlock(
        layoutOrder,
        sourceKey,
        candidate.key,
        direction,
        horizontalGroups,
      );
    } else if (candidate.side === 'left' || candidate.side === 'right') {
      horizontalGroups = insertBesideInHorizontalGroups(
        horizontalGroups,
        sourceKey,
        candidate.key,
        candidate.side,
      );
      layoutOrder = moveKeyBesideTarget(
        layoutOrder,
        sourceKey,
        candidate.key,
        candidate.side,
      );
    } else {
      horizontalGroups = removeFromHorizontalGroups(horizontalGroups, sourceKey);
      const direction = candidate.side === 'top' ? 'before' : 'after';
      layoutOrder = moveKeyRelativeToBlock(
        layoutOrder,
        sourceKey,
        candidate.key,
        direction,
        horizontalGroups,
      );
    }
    commitLayoutChange();
    return true;
  }

  function endDrag(commit = true) {
    if (!dragKey) return;
    const sourceKey = dragKey;
    const target = commit ? mergeTarget : null;
    const reorder = commit && !target ? reorderCandidate : null;
    clearMergeCandidate();
    clearReorderCandidate();
    if (target) restorePreviewOrder();
    else if (reorder) commitReorderCandidate(sourceKey, reorder);
    else if (commit) savePreview();
    if (mergeTarget?.node) mergeTarget.node.classList.remove('is-merge-target');
    mergeTarget = null;
    if (pointerDragCleanup) {
      const cleanup = pointerDragCleanup;
      pointerDragCleanup = null;
      cleanup();
    }
    stopAutoScroll();
    for (const node of document.querySelectorAll('.is-dragging')) {
      node.classList.remove('is-dragging');
    }
    dragKey = null;
    dragStartOrder = null;
    dragSourceNode = null;
    if (target) mergeItemsIntoGroup(sourceKey, target.key);
  }

  function startDragState(key, node, clientX, clientY) {
    clearMergeCandidate();
    clearReorderCandidate();
    if (mergeTarget?.node) mergeTarget.node.classList.remove('is-merge-target');
    mergeTarget = null;
    dragKey = key;
    dragStartOrder = [...layoutOrder];
    dragSourceNode = node;
    dragPointerX = Number.isFinite(clientX) ? clientX : 0;
    dragPointerY = Number.isFinite(clientY) ? clientY : 0;
    node.classList.add('is-dragging');
  }

  function beginDrag(event, key, node) {
    if (!editorOpen || dragKey || resizeState || isInnerGroupModule(node)) {
      event.preventDefault();
      return;
    }
    startDragState(key, node, event.clientX, event.clientY);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', key);
    }
  }

  function clearTabDropIndicator() {
    for (const button of document.querySelectorAll(
      '.tab-group__tab.is-tab-drop-before, .tab-group__tab.is-tab-drop-after',
    )) {
      button.classList.remove('is-tab-drop-before', 'is-tab-drop-after');
    }
    for (const node of document.querySelectorAll('.tab-group.is-tab-detach-target')) {
      node.classList.remove('is-tab-detach-target');
      node.querySelector(':scope > .tab-group__bar')?.removeAttribute('data-detach-label');
    }
  }

  function tabDropTarget(groupId, sourceKey, x, y) {
    const ui = currentGroups.get(groupId);
    const tablist = ui?.node.querySelector('.tab-group__tabs');
    if (!ui || !tablist) return null;
    const listRect = tablist.getBoundingClientRect();
    if (x < listRect.left || x > listRect.right || y < listRect.top || y > listRect.bottom) {
      return null;
    }
    const entries = [];
    for (const [key, button] of ui.tabs.entries()) {
      if (key === sourceKey) continue;
      const rect = button.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) entries.push({ key, rect });
    }
    if (!entries.length) return null;
    const rows = [];
    for (const entry of entries) {
      let row = rows.find((candidate) => Math.abs(candidate.top - entry.rect.top) < 4);
      if (!row) {
        row = { top: entry.rect.top, bottom: entry.rect.bottom, items: [] };
        rows.push(row);
      }
      row.items.push(entry);
      row.top = Math.min(row.top, entry.rect.top);
      row.bottom = Math.max(row.bottom, entry.rect.bottom);
    }
    let bestRow = rows[0];
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const row of rows) {
      const distance = y < row.top ? row.top - y : y > row.bottom ? y - row.bottom : 0;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestRow = row;
      }
    }
    for (const entry of bestRow.items) {
      if (x < entry.rect.left + entry.rect.width / 2) {
        return { targetKey: entry.key, side: 'before' };
      }
    }
    return { targetKey: bestRow.items[bestRow.items.length - 1].key, side: 'after' };
  }

  function updateTabDropIndicator(drag, x, y) {
    clearTabDropIndicator();
    if (!drag) return;
    const ui = currentGroups.get(drag.groupId);
    const bar = ui?.node.querySelector('.tab-group__bar');
    if (!bar) return;
    const barRect = bar.getBoundingClientRect();
    const insideBar = x >= barRect.left
      && x <= barRect.right
      && y >= barRect.top
      && y <= barRect.bottom;
    if (!insideBar) {
      ui.node.classList.add('is-tab-detach-target');
      bar.dataset.detachLabel = i18n.t('layout.releaseToRemove');
      return;
    }
    const drop = tabDropTarget(drag.groupId, drag.key, x, y);
    if (!drop) return;
    const button = ui.tabs.get(drop.targetKey);
    if (!button) return;
    button.classList.add(drop.side === 'before' ? 'is-tab-drop-before' : 'is-tab-drop-after');
  }

  function applyGroupTabOrder(group, nextTabs, focusKey = null) {
    if (!group || !Array.isArray(nextTabs)) return false;
    if (nextTabs.join('\u0000') === group.tabs.join('\u0000')) return false;
    const oldAnchor = group.tabs[0];
    const newAnchor = nextTabs[0];
    if (oldAnchor !== newAnchor) {
      const ui = currentGroups.get(group.id);
      const oldModule = MODULE_BY_KEY.get(oldAnchor);
      const newModule = MODULE_BY_KEY.get(newAnchor);
      const columns = bodyGridColumns();
      const currentWidth = ui?.node && oldModule && newModule
        ? currentModuleWidth(ui.node, oldModule, columns)
        : null;
      if (Number.isInteger(currentWidth)) {
        delete widthOverrides[oldAnchor];
        widthOverrides[newAnchor] = clampModuleWidth(currentWidth, newModule);
      }
      const inheritedHeight = heightOverrides[oldAnchor];
      delete heightOverrides[oldAnchor];
      if (Number.isInteger(inheritedHeight)) heightOverrides[newAnchor] = inheritedHeight;
      else delete heightOverrides[newAnchor];
      horizontalGroups = replaceKeyInHorizontalGroups(horizontalGroups, oldAnchor, newAnchor);
      saveLayoutWidths(widthOverrides);
      saveLayoutHeights(heightOverrides);
    }
    group.tabs = nextTabs;
    layoutOrder = groupTabsAtAnchor(layoutOrder, group.tabs, oldAnchor);
    sanitizeHorizontalGroups();
    saveTabGroups(groups);
    pruneGroupRuntimes();
    resetGroupRuntime(group);
    syncGroupTicker();
    commitLayoutChange();
    if (focusKey) {
      const button = currentGroups.get(group.id)?.tabs.get(focusKey);
      requestAnimationFrame(() => button?.focus({ preventScroll: true }));
    }
    return true;
  }

  function beginTabDrag(event, group, key) {
    if (dragKey || tabDrag || resizeState) {
      event.preventDefault();
      return;
    }
    event.stopPropagation();
    clearTabDropIndicator();
    const ui = currentGroups.get(group.id);
    tabDrag = {
      groupId: group.id,
      key,
      x: Number.isFinite(event.clientX) ? event.clientX : 0,
      y: Number.isFinite(event.clientY) ? event.clientY : 0,
      button: event.currentTarget,
    };
    event.currentTarget.classList.add('is-dragging');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', key);
    }
    if (!ui) event.preventDefault();
  }

  function endTabDrag(event, key) {
    event.stopPropagation();
    const current = tabDrag;
    if (!current || current.key !== key) return;
    tabDrag = null;
    current.button?.classList.remove('is-dragging');
    clearTabDropIndicator();
    const eventHasPosition = Number.isFinite(event.clientX)
      && Number.isFinite(event.clientY)
      && (event.clientX !== 0 || event.clientY !== 0);
    const x = eventHasPosition ? event.clientX : current.x;
    const y = eventHasPosition ? event.clientY : current.y;
    const ui = currentGroups.get(current.groupId);
    const bar = ui?.node.querySelector('.tab-group__bar');
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    const insideBar = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    const currentGroup = groups.find((group) => group.id === current.groupId);
    if (insideBar) {
      if (!currentGroup) return;
      const drop = tabDropTarget(current.groupId, key, x, y);
      if (!drop) return;
      applyGroupTabOrder(
        currentGroup,
        reorderGroupTabs(currentGroup.tabs, key, drop.targetKey, drop.side),
        key,
      );
      return;
    }
    if (currentGroup) removeTabFromGroup(currentGroup, key);
  }

  function startTabPointerDrag(event, group, key) {
    if (event.pointerType === 'mouse') return;
    if (event.isPrimary === false) return;
    if (dragKey || tabDrag || resizeState || tabPointerDrag) return;
    const button = event.currentTarget;
    const ui = currentGroups.get(group.id);
    if (!ui) return;
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const wasDraggable = button.draggable;
    const gesture = {
      pointerId,
      button,
      groupId: group.id,
      key,
      moved: false,
      ghost: null,
      offsetX: 0,
      offsetY: 0,
      cleanup: null,
    };
    tabPointerDrag = gesture;
    button.draggable = false;
    const move = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      if (!gesture.moved) {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (dragKey || tabDrag || resizeState) return;
        gesture.moved = true;
        tabDrag = {
          groupId: group.id,
          key,
          x: moveEvent.clientX,
          y: moveEvent.clientY,
          button,
        };
        button.classList.add('is-dragging');
        const rect = button.getBoundingClientRect();
        gesture.offsetX = startX - rect.left;
        gesture.offsetY = startY - rect.top;
        const ghost = el('span', {
          class: 'tab-drag-ghost',
          text: button.textContent,
          attrs: { 'aria-hidden': 'true' },
        });
        ghost.style.left = `${moveEvent.clientX - gesture.offsetX}px`;
        ghost.style.top = `${moveEvent.clientY - gesture.offsetY}px`;
        document.body.append(ghost);
        gesture.ghost = ghost;
      }
      tabDrag.x = moveEvent.clientX;
      tabDrag.y = moveEvent.clientY;
      if (gesture.ghost) {
        gesture.ghost.style.left = `${moveEvent.clientX - gesture.offsetX}px`;
        gesture.ghost.style.top = `${moveEvent.clientY - gesture.offsetY}px`;
      }
      updateTabDropIndicator(tabDrag, tabDrag.x, tabDrag.y);
      moveEvent.preventDefault();
    };
    const cleanup = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', finish);
      document.removeEventListener('pointercancel', cancel);
      gesture.ghost?.remove();
      gesture.ghost = null;
      if (tabDrag && tabDrag.button === button) tabDrag = null;
      button.classList.remove('is-dragging');
      clearTabDropIndicator();
      button.draggable = wasDraggable;
      tabPointerDrag = null;
    };
    const finish = (endEvent) => {
      if (endEvent.pointerId !== pointerId) return;
      if (!gesture.moved) {
        cleanup();
        return;
      }
      tabDrag.x = endEvent.clientX;
      tabDrag.y = endEvent.clientY;
      endTabDrag(endEvent, key);
      cleanup();
    };
    const cancel = (cancelEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      cleanup();
    };
    gesture.cleanup = cleanup;
    document.addEventListener('pointermove', move, { passive: false });
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', cancel);
  }

  function startPointerDrag(event, key, node) {
    if (
      !editorOpen
      || dragKey
      || resizeState
      || isInnerGroupModule(node)
      || event.pointerType === 'mouse'
      || event.button !== 0
    ) return;
    event.preventDefault();
    startDragState(key, node, event.clientX, event.clientY);
    const pointerId = event.pointerId;
    const rect = node.getBoundingClientRect();
    const offsetX = event.clientX - rect.left;
    const offsetY = event.clientY - rect.top;
    const ghost = node.cloneNode(true);
    ghost.querySelectorAll('[id]').forEach((child) => child.removeAttribute('id'));
    ghost.querySelectorAll('.module-drag-handle').forEach((child) => child.remove());
    ghost.classList.remove('is-dragging');
    ghost.classList.add('drag-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    ghost.style.left = `${rect.left}px`;
    ghost.style.top = `${rect.top}px`;
    document.body.append(ghost);

    // Keep the source in the document for the live reorder, but disable
    // native drag so the touch pointer sequence stays uninterrupted.
    node.draggable = false;
    const handle = event.currentTarget;
    const handleWasDraggable = handle.draggable;
    handle.draggable = false;
    try {
      handle.setPointerCapture?.(pointerId);
    } catch {
      // Synthetic pointer events and some older engines have no active capture.
    }

    const move = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      moveEvent.preventDefault();
      dragPointerX = moveEvent.clientX;
      dragPointerY = moveEvent.clientY;
      ghost.style.left = `${moveEvent.clientX - offsetX}px`;
      ghost.style.top = `${moveEvent.clientY - offsetY}px`;
      startAutoScroll();
      previewAtPoint();
    };
    const finishPointerDrag = (endEvent) => {
      if (endEvent.pointerId !== pointerId) return;
      dragPointerX = Number.isFinite(endEvent.clientX) ? endEvent.clientX : dragPointerX;
      dragPointerY = Number.isFinite(endEvent.clientY) ? endEvent.clientY : dragPointerY;
      previewAtPoint();
      endDrag(true);
    };
    const cancelPointerDrag = (endEvent) => {
      if (endEvent.pointerId !== pointerId) return;
      endDrag(false);
    };
    pointerDragCleanup = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', finishPointerDrag);
      document.removeEventListener('pointercancel', cancelPointerDrag);
      ghost.remove();
      handle.draggable = handleWasDraggable;
      if (editorOpen) node.draggable = true;
    };
    document.addEventListener('pointermove', move, { passive: false });
    document.addEventListener('pointerup', finishPointerDrag);
    document.addEventListener('pointercancel', cancelPointerDrag);
  }

  function markDrop(event, node, key) {
    if (!editorOpen || !dragKey || isInnerGroupModule(node)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    dragPointerX = Number.isFinite(event.clientX) ? event.clientX : dragPointerX;
    dragPointerY = Number.isFinite(event.clientY) ? event.clientY : dragPointerY;
    startAutoScroll();
    previewAtPoint();
  }

  function dropOn(event, node, key) {
    if (!editorOpen || !dragKey || isInnerGroupModule(node)) return;
    event.preventDefault();
    dragPointerX = Number.isFinite(event.clientX) ? event.clientX : dragPointerX;
    dragPointerY = Number.isFinite(event.clientY) ? event.clientY : dragPointerY;
    previewAtPoint();
    endDrag(true);
  }

  function reorderLayout(sourceKey, targetKey, after) {
    const previousOrder = layoutOrder;
    const previousGroups = horizontalGroups;
    horizontalGroups = removeFromHorizontalGroups(horizontalGroups, sourceKey);
    const next = moveKeyRelativeToBlock(
      layoutOrder,
      sourceKey,
      targetKey,
      after ? 'after' : 'before',
      horizontalGroups,
    );
    if (
      next.join('\u0000') === layoutOrder.join('\u0000')
      && JSON.stringify(horizontalGroups) === JSON.stringify(previousGroups)
    ) {
      layoutOrder = previousOrder;
      horizontalGroups = previousGroups;
      return;
    }
    layoutOrder = next;
    commitLayoutChange({ focusKey: sourceKey });
  }

  function keyboardReorder(event, key) {
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    const delta = event.key === 'ArrowUp' ? -1 : 1;
    const index = layoutOrder.indexOf(key);
    const targetKey = layoutOrder[index + delta];
    if (targetKey) reorderLayout(key, targetKey, delta > 0);
  }

  function pruneGroupRuntimes() {
    const ids = new Set(groups.map((group) => group.id));
    for (const id of [...groupRuntimes.keys()]) {
      if (!ids.has(id)) groupRuntimes.delete(id);
    }
  }

  function removeTabFromGroup(group, key) {
    if (!group || !key) return false;
    const result = removeModuleFromGroup(groups, key);
    if (!result) return false;
    groups = result.groups;
    sanitizeHorizontalGroups();
    saveTabGroups(groups);
    saveHorizontalGroups(horizontalGroups);
    pruneGroupRuntimes();
    if (result.group) resetGroupRuntime(result.group);
    syncGroupTicker();
    applyLayout();
    renderLayoutEditor();
    announceSaved();
    return true;
  }

  function mergeItemsIntoGroup(sourceKey, targetKey) {
    const result = mergeGroupTarget(groups, targetKey, sourceKey, createGroupId);
    if (!result) return false;
    groups = result.groups;
    layoutOrder = groupTabsAtAnchor(layoutOrder, result.group.tabs);
    sanitizeHorizontalGroups();
    saveTabGroups(groups);
    pruneGroupRuntimes();
    resetGroupRuntime(result.group);
    syncGroupTicker();
    commitLayoutChange();
    return true;
  }

  function widthLabel(width) {
    const preset = {
      4: 'layout.widthThird',
      6: 'layout.widthHalf',
      8: 'layout.widthTwoThirds',
      12: 'layout.widthFull',
    }[width];
    return preset
      ? i18n.t(preset)
      : i18n.t('layout.widthColumns', { columns: width });
  }

  function renderLayoutEditor() {
    layoutList.replaceChildren(...layoutOrder.map((key, index) => {
      const module = MODULE_BY_KEY.get(key);
      const name = i18n.t(module.labelKey);
      const widths = moduleWidthOptions(module);
      const widthSelect = el('select', {
        class: 'layout-width__select',
        attrs: { 'aria-label': i18n.t('layout.widthFor', { name }) },
      },
        el('option', { value: 'auto', text: i18n.t('layout.widthAuto') }),
        ...widths.map((width) => el('option', { value: String(width), text: widthLabel(width) })),
      );
      widthSelect.value = String(widthOverrides[key] || 'auto');
      widthSelect.addEventListener('change', () => {
        if (widthSelect.value === 'auto') delete widthOverrides[key];
        else widthOverrides[key] = Number(widthSelect.value);
        saveLayoutWidths(widthOverrides);
        scheduleMasonry();
        announceSaved();
      });
      const hidden = isModuleHidden(key);
      const visibilityButton = el('button', {
        class: 'layout-visibility',
        type: 'button',
        text: hidden ? i18n.t('layout.show') : i18n.t('layout.hide'),
        attrs: {
          'aria-pressed': String(!hidden),
          'aria-label': hidden
            ? i18n.t('layout.showFor', { name })
            : i18n.t('layout.hideFor', { name }),
        },
      });
      visibilityButton.addEventListener('click', (event) => {
        event.stopPropagation();
        toggleModuleVisibility(key);
      });
      const item = el('li', {
        class: `layout-item${hidden ? ' is-hidden' : ''}`,
        dataset: { layoutKey: key },
        tabIndex: 0,
        draggable: true,
        attrs: {
          'aria-label': name,
          'aria-describedby': 'layout-hint',
        },
      },
        el('span', { class: 'layout-item__grip', attrs: { 'aria-hidden': 'true' } }, icon('drag', 'icon')),
        el('span', { class: 'layout-item__index', text: String(index + 1).padStart(2, '0') }),
        el('span', { class: 'layout-item__name', text: name }),
        el('label', { class: 'layout-width' },
          el('span', { class: 'visually-hidden', text: i18n.t('layout.widthFor', { name }) }),
          widthSelect,
        ),
        visibilityButton,
      );
      item.querySelector('.layout-item__grip')?.addEventListener(
        'pointerdown',
        (event) => startPointerDrag(event, key, item),
      );
      item.addEventListener('dragstart', (event) => beginDrag(event, key, item));
      item.addEventListener('dragend', () => endDrag(false));
      item.addEventListener('dragover', (event) => markDrop(event, item, key));
      item.addEventListener('drop', (event) => dropOn(event, item, key));
      item.addEventListener('keydown', (event) => keyboardReorder(event, key));
      return item;
    }));
  }

  function spanToColumns(span, columns) {
    if (span === 'full') return columns;
    if (span === 'two-thirds') return Math.max(1, Math.round((columns * 2) / 3));
    if (span === 'half') return Math.max(1, Math.round(columns / 2));
    if (span === 'flex') return Math.max(1, Math.round(columns / 3));
    return Math.max(1, Math.round(columns / 3));
  }

  /**
   * Module titles stay on one line, so the heading has to decide how to arrange
   * itself from the real text widths. The container query in the stylesheet can
   * only see the module width, which is why a long title used to be squeezed
   * onto a second line while the countdown kept its place on the first row.
   *
   * Measure the natural width of the copy block, the action pills and the
   * countdown, then flag the heading as `is-tight` when they do not fit side by
   * side; the stylesheet then moves the countdown below the pills.
   */
  function headingWidths(heading) {
    const cached = headingMetricCache.get(heading);
    if (cached) return cached;
    const naturalWidth = (element) => {
      if (!element) return 0;
      const previous = element.style.width;
      element.style.width = 'max-content';
      const width = element.getBoundingClientRect().width;
      element.style.width = previous;
      return width;
    };
    const widths = {
      copy: naturalWidth(heading.querySelector('.section-heading__copy')),
      actions: naturalWidth(heading.querySelector('.module-actions')),
      countdown: naturalWidth(heading.querySelector('.module-countdown')),
    };
    headingMetricCache.set(heading, widths);
    return widths;
  }

  function adaptModuleHeading(node) {
    const heading = node?.querySelector(':scope > .section-heading');
    if (!heading) return false;
    const available = heading.clientWidth;
    if (available <= 0) return false;
    const { copy, actions, countdown } = headingWidths(heading);
    if (!copy) return false;
    const gap = Number.parseFloat(getComputedStyle(heading).columnGap) || 12;
    const columnCount = (actions > 0 ? 1 : 0) + (countdown > 0 ? 1 : 0);
    const needed = copy + actions + countdown + gap * columnCount;
    const tight = available + 0.5 < needed;
    if (heading.classList.contains('is-tight') === tight) return false;
    heading.classList.toggle('is-tight', tight);
    return true;
  }

  function widthCandidates(module, columns) {
    if (!module || module.span !== 'flex') {
      return [spanToColumns(module?.span || 'third', columns)];
    }
    const custom = widthOverrides[module.key];
    if (Number.isInteger(custom)) {
      return [Math.max(1, Math.min(columns, Math.round((columns * custom) / 12)))];
    }
    if (window.matchMedia('(max-width: 900px)').matches) return [columns];
    const preferred = Math.max(1, Math.round((columns * module.preferred) / 12));
    const minimum = Math.max(1, Math.round((columns * module.min) / 12));
    const maximum = Math.max(preferred, Math.round((columns * (module.max ?? module.preferred)) / 12));
    const widths = [];
    for (let width = minimum; width <= maximum; width += 1) widths.push(width);
    return [...new Set(widths)];
  }

  function fixedModuleWidth(module, columns) {
    const candidates = widthCandidates(module, columns);
    if (!module || module.span !== 'flex') return candidates[0];
    if (Number.isInteger(widthOverrides[module.key])) return candidates[0];
    return Math.max(1, Math.min(columns, Math.round((columns * module.preferred) / 12)));
  }

  function bodyGridColumns() {
    const computed = getComputedStyle(body);
    return `${computed.gridTemplateColumns}`.split(' ').filter(Boolean).length || 12;
  }

  function currentModuleWidth(node, module, columns) {
    const override = widthOverrides[module.key];
    if (Number.isInteger(override)) return clampModuleWidth(override, module);
    const span = gridSpanFromStyle(node.style.gridColumn);
    if (Number.isInteger(span)) {
      return clampModuleWidth(Math.round((span * 12) / columns), module);
    }
    return clampModuleWidth(module.preferred, module);
  }

  function layoutColumnPitch() {
    const columns = bodyGridColumns();
    const gap = Number.parseFloat(getComputedStyle(body).columnGap) || 0;
    const width = body.getBoundingClientRect().width;
    return { columns, gap, pitch: (width + gap) / columns };
  }

  function moduleContentNode(node) {
    return node?.querySelector(':scope > .module__content') || null;
  }

  function wrapModuleContents() {
    for (const node of Object.values(currentModules || {})) {
      if (!node || moduleContentNode(node)) continue;
      const heading = node.querySelector(':scope > .section-heading');
      const content = el('div', { class: 'module__content' });
      for (const child of [...node.childNodes]) {
        if (child === heading) continue;
        content.append(child);
      }
      node.append(content);
  content.addEventListener('scroll', () => {
    updateModuleScrollFeedback(node);
  }, { passive: true });
  bindPagedWheel(node);
  bindModuleScrollSnapping(node, content);
    }
  }

  function applyModuleHeight(node, key) {
    const height = heightOverrides[key];
    if (Number.isInteger(height)) {
      node.classList.add('has-custom-height');
      node.style.height = `${height}px`;
      node.style.minHeight = '';
    } else {
      node.classList.remove('has-custom-height');
      node.style.height = '';
    }
  }

  function clearModuleHeight(node) {
    node.classList.remove('has-custom-height', 'is-paged', 'has-overflow');
    node.style.height = '';
    node.style.minHeight = '';
    node.querySelector(':scope > .module-pager')?.remove();
    node.querySelector(':scope > .module-scrollbar')?.remove();
  }

  function applyModuleHeights() {
    for (const node of Object.values(currentModules || {})) {
      if (node) clearModuleHeight(node);
    }
    for (const node of body.children) {
      if (!node.classList.contains('module')) continue;
      const key = node.dataset.moduleKey;
      if (key) applyModuleHeight(node, key);
    }
  }

  function naturalModuleHeight(node) {
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const previousHeight = node.style.height;
    const previousMinHeight = node.style.minHeight;
    const hadHeight = node.classList.contains('has-custom-height');
    const hadPager = node.classList.contains('is-paged');
    node.classList.remove('has-custom-height', 'is-paged');
    node.style.height = '';
    node.style.minHeight = '';
    const height = node.getBoundingClientRect().height;
    if (hadHeight) {
      node.classList.add('has-custom-height');
      node.style.height = previousHeight;
    }
    if (hadPager) node.classList.add('is-paged');
    node.style.minHeight = previousMinHeight;
    if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
      window.scrollTo(scrollX, scrollY);
    }
    return snapModuleHeightUp(height);
  }

  function moduleLabel(node) {
    const key = node?.dataset.moduleKey;
    const module = key ? MODULE_BY_KEY.get(key) : null;
    return module ? i18n.t(module.labelKey) : '';
  }

  function scrollModulePage(node, direction) {
    const content = moduleContentNode(node);
    if (!content) return;
    const pageTarget = modulePageScrollTarget({
      scrollTop: content.scrollTop,
      clientHeight: content.clientHeight,
      scrollHeight: content.scrollHeight,
    }, direction);
    const target = pagedContentSnapTarget(node, pageTarget) ?? pageTarget;
    content.scrollTo({
      top: target,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }

  function pagedContentSnapTarget(node, position) {
    const content = moduleContentNode(node);
    if (!content) return null;
    const viewportHeight = content.clientHeight;
    if (!(viewportHeight > 0)) return null;
    const maxScroll = Math.max(0, content.scrollHeight - content.clientHeight);
    const target = Math.max(0, Math.min(maxScroll, Number(position) || 0));
    if (target >= maxScroll - 0.5) return maxScroll;
    const contentTop = content.getBoundingClientRect().top + content.clientTop;
    const scrollTop = content.scrollTop;
    const units = [];
    const visit = (parent) => {
      for (const child of parent.children) {
        const style = getComputedStyle(child);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const rect = child.getBoundingClientRect();
        if (!(rect.height > 0)) continue;
        const display = style.display;
        if (
          display !== 'inline'
          && display !== 'contents'
          && rect.height <= viewportHeight + 0.5
        ) {
          const top = scrollTop + rect.top - contentTop;
          units.push({ top, bottom: top + rect.height });
          continue;
        }
        visit(child);
      }
    };
    visit(content);
    if (!units.length) return null;
    let covering = null;
    let next = null;
    let last = null;
    for (const unit of units) {
      if (unit.top <= target + 0.5 && unit.bottom > target + 0.5) {
        if (!covering || unit.top > covering.top) covering = unit;
      }
      if (unit.top > target + 0.5 && (!next || unit.top < next.top)) next = unit;
      if (!last || unit.top > last.top) last = unit;
    }
    const chosen = covering || next || last;
    return chosen ? Math.max(0, Math.min(maxScroll, chosen.top)) : null;
  }

  function snapModuleContentScroll(node) {
    const content = moduleContentNode(node);
    if (
      !content
      || !node.classList.contains('is-paged')
      || !node.querySelector(':scope > .module-pager')
    ) {
      return;
    }
    const pageHeight = content.clientHeight;
    if (!(pageHeight > 0)) return;
    if (content.scrollTop >= content.scrollHeight - pageHeight - 0.5) return;
    const target = pagedContentSnapTarget(node, content.scrollTop);
    if (target === null) return;
    if (Math.abs(content.scrollTop - target) < 1) return;
    content.scrollTo({
      top: target,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }

  function handlePagedModuleWheel(event, node) {
    if (!node?.classList.contains('is-paged')) return;
    if (!node.classList.contains('has-overflow')) return;
    if (!node.querySelector(':scope > .module-pager')) return;
    if (event.ctrlKey) return;
    const content = moduleContentNode(node);
    if (!content) return;
    if (content.scrollHeight < content.clientHeight * 2) return;
    const delta = Number(event.deltaY) || 0;
    if (Math.abs(delta) < 1) return;
    const maxScroll = Math.max(0, content.scrollHeight - content.clientHeight);
    const atStart = content.scrollTop <= 0.5;
    const atEnd = content.scrollTop >= maxScroll - 0.5;
    const direction = delta > 0 ? 1 : -1;
    if ((direction < 0 && atStart) || (direction > 0 && atEnd)) return;
    event.preventDefault();
    const now = performance.now();
    const lockedUntil = pagedWheelLocks.get(node) || 0;
    if (now < lockedUntil) return;
    pagedWheelLocks.set(node, now + PAGED_WHEEL_COOLDOWN_MS);
    scrollModulePage(node, direction);
  }

  function bindPagedWheel(node) {
    node.addEventListener(
      'wheel',
      (event) => handlePagedModuleWheel(event, node),
      { passive: false },
    );
  }

  function bindModuleScrollSnapping(node, content) {
    if (!content) return;
    if ('onscrollend' in window) {
      content.addEventListener(
        'scrollend',
        () => snapModuleContentScroll(node),
        { passive: true },
      );
      return;
    }
    content.addEventListener('scroll', () => {
      const pending = moduleScrollSnapTimers.get(node);
      if (pending) window.clearTimeout(pending);
      moduleScrollSnapTimers.set(node, window.setTimeout(() => {
        moduleScrollSnapTimers.delete(node);
        snapModuleContentScroll(node);
      }, 160));
    }, { passive: true });
  }

  function updateModulePagerStatus(node, pager = node.querySelector(':scope > .module-pager')) {
    const content = moduleContentNode(node);
    if (!content || !pager) return;
    const state = modulePageState({
      scrollTop: content.scrollTop,
      clientHeight: content.clientHeight,
      scrollHeight: content.scrollHeight,
    });
    const previous = pager.querySelector('.module-pager__button--previous');
    const next = pager.querySelector('.module-pager__button--next');
    const status = pager.querySelector('.module-pager__status');
    if (status) status.textContent = `${state.page} / ${state.pages}`;
    if (previous) previous.disabled = state.page <= 1;
    if (next) next.disabled = state.page >= state.pages;
    pager.dataset.page = String(state.page);
    pager.dataset.pages = String(state.pages);
  }

  function ensureModuleScrollbar(node) {
    let scrollbar = node.querySelector(':scope > .module-scrollbar');
    if (scrollbar) return scrollbar;
    const thumb = el('div', { class: 'module-scrollbar__thumb' });
    scrollbar = el('div', {
      class: 'module-scrollbar',
      attrs: { 'aria-hidden': 'true' },
    }, thumb);
    scrollbar.addEventListener(
      'pointerdown',
      (event) => startModuleScrollbarDrag(event, node, scrollbar),
    );
    scrollbar.addEventListener('dragstart', (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    node.append(scrollbar);
    return scrollbar;
  }

  function updateModuleScrollbarThumb(
    node,
    scrollbar = node.querySelector(':scope > .module-scrollbar'),
  ) {
    if (!scrollbar) return;
    const content = moduleContentNode(node);
    const thumb = scrollbar.querySelector('.module-scrollbar__thumb');
    if (!content || !thumb) return;
    const trackHeight = scrollbar.clientHeight;
    const scrollHeight = content.scrollHeight;
    const clientHeight = content.clientHeight;
    if (trackHeight <= 0 || scrollHeight <= 0) return;
    const thumbHeight = Math.max(
      24,
      Math.min(trackHeight, Math.round(trackHeight * (clientHeight / scrollHeight))),
    );
    thumb.style.height = `${thumbHeight}px`;
    const travel = Math.max(1, trackHeight - thumbHeight);
    const maxScroll = Math.max(0, scrollHeight - clientHeight);
    const offset = maxScroll > 0
      ? Math.min(travel, (content.scrollTop / maxScroll) * travel)
      : 0;
    thumb.style.transform = `translateY(${offset}px)`;
  }

  function updateModuleScrollbar(node) {
    if (!node?.isConnected) return;
    const content = moduleContentNode(node);
    const scrollbar = node.querySelector(':scope > .module-scrollbar');
    if (!node.classList.contains('has-custom-height') || !content) {
      node.classList.remove('has-overflow');
      scrollbar?.remove();
      return;
    }
    const hasOverflow = content.scrollHeight > content.clientHeight + 1;
    node.classList.toggle('has-overflow', hasOverflow);
    if (!hasOverflow) return;
    const track = ensureModuleScrollbar(node);
    track.style.top = `${content.offsetTop}px`;
    track.style.height = `${content.clientHeight}px`;
    updateModuleScrollbarThumb(node, track);
  }

  function updateModuleScrollFeedback(node) {
    updateModuleScrollbarThumb(node);
    if (node.classList.contains('is-paged')) updateModulePagerStatus(node);
  }

  function startModuleScrollbarDrag(event, node, scrollbar) {
    const content = moduleContentNode(node);
    const thumb = scrollbar.querySelector('.module-scrollbar__thumb');
    if (!content || !thumb) return;
    if (event.isPrimary === false) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const pointerId = event.pointerId;
    const thumbRect = thumb.getBoundingClientRect();
    const trackRect = scrollbar.getBoundingClientRect();
    const maxScroll = Math.max(0, content.scrollHeight - content.clientHeight);
    const trackTravel = Math.max(1, trackRect.height - thumbRect.height);
    if (!thumb.contains(event.target)) {
      const targetTop = event.clientY - trackRect.top - thumbRect.height / 2;
      const ratio = Math.min(1, Math.max(0, targetTop / trackTravel));
      content.scrollTop = ratio * maxScroll;
      return;
    }
    const startY = event.clientY;
    const startScrollTop = content.scrollTop;
    scrollbar.classList.add('is-dragging');
    try {
      thumb.setPointerCapture?.(pointerId);
    } catch {
      // Synthetic pointer events and older engines may not support capture.
    }
    const move = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      moveEvent.preventDefault();
      const delta = (moveEvent.clientY - startY) * (maxScroll / trackTravel);
      content.scrollTop = startScrollTop + delta;
    };
    const cleanup = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', finish);
      document.removeEventListener('pointercancel', finish);
      scrollbar.classList.remove('is-dragging');
      try {
        thumb.releasePointerCapture?.(pointerId);
      } catch {
        // Ignore engines without pointer capture.
      }
    };
    const finish = (finishEvent) => {
      if (finishEvent.pointerId !== pointerId) return;
      cleanup();
    };
    document.addEventListener('pointermove', move, { passive: false });
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', finish);
  }

  function createModulePager(node) {
    const name = moduleLabel(node);
    const pager = el('div', {
      class: 'module-pager',
      attrs: {
        role: 'group',
        'aria-label': name
          ? i18n.t('layout.pagerGroupFor', { name })
          : i18n.t('layout.pagerGroup'),
      },
    });
    const previous = el('button', {
      type: 'button',
      class: 'module-pager__button module-pager__button--previous',
      attrs: { 'aria-label': i18n.t('layout.pagerPrevious') },
      text: '▲',
    });
    const next = el('button', {
      type: 'button',
      class: 'module-pager__button module-pager__button--next',
      attrs: { 'aria-label': i18n.t('layout.pagerNext') },
      text: '▼',
    });
    const status = el('span', { class: 'module-pager__status' });
    previous.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      scrollModulePage(node, -1);
    });
    next.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      scrollModulePage(node, 1);
    });
    pager.addEventListener('pointerdown', (event) => event.stopPropagation());
    pager.addEventListener('dragstart', (event) => event.preventDefault());
    pager.append(previous, status, next);
    node.append(pager);
    return pager;
  }

  function updateModulePager(node) {
    if (!node?.isConnected) return;
    const content = moduleContentNode(node);
    const pager = node.querySelector(':scope > .module-pager');
    if (
      !node.classList.contains('has-custom-height')
      || !content
      || !modulePaginationActive(content.scrollHeight, node.getBoundingClientRect().height)
    ) {
      node.classList.remove('is-paged');
      pager?.remove();
    } else {
      node.classList.add('is-paged');
      updateModulePagerStatus(node, pager || createModulePager(node));
      snapModuleContentScroll(node);
    }
    updateModuleScrollbar(node);
  }

  function syncAllModuleOverflow() {
    for (const node of body.children) {
      if (!node.classList.contains('module')) continue;
      if (node) updateModulePager(node);
    }
  }

  function createResizeHandle(key, node, edge) {
    const handle = el('span', {
      class: `module-resize-handle module-resize-handle--${edge}`,
      attrs: { 'aria-hidden': 'true' },
    });
    handle.addEventListener('pointerdown', (event) => startModuleResize(event, key, node, handle, edge));
    return handle;
  }

  function startModuleResize(event, key, node, handle, edge) {
    if (!editorOpen || dragKey || resizeState) return;
    if (event.isPrimary === false) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const module = MODULE_BY_KEY.get(key);
    if (!module) return;
    const pointerType = event.pointerType || 'mouse';
    let mode = edge === 'right'
      ? 'width'
      : edge === 'bottom'
        ? (pointerType === 'mouse' ? 'height' : 'auto')
        : null;
    if (!mode) return;
    if (mode === 'width' && module.span !== 'flex') return;
    if (mode === 'auto' && module.span !== 'flex') mode = 'height';
    event.preventDefault();
    event.stopPropagation();
    const { columns, pitch, gap } = layoutColumnPitch();
    if (mode !== 'height' && (!Number.isFinite(pitch) || pitch <= 0)) {
      if (mode === 'auto') mode = 'height';
      else return;
    }
    const startWidth = currentModuleWidth(node, module, columns);
    const needsHeight = mode === 'height' || mode === 'auto';
    const defaultHeight = needsHeight ? naturalModuleHeight(node) : null;
    const startHeight = needsHeight
      ? (Number.isInteger(heightOverrides[key]) ? heightOverrides[key] : defaultHeight)
      : 0;
    const startX = event.clientX;
    const startY = event.clientY;
    const pointerId = event.pointerId;
    const originalWidthOverride = widthOverrides[key];
    const originalHeightOverride = heightOverrides[key];
    const previewLabel = el('span', { class: 'module-resize-preview__label' });
    const preview = el('div', {
      class: 'module-resize-preview',
      attrs: { 'aria-hidden': 'true' },
    }, previewLabel);
    preview.hidden = true;
    node.append(preview);
    const state = {
      key,
      node,
      handle,
      pointerId,
      module,
      mode,
      startWidth,
      columns,
      pitch,
      gap,
      preview,
      pendingWidth: null,
      pendingHeight: null,
      originalWidthOverride,
      originalHeightOverride,
      cleanup: null,
    };
    resizeState = state;
    node.classList.add('is-resizing');
    body.classList.add('is-resizing');
    if (mode !== 'auto') {
      body.classList.add(`is-resizing--${mode}`);
    }
    node.draggable = false;
    try {
      handle.setPointerCapture?.(pointerId);
    } catch {
      // Synthetic pointer events and older engines may not have capture.
    }

    const updatePreview = () => {
      const showWidth = state.mode === 'width' && state.pendingWidth !== null;
      const showHeight = state.mode === 'height' && state.pendingHeight !== null;
      if (!showWidth && !showHeight) {
        preview.hidden = true;
        return;
      }
      const nodeStyle = getComputedStyle(node);
      const borderLeft = Number.parseFloat(nodeStyle.borderLeftWidth) || 0;
      const borderTop = Number.parseFloat(nodeStyle.borderTopWidth) || 0;
      const rect = node.getBoundingClientRect();
      let width = rect.width;
      let height = rect.height;
      let label = '';
      if (showWidth) {
        const span = Math.max(
          1,
          Math.min(columns, Math.round((state.pendingWidth * columns) / 12)),
        );
        width = Math.max(1, span * pitch - gap);
        label = widthLabel(state.pendingWidth);
      } else {
        height = state.pendingHeight.auto
          ? Math.round(defaultHeight)
          : state.pendingHeight.height;
        label = state.pendingHeight.auto
          ? i18n.t('layout.widthAuto')
          : `${i18n.formatNumber(Math.round(height))} px`;
      }
      preview.style.left = `${-borderLeft}px`;
      preview.style.top = `${-borderTop}px`;
      preview.style.width = `${width}px`;
      preview.style.height = `${height}px`;
      previewLabel.textContent = label;
      preview.hidden = false;
    };

    const move = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      moveEvent.preventDefault();
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      if (state.mode === 'auto') {
        if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 6) return;
        state.mode = Math.abs(deltaX) > Math.abs(deltaY) ? 'width' : 'height';
        body.classList.remove('is-resizing--width', 'is-resizing--height');
        body.classList.add(`is-resizing--${state.mode}`);
      }
      if (state.mode === 'width') {
        state.pendingWidth = resizeWidthFromPointer({
          startWidth,
          deltaX,
          columnPitch: pitch,
          module,
          columns,
        });
      } else if (state.mode === 'height') {
        state.pendingHeight = resizeHeightFromPointer({
          startHeight,
          deltaY,
          defaultHeight,
        });
      }
      updatePreview();
    };
    const onKeyDown = (keyEvent) => {
      if (keyEvent.key !== 'Escape') return;
      keyEvent.preventDefault();
      endResize(false);
    };
    const onPointerUp = (upEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      endResize(true);
    };
    const onPointerCancel = (cancelEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      endResize(false);
    };
    state.cleanup = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerCancel);
      document.removeEventListener('keydown', onKeyDown);
      try {
        handle.releasePointerCapture?.(pointerId);
      } catch {
        // Ignore engines without pointer capture.
      }
    };
    document.addEventListener('pointermove', move, { passive: false });
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerCancel);
    document.addEventListener('keydown', onKeyDown);
  }

  function endResize(commit = true) {
    if (!resizeState) return;
    const state = resizeState;
    resizeState = null;
    const { key, node } = state;
    state.cleanup?.();
    node.classList.remove('is-resizing');
    body.classList.remove('is-resizing', 'is-resizing--width', 'is-resizing--height');
    state.preview?.remove();
    if (node.isConnected) node.draggable = Boolean(editorOpen);
    if (!commit) {
      return;
    }
    if (state.pendingWidth !== null) {
      if (state.pendingWidth === state.startWidth && state.originalWidthOverride === undefined) {
        delete widthOverrides[key];
      } else {
        widthOverrides[key] = state.pendingWidth;
      }
    }
    if (state.pendingHeight !== null) {
      if (state.pendingHeight.auto) delete heightOverrides[key];
      else heightOverrides[key] = state.pendingHeight.height;
    }
    const widthChanged = widthOverrides[key] !== state.originalWidthOverride;
    const heightChanged = heightOverrides[key] !== state.originalHeightOverride;
    if (state.pendingHeight !== null) {
      applyModuleHeight(node, key);
    }
    if (widthChanged) {
      saveLayoutWidths(widthOverrides);
    }
    if (heightChanged) {
      saveLayoutHeights(heightOverrides);
    }
    if (widthChanged || heightChanged) {
      announceSaved();
      if (widthChanged) renderLayoutEditor();
      scheduleMasonry();
    }
  }

  function layoutBlocksFromBody() {
    const items = [...body.children].filter((node) => (
      node.classList.contains('module') || node.classList.contains('inline-warning')
    ));
    const nodesByKey = new Map();
    for (const item of items) {
      if (!item.classList.contains('module')) continue;
      const key = item.dataset.moduleKey;
      if (key) nodesByKey.set(key, item);
    }
    const blocks = [];
    const seenGroups = new Set();
    for (const item of items) {
      const key = item.dataset.moduleKey;
      const group = key ? horizontalGroupFor(horizontalGroups, key) : null;
      if (!group) {
        blocks.push({ group: null, nodes: [item] });
        continue;
      }
      if (seenGroups.has(group)) continue;
      seenGroups.add(group);
      const nodes = group
        .map((memberKey) => nodesByKey.get(memberKey))
        .filter(Boolean);
      if (nodes.length) blocks.push({ group, nodes });
    }
    return blocks;
  }

  function layoutNodeWidth(node, columns) {
    const key = node.dataset.moduleKey;
    const module = key ? MODULE_BY_KEY.get(key) : null;
    return module ? fixedModuleWidth(module, columns) : columns;
  }

  function measureLayoutHeight(node, width) {
    node.style.gridColumn = `1 / span ${width}`;
    node.style.gridRow = '';
    adaptModuleHeading(node);
    return node.getBoundingClientRect().height;
  }

  // Measuring grid placement temporarily clears row spans, which can collapse
  // the page and clamp window.scrollY. Restore it after the final placement.
  function restoreWindowScroll(scrollX, scrollY) {
    if (window.scrollX === scrollX && window.scrollY === scrollY) return;
    body.getBoundingClientRect();
    window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
  }

  function isAutoHeightNode(node) {
    const key = node?.dataset?.moduleKey;
    return Boolean(key)
      && node.classList.contains('module')
      && !Number.isInteger(heightOverrides[key]);
  }

  function layoutCardHeight(node, height) {
    return isAutoHeightNode(node) ? snapModuleHeightUp(height) : height;
  }

  function applyAutoMinHeight(node, height) {
    if (isAutoHeightNode(node)) node.style.minHeight = `${height}px`;
  }

  function applyStandardLayout() {
    if (!currentModules || !body.isConnected) return;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const blocks = layoutBlocksFromBody();
    if (!blocks.length) return;
    headingMetricCache.clear();
    const items = blocks.flatMap((block) => block.nodes);
    for (const item of items) {
      item.style.gridColumn = '';
      item.style.gridRow = '';
      item.style.minHeight = '';
    }
    const columns = bodyGridColumns();
    const plans = blocks.map((block) => {
      const entries = block.nodes.map((node) => ({
        node,
        width: layoutNodeWidth(node, columns),
      }));
      return { packed: packRowGroups(entries, columns) };
    });
    let x = 0;
    let bandStart = 0;
    let bandRows = 0;
    for (const { packed } of plans) {
      if (x > 0 && x + packed.width > columns) {
        bandStart += bandRows;
        x = 0;
        bandRows = 0;
      }
      for (const [rowIndex, row] of packed.rows.entries()) {
        for (const entry of row.items) {
          entry.node.style.gridColumn = `${x + entry.column + 1} / span ${entry.width}`;
          entry.node.style.gridRow = `${bandStart + rowIndex + 1} / span 1`;
          adaptModuleHeading(entry.node);
        }
      }
      bandRows = Math.max(bandRows, packed.rows.length);
      x += packed.width;
    }
    for (const block of blocks) {
      for (const node of block.nodes) {
        if (!isAutoHeightNode(node)) continue;
        applyAutoMinHeight(node, layoutCardHeight(node, node.getBoundingClientRect().height));
      }
    }
    restoreWindowScroll(scrollX, scrollY);
  }

  function scheduleMasonry() {
    if (masonryFrame) cancelAnimationFrame(masonryFrame);
    masonryFrame = requestAnimationFrame(() => {
      masonryFrame = 0;
      if (adaptiveLayout) applyMasonry();
      else applyStandardLayout();
      syncAllModuleOverflow();
    });
  }

  /**
   * Fill holes left by tall modules. CSS grid alone aligns rows, which leaves
   * a large blank area under shorter neighbours. Use a skyline placement pass:
   * every module keeps its column span, but gets an explicit row span and start
   * position, allowing later modules to occupy the free space.
   */
  function applyMasonry() {
    if (!currentModules || !body.isConnected) return;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const blocks = layoutBlocksFromBody();
    if (!blocks.length) return;
    headingMetricCache.clear();
    const items = blocks.flatMap((block) => block.nodes);
    for (const item of items) {
      item.style.gridColumn = '';
      item.style.gridRow = '';
      item.style.minHeight = '';
    }

    const computed = getComputedStyle(body);
    const columns = bodyGridColumns();
    // The masonry grid uses 1px rows and no row gap. Spacing is added to each
    // item's row span instead, so a module never gains an arbitrary extra gap
    // from rounding its height up to a coarse row track.
    const rowGap = Number.parseFloat(computed.columnGap) || 16;
    const heights = Array(columns).fill(0);

    const plans = blocks.map((block) => {
      const grouped = Boolean(block.group && block.nodes.length > 1);
      if (grouped) {
        const entries = block.nodes.map((node) => ({
          node,
          key: node.dataset.moduleKey,
          width: layoutNodeWidth(node, columns),
        }));
        const packed = packRowGroups(entries, columns);
        for (const row of packed.rows) {
          for (const entry of row.items) {
            entry.height = layoutCardHeight(
              entry.node,
              measureLayoutHeight(entry.node, entry.width),
            );
          }
          row.height = Math.max(...row.items.map((entry) => entry.height));
          row.units = Math.max(1, Math.ceil((row.height + rowGap) / MASONRY_ROW_HEIGHT));
        }
        const units = packed.rows.reduce((sum, row) => sum + row.units, 0);
        return {
          block,
          grouped: true,
          preferred: packed.width,
          candidates: [{ width: packed.width, units, packed }],
        };
      }
      const node = block.nodes[0];
      const moduleKey = node.dataset.moduleKey;
      const module = moduleKey ? MODULE_BY_KEY.get(moduleKey) : null;
      const widths = module ? widthCandidates(module, columns) : [columns];
      const candidates = widths.map((width) => {
        const height = layoutCardHeight(node, measureLayoutHeight(node, width));
        return {
          width,
          height,
          units: Math.max(1, Math.ceil((height + rowGap) / MASONRY_ROW_HEIGHT)),
        };
      });
      const preferred = module
        ? Math.max(1, Math.round((columns * module.preferred) / 12))
        : columns;
      return {
        block,
        grouped: false,
        candidates,
        preferred,
      };
    });

    for (const plan of plans) {
      let best = null;
      for (const candidate of plan.candidates) {
        for (let column = 0; column <= columns - candidate.width; column += 1) {
          let row = 0;
          for (let offset = 0; offset < candidate.width; offset += 1) {
            row = Math.max(row, heights[column + offset]);
          }
          const distance = Math.abs(candidate.width - plan.preferred);
          const bestDistance = best ? Math.abs(best.width - plan.preferred) : Number.POSITIVE_INFINITY;
          if (!best
            || row < best.row
            || (row === best.row && distance < bestDistance)
            || (row === best.row && distance === bestDistance && candidate.width > best.width)) {
            best = { row, column, ...candidate };
          }
        }
      }
      if (!best) {
        best = {
          row: Math.max(...heights),
          column: 0,
          ...plan.candidates[plan.candidates.length - 1],
        };
      }
      if (plan.grouped) {
        let rowOffset = 0;
        for (const row of best.packed.rows) {
          for (const entry of row.items) {
            entry.node.style.gridColumn = `${best.column + entry.column + 1} / span ${entry.width}`;
            entry.node.style.gridRow = `${best.row + rowOffset + 1} / span ${row.units}`;
            applyAutoMinHeight(entry.node, entry.height);
            adaptModuleHeading(entry.node);
          }
          rowOffset += row.units;
        }
      } else {
        const node = plan.block.nodes[0];
        node.style.gridColumn = `${best.column + 1} / span ${best.width}`;
        node.style.gridRow = `${best.row + 1} / span ${best.units}`;
        applyAutoMinHeight(node, best.height);
        adaptModuleHeading(node);
      }
      for (let offset = 0; offset < best.width; offset += 1) {
        heights[best.column + offset] = best.row + best.units;
      }
    }
    restoreWindowScroll(scrollX, scrollY);
  }

  function clearEditingNode(node) {
    const handle = node.querySelector(':scope > .module-drag-handle');
    node.draggable = false;
    node.classList.remove('module--editing', 'is-dragging');
    handle?.remove();
    node.querySelectorAll(':scope > .module-resize-handle').forEach((resizeHandle) => resizeHandle.remove());
  }

  function bindEditingNode(key, node, { isGroup = false } = {}) {
    node.draggable = !resizeState || resizeState.key !== key;
    node.classList.add('module--editing');
    if (node.dataset.dragBound !== '1') {
      node.addEventListener('dragstart', (event) => beginDrag(event, key, node));
      node.addEventListener('dragend', () => endDrag(false));
      node.addEventListener('dragover', (event) => markDrop(event, node, key));
      node.addEventListener('drop', (event) => dropOn(event, node, key));
      node.dataset.dragBound = '1';
    }
    if (!node.querySelector(':scope > .module-drag-handle')) {
      const name = isGroup
        ? i18n.t('layout.dragTabGroup')
        : i18n.t('layout.dragHandle', { name: i18n.t(MODULE_BY_KEY.get(key).labelKey) });
      const nextHandle = el('button', {
        class: 'module-drag-handle',
        type: 'button',
        draggable: true,
        attrs: {
          'aria-label': name,
          'aria-describedby': 'layout-hint',
          title: name,
        },
      }, icon('drag', 'icon'));
      nextHandle.addEventListener('keydown', (event) => keyboardReorder(event, key));
      nextHandle.addEventListener(
        'pointerdown',
        (event) => startPointerDrag(event, key, node),
      );
      node.prepend(nextHandle);
    }
    for (const edge of ['right', 'bottom']) {
      if (!node.querySelector(`:scope > .module-resize-handle--${edge}`)) {
        node.append(createResizeHandle(key, node, edge));
      }
    }
  }

  function syncModuleEditing() {
    body.classList.toggle('layout-editing', editorOpen);
    document.documentElement.classList.toggle('layout-editing', editorOpen);
    for (const [key, node] of Object.entries(currentModules || {})) {
      if (!node) continue;
      if (groupForModule(groups, key)) {
        clearEditingNode(node);
        continue;
      }
      if (!editorOpen) {
        clearEditingNode(node);
        continue;
      }
      bindEditingNode(key, node);
    }
    for (const ui of currentGroups.values()) {
      if (!editorOpen) {
        clearEditingNode(ui.node);
        continue;
      }
      bindEditingNode(ui.group.tabs[0], ui.node, { isGroup: true });
    }
  }

  function onGroupTabKeydown(event, group, key) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const visibleTabs = groupVisibleTabs(group);
    if (visibleTabs.length < 2) return;
    const currentIndex = visibleTabs.indexOf(key);
    let nextIndex = currentIndex;
    if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = visibleTabs.length - 1;
    else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + visibleTabs.length) % visibleTabs.length;
    } else {
      nextIndex = (currentIndex + 1) % visibleTabs.length;
    }
    event.preventDefault();
    const nextKey = visibleTabs[nextIndex];
    if (nextKey !== group.active) activateGroupTab(group, nextKey, { focus: true });
    else currentGroups.get(group.id)?.tabs.get(nextKey)?.focus({ preventScroll: true });
  }

  function buildGroupNode(group) {
    const visibleTabs = groupVisibleTabs(group).filter((key) => currentModules?.[key]);
    if (!visibleTabs.length) return null;
    if (!visibleTabs.includes(group.active)) {
      group.active = visibleTabs[0];
      saveTabGroups(groups);
    }
    const anchorKey = group.tabs[0];
    const anchorModule = MODULE_BY_KEY.get(anchorKey);
    if (!anchorModule) return null;
    const runtime = groupRuntime(group);
    runtime.pauseHover = false;
    runtime.pauseFocus = false;
    const activeKey = group.active;
    const tabId = (key) => `tab-${group.id}-${key}`;
    const panelId = (key) => `tab-panel-${group.id}-${key}`;
    const tabButtons = new Map();
    const tabPanels = new Map();
    const tablist = el('div', {
      class: 'tab-group__tabs',
      attrs: {
        role: 'tablist',
        'aria-label': i18n.t('layout.tabGroup'),
        'aria-orientation': 'horizontal',
      },
    });
    for (const key of visibleTabs) {
      const tabModule = MODULE_BY_KEY.get(key);
      if (!tabModule) continue;
      const selected = key === activeKey;
      const button = el('button', {
        type: 'button',
        class: `tab-group__tab${selected ? ' is-active' : ''}`,
        id: tabId(key),
        draggable: true,
        text: i18n.t(tabModule.labelKey),
        attrs: {
          role: 'tab',
          'aria-controls': panelId(key),
          'aria-selected': String(selected),
          tabindex: selected ? '0' : '-1',
        },
        dataset: { tabKey: key },
      });
      button.addEventListener('click', () => activateGroupTab(group, key));
      button.addEventListener('keydown', (event) => onGroupTabKeydown(event, group, key));
      button.addEventListener('dragstart', (event) => beginTabDrag(event, group, key));
      button.addEventListener('dragend', (event) => endTabDrag(event, key));
      button.addEventListener('pointerdown', (event) => startTabPointerDrag(event, group, key));
      tabButtons.set(key, button);
      tablist.append(button);
    }

    const autoInput = el('input', {
      type: 'checkbox',
      id: `tab-group-auto-${group.id}`,
      checked: group.autoSwitch,
    });
    const intervalInput = el('input', {
      type: 'number',
      id: `tab-group-interval-${group.id}`,
      min: 3,
      max: 300,
      step: 1,
      inputMode: 'numeric',
      value: String(Math.max(1, Math.round(group.intervalMs / 1000))),
    });
    const removeButton = el('button', {
      type: 'button',
      class: 'button button--ghost tab-group__remove',
      text: i18n.t('layout.removeFromGroup'),
    });
    const menuPanel = el('div', {
      class: 'tab-group__menu-panel',
      attrs: { role: 'group', 'aria-label': i18n.t('layout.tabGroupSettings') },
    },
      el('label', { class: 'tab-group__field' },
        autoInput,
        el('span', { text: i18n.t('layout.autoSwitch') }),
      ),
      el('label', { class: 'tab-group__field' },
        el('span', { text: i18n.t('layout.autoSwitchInterval') }),
        intervalInput,
        el('span', { class: 'tab-group__unit', text: i18n.t('layout.seconds') }),
      ),
      removeButton,
    );
    const menu = el('details', { class: 'tab-group__menu' },
      el('summary', {
        class: 'tab-group__menu-trigger',
        attrs: {
          'aria-label': i18n.t('layout.tabGroupSettings'),
          title: i18n.t('layout.tabGroupSettings'),
        },
      }, icon('settings', 'icon')),
      menuPanel,
    );
    autoInput.addEventListener('change', () => {
      group.autoSwitch = autoInput.checked;
      saveTabGroups(groups);
      resetGroupRuntime(group);
      syncGroupTicker();
      refreshGroupProgress(group);
    });
    intervalInput.addEventListener('change', () => {
      const raw = intervalInput.value.trim();
      if (!raw || !Number.isFinite(Number(raw))) {
        intervalInput.value = String(Math.round(group.intervalMs / 1000));
        return;
      }
      const nextMs = clampTabIntervalMs(Number(raw) * 1000);
      group.intervalMs = nextMs;
      intervalInput.value = String(Math.round(nextMs / 1000));
      saveTabGroups(groups);
      resetGroupRuntime(group);
      syncGroupTicker();
      refreshGroupProgress(group);
    });
    removeButton.addEventListener('click', () => {
      menu.open = false;
      removeTabFromGroup(group, group.active);
    });

    const progressFill = el('span', { class: 'tab-group__progress-fill' });
    const progress = el('div', {
      class: 'tab-group__progress',
      attrs: {
        role: 'progressbar',
        'aria-label': i18n.t('layout.autoSwitchProgress'),
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        'aria-valuenow': '0',
      },
    }, progressFill);
    const panelsHost = el('div', { class: 'tab-group__panels' });
    for (const key of visibleTabs) {
      const tabModuleNode = currentModules[key];
      if (!tabModuleNode) continue;
      tabModuleNode.classList.add('tab-panel__module');
      const selected = key === activeKey;
      const panel = el('div', {
        class: `tab-panel${selected ? ' is-current' : ''}`,
        id: panelId(key),
        attrs: {
          role: 'tabpanel',
          'aria-labelledby': tabId(key),
          'aria-hidden': String(!selected),
        },
      }, tabModuleNode);
      panel.toggleAttribute('inert', !selected);
      tabPanels.set(key, panel);
      panelsHost.append(panel);
    }
    const content = el('div', { class: 'module__content' }, panelsHost);
  content.addEventListener('scroll', () => {
    updateModuleScrollFeedback(node);
  }, { passive: true });
  const node = el('section', {
      class: `panel module tab-group module--${anchorModule.span}`,
      dataset: { groupId: group.id, moduleKey: anchorKey },
    },
      el('div', { class: 'tab-group__bar' }, tablist, menu),
      progress,
      content,
  );
  node.style.viewTransitionName = `module-${anchorKey}`;
  bindPagedWheel(node);
  bindModuleScrollSnapping(node, content);

    node.addEventListener('pointerenter', () => {
      runtime.pauseHover = true;
    });
    node.addEventListener('pointerleave', () => {
      runtime.pauseHover = false;
    });
    node.addEventListener('focusin', () => {
      runtime.pauseFocus = true;
    });
    node.addEventListener('focusout', (event) => {
      if (!node.contains(event.relatedTarget)) runtime.pauseFocus = false;
    });

    currentGroups.set(group.id, {
      group,
      node,
      tabs: tabButtons,
      panels: tabPanels,
      progress,
      progressFill,
      autoInput,
      intervalInput,
      removeButton,
      visibleTabs,
    });
    refreshGroupProgress(group);
    return node;
  }

  function applyLayout() {
    if (!currentModules) return;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    if (sanitizeHorizontalGroups()) saveHorizontalGroups(horizontalGroups);
    tabPointerDrag?.cleanup?.();
    if (tabDrag) tabDrag = null;
    currentGroups = new Map();
    body.replaceChildren();
    if (currentWarning) body.append(currentWarning);
    const greenScreen = isGreenScreenActive();
    for (const key of layoutOrder) {
      const node = currentModules[key];
      const module = MODULE_BY_KEY.get(key);
      if (!module) continue;
      const group = groupForModule(groups, key);
      if (group) {
        if (group.tabs[0] !== key) continue;
        const groupNode = buildGroupNode(group);
        if (groupNode) body.append(groupNode);
        continue;
      }
      if (!node || isModuleHidden(key) || isModuleAutoHidden(key)) continue;
      if (!greenScreenModuleAllowed(key, greenScreen, greenScreenConfig)) continue;
      body.append(node);
    }
    for (const ui of currentGroups.values()) {
      const runtime = groupRuntimes.get(ui.group.id);
      if (runtime) {
        runtime.pauseHover = ui.node.matches(':hover');
        runtime.pauseFocus = ui.node.contains(document.activeElement);
      }
    }
    body.classList.toggle('is-fixed', !adaptiveLayout);
    syncModuleEditing();
    applyModuleHeights();
    if (!body.isConnected) {
      scheduleMasonry();
      restoreWindowScroll(scrollX, scrollY);
      return;
    }
    if (adaptiveLayout) applyMasonry();
    else applyStandardLayout();
    syncAllModuleOverflow();
    restoreWindowScroll(scrollX, scrollY);
  }

  resetLayoutButton.addEventListener('click', () => {
    const restored = Object.keys(completedModules);
    layoutOrder = [...DEFAULT_LAYOUT];
    widthOverrides = {};
    heightOverrides = {};
    adaptiveLayout = true;
    groups = defaultTabGroups();
    horizontalGroups = [];
    hiddenModules.clear();
    completedModules = {};
    saveLayoutOrder(layoutOrder);
    saveLayoutWidths(widthOverrides);
    saveLayoutHeights(heightOverrides);
    saveAdaptiveLayout(adaptiveLayout);
    saveTabGroups(groups);
    saveHorizontalGroups(horizontalGroups);
    saveHiddenModules(hiddenModules);
    saveCompletedModules(completedModules);
    clearTodoTasksForModules(restored);
    pruneGroupRuntimes();
    syncGroupTicker();
    syncAdaptiveButton();
    transitionLayout(() => applyLayout());
    renderLayoutEditor();
    announceSaved();
  });

  function setLoading(value) {
    loading = Boolean(value);
    refreshButton.disabled = loading;
    refreshButton.classList.toggle('is-loading', loading);
    refreshLabel.textContent = loading ? i18n.t('live.refreshing') : i18n.t('live.refresh');
  }

  function renderStatus() {
    statusHost.replaceChildren();
    const serverStarting = Boolean(currentMeta?.serverStarting);
    serverStartHint.hidden = !serverStarting;
    serverStartHint.textContent = serverStarting ? i18n.t('live.serverStarting') : '';
    const staticMode = Boolean(currentMeta?.static);
    const fetchedAt = currentMeta?.fetchedAt;
    const items = [
      el('span', { class: 'live-status__item' },
        el('span', {
          class: `live-dot${staticMode ? ' live-dot--danger' : ''}`,
          attrs: { 'aria-hidden': 'true' },
        }),
        fetchedAt ? i18n.t('live.updatedAt', { time: i18n.formatDateTime(fetchedAt) }) : i18n.t('common.loading'),
      ),
    ];
    if (staticMode) {
      items.push(el('span', { class: 'live-status__item muted', text: i18n.t('live.snapshotNote') }));
    }
    if (currentMeta?.stale) items.push(badge(i18n.t('live.cached'), 'gold'));
    statusHost.append(...items);
  }

  function buildModules() {
    currentModules = {
      cycles: renderCycles(currentModel, i18n, loc),
      darvo: renderDarvo(currentModel, i18n, loc),
      nightwave: renderNightwave(currentModel, i18n, loc),
      arbitration: renderArbitration(currentModel, i18n, loc),
      alerts: renderAlerts(currentModel, i18n, loc),
      invasions: renderInvasions(currentModel, i18n, loc),
      events: renderActivities(currentModel, i18n, loc),
      bountyCetus: renderBountyModule(currentModel, i18n, loc, {
        key: 'bountyCetus',
        regionKey: 'ostrons',
        titleKey: 'section.bountyCetus',
      }),
      bountySolaris: renderBountyModule(currentModel, i18n, loc, {
        key: 'bountySolaris',
        regionKey: 'solaris',
        titleKey: 'section.bountySolaris',
      }),
      bountyEntrati: renderBountyModule(currentModel, i18n, loc, {
        key: 'bountyEntrati',
        regionKey: 'entrati',
        titleKey: 'section.bountyEntrati',
      }),
      bountyZariman: renderBountyModule(currentModel, i18n, loc, {
        key: 'bountyZariman',
        regionKey: 'holdfasts',
        titleKey: 'section.bountyZariman',
        manifestKey: 'ZarimanSyndicate',
      }),
      bountyCavia: renderBountyModule(currentModel, i18n, loc, {
        key: 'bountyCavia',
        regionKey: 'cavia',
        titleKey: 'section.bountyCavia',
        manifestKey: 'EntratiLabSyndicate',
      }),
      bountyHex: renderBountyModule(currentModel, i18n, loc, {
        key: 'bountyHex',
        regionKey: 'hex',
        titleKey: 'section.bountyHex',
        manifestKey: 'HexSyndicate',
        agents: HEX_ALLY_AGENTS,
      }),
      bountyFornax: renderFornaxBountyModule(currentModel, i18n, loc),
      voidTrader: renderVoidTrader(currentModel, i18n, loc),
      sentientAnomaly: renderSentientAnomaly(currentModel, i18n, loc),
      sortie: renderSortieLike({
        model: currentModel,
        i18n,
        loc,
        key: 'sortie',
        titleKey: 'section.sortie',
        emptyKey: 'sortie.empty',
      }),
      archon: renderSortieLike({
        model: currentModel,
        i18n,
        loc,
        key: 'archon',
        titleKey: 'section.archon',
        emptyKey: 'archon.empty',
      }),
      clanWeekly: renderClanWeekly(currentModel, i18n, loc),
      circuit: renderCircuit(currentModel, i18n, loc),
      steelPathShop: renderSteelPathShop(currentModel, i18n, loc),
      steelPathIncursions: renderSteelPathIncursions(currentModel, i18n, loc),
      tenetWeapons: renderWeaponStore('tenet', i18n, loc, remoteWeaponStores),
      codaWeapons: renderWeaponStore('coda', i18n, loc, remoteWeaponStores),
      archimedeaDeep: renderArchimedea(currentModel, i18n, loc, 'deep'),
      archimedeaTemporal: renderArchimedea(currentModel, i18n, loc, 'temporal'),
      fissuresNormal: renderFissureModule(currentModel, i18n, loc, 'fissuresNormal', 'normal', 'section.fissuresNormal'),
      fissuresSteel: renderFissureModule(currentModel, i18n, loc, 'fissuresSteel', 'steel', 'section.fissuresSteel'),
      fissuresStorm: renderFissureModule(currentModel, i18n, loc, 'fissuresStorm', 'storm', 'section.fissuresStorm'),
    };
    attachModuleActions();
    wrapModuleContents();
  }

  function renderBody({ preserveScroll = false } = {}) {
    const scrollY = preserveScroll && body.isConnected ? window.scrollY : null;
    endResize(false);
    body.replaceChildren();
    currentModules = null;
    currentGroups = new Map();
    currentWarning = null;
    if (!currentModel) {
      body.append(currentError ? renderError(i18n, currentError) : renderLoading(i18n));
      return;
    }
    if (currentError) {
      currentWarning = el('div', { class: 'inline-warning', attrs: { role: 'alert' } },
        icon('alert', 'icon'),
        el('span', { text: currentError }),
      );
    }
    buildModules();
    restoreCompletedModules();
    applyLayout();
    if (scrollY != null) {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo(0, Math.min(scrollY, maxScroll));
    }
  }

  function update(next = {}) {
    if ('model' in next) currentModel = next.model;
    if ('meta' in next) currentMeta = next.meta;
    if ('error' in next) currentError = next.error;
    if ('loading' in next) setLoading(next.loading);
    renderStatus();
    renderBody({ preserveScroll: true });
    if (needsWeaponStoreRefresh(remoteWeaponStores)) refreshWeaponStores();
  }

  function refreshWeaponStores() {
    if (weaponStoresLoading) return;
    if (Date.now() - weaponStoresLoadedAt < WEAPON_STORES_MIN_REFRESH_MS) return;
    weaponStoresLoading = true;
    fetchRemoteWeaponStores().then((payload) => {
      if (!weaponStoresAlive || !payload?.data) return;
      weaponStoresLoadedAt = Date.now();
      const next = payload.data;
      if (JSON.stringify(next) === JSON.stringify(remoteWeaponStores)) return;
      remoteWeaponStores = next;
      if (currentModel) renderBody({ preserveScroll: true });
    }).catch(() => {
      // The bundled offers remain visible when the store data endpoint is unavailable.
    }).finally(() => {
      weaponStoresLoading = false;
    });
  }

  let masonryWidth = window.innerWidth;
  const onResize = () => {
    if (window.innerWidth === masonryWidth) return;
    masonryWidth = window.innerWidth;
    scheduleMasonry();
  };
  const onCompletionStorageChange = (event) => {
    if (event.key !== null && event.key !== COMPLETED_KEY) return;
    completedModules = loadCompletedModules();
    if (!currentModel) return;
    restoreCompletedModules();
    if (currentModules) applyLayout();
    renderLayoutEditor();
  };
  const unsubscribeGreenScreen = subscribeGreenScreen((active) => {
    if (active) {
      if (editorOpen) setEditorOpen(false);
      if (greenScreenDialog?.open) greenScreenDialog.close();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    if (currentModules) applyLayout();
    renderLayoutEditor();
  });
  const onVisibilityChange = () => {
    if (document.visibilityState !== 'visible') return;
    const now = Date.now();
    for (const runtime of groupRuntimes.values()) runtime.lastTick = now;
  };
  const closeTabGroupMenus = (event) => {
    for (const menu of document.querySelectorAll('.tab-group__menu[open]')) {
      if (!menu.contains(event.target)) menu.open = false;
    }
  };
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('storage', onCompletionStorageChange);
  document.addEventListener('visibilitychange', onVisibilityChange);
  document.addEventListener('pointerdown', closeTabGroupMenus);
  if (document.fonts?.ready) {
    document.fonts.ready.then(scheduleMasonry).catch(() => {});
  }

  syncAdaptiveButton();
  sanitizeHorizontalGroups(true);
  renderLayoutEditor();
  renderStatus();
  renderBody();
  if (needsWeaponStoreRefresh(remoteWeaponStores)) refreshWeaponStores();
  syncGroupTicker();
  completedTimer = window.setInterval(restoreCompletedModules, 60_000);
  return {
    node: page,
    update,
    setLoading,
    refreshDerived() {
      if (!currentModel) return;
      renderBody({ preserveScroll: true });
    },
    _cleanup() {
      weaponStoresAlive = false;
      endResize(false);
      endDrag(false);
      tabPointerDrag?.cleanup?.();
      document.removeEventListener('dragover', onDocumentDragOver);
      unsubscribeGreenScreen();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('storage', onCompletionStorageChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('pointerdown', closeTabGroupMenus);
      if (groupTicker) window.clearInterval(groupTicker);
      groupTicker = 0;
      if (masonryFrame) cancelAnimationFrame(masonryFrame);
      masonryFrame = 0;
      if (completedTimer) window.clearInterval(completedTimer);
      completedTimer = 0;
      document.documentElement.classList.remove('layout-editing');
      body.classList.remove('layout-editing');
      greenScreenDialog?.remove();
      greenScreenDialog = null;
      document.querySelectorAll('dialog.circuit-dialog').forEach((dialog) => dialog.close());
    },
  };
}
