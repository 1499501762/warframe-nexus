#!/usr/bin/env node
/**
 * Build the bundled KIM (instant messenger) dialogue dataset.
 *
 * Dialogue graph structure: the public KIM export files published by
 * browse.wf (https://kim.browse.wf). Dialogue text: the official Warframe
 * localization TSV extracted by the local ee-localization workflow. The
 * browse.wf dictionaries are only a fallback for tags missing from that TSV.
 *
 * Usage:
 *   node scripts/build-kim.mjs [--source <dir>] [--tsv <path>] [--out <path>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stampDataVersions } from './stamp-data-versions.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = {
  source: path.join(ROOT, '..', 'out', 'skill-cache', 'kim'),
  tsv: path.join(ROOT, '..', 'out', 'skill-cache', 'ee-localization', 'Warframe_zh_en.tsv'),
  out: path.join(ROOT, 'public', 'data', 'kim.json'),
};
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i] === '--source') args.source = process.argv[++i];
  else if (process.argv[i] === '--tsv') args.tsv = process.argv[++i];
  else if (process.argv[i] === '--out') args.out = process.argv[++i];
  else if (process.argv[i] === '--help' || process.argv[i] === '-h') {
    console.log('node scripts/build-kim.mjs [--source <dir>] [--tsv <path>] [--out <path>]');
    process.exit(0);
  }
}

if (!fs.existsSync(args.source)) {
  console.error(`KIM source directory not found: ${args.source}`);
  process.exit(1);
}
if (!fs.existsSync(args.tsv)) {
  console.error(`Official localization TSV not found: ${args.tsv}`);
  console.error('Run ee-localization first, or pass --tsv <path>.');
  process.exit(1);
}

const ROOM_CONFIG = [
  ['HexDialogue_rom.dialogue', 'The Hex', '六人组', 'The Hex'],
  ['ArthurDialogue_rom.dialogue', 'Broadsword (Arthur)', 'Broadsword（亚瑟）', 'Broadsword'],
  ['EleanorDialogue_rom.dialogue', 'Salem (Eleanor)', 'Salem（埃莉诺）', 'Salem'],
  ['LettieDialogue_rom.dialogue', 'Belladona ~{@ (Lettie)', 'Belladona ~{@（莱蒂）', 'Belladona ~{@'],
  ['JabirDialogue_rom.dialogue', 'H16h V0l7463 (Amir)', 'H16h V0l7463（阿米尔）', 'H16h V0l7463'],
  ['AoiDialogue_rom.dialogue', 'xX GLIMMER Xx (Aoi)', 'xX GLIMMER Xx（碧）', 'xX GLIMMER Xx'],
  ['QuincyDialogue_rom.dialogue', 'Soldja1Shot1kil (Quincy)', 'Soldja1Shot1kil（昆西）', 'Soldja1Shot1kil'],
  ['FlareDialogue_rom.dialogue', 'Liminus_Star (Flare)', 'Liminus_Star（弗莱尔）', 'Liminus_Star'],
  ['KayaDialogue_rom.dialogue', 'KOLTrial_5115 (Kaya)', 'KOLTrial_5115（卡娅）', 'KOLTrial_5115'],
  ['MinervaVelemirDialogue_rom.dialogue', 'Minerva, Velimir', '米尼娃、维利米尔', 'Minerva, Velimir'],
  ['LoidDialogue_rom.dialogue', 'POM2_LAB1 (Loid)', 'POM2_LAB1（洛德）', 'POM2_LAB1'],
  ['LyonDialogue_rom.dialogue', 'Lyon', '里昂', 'Lyon'],
  ['MarieDialogue_rom.dialogue', 'Marie', '玛丽', 'Marie'],
  ['RoatheDialogue_rom.dialogue', 'Roathe', '罗瑟', 'Roathe'],
];

const TYPE_CODES = {
  '/EE/Types/Engine/DialogueNode': 'dialogue',
  '/EE/Types/Engine/PlayerChoiceDialogueNode': 'choice',
  '/EE/Types/Engine/ChemistryDialogueNode': 'chemistry',
  '/EE/Types/Engine/StartDialogueNode': 'start',
  '/EE/Types/Engine/EndDialogueNode': 'end',
  '/EE/Types/Engine/SetBooleanDialogueNode': 'setBool',
  '/EE/Types/Engine/CheckBooleanDialogueNode': 'checkBool',
  '/EE/Types/Engine/ResetBooleanDialogueNode': 'resetBool',
  '/EE/Types/Engine/CheckMultiBooleanDialogueNode': 'checkMulti',
  '/EE/Types/Engine/SpecialCompletionDialogueNode': 'special',
  '/EE/Types/Engine/CheckCounterDialogueNode': 'checkCounter',
  '/EE/Types/Engine/IncCounterDialogueNode': 'incCounter',
  '/EE/Types/Engine/CheckBooleanScriptDialogueNode': 'checkScript',
  '/EE/Types/Engine/ScriptDialogueNode': 'script',
};

const STRING_FIELDS = [
  ['LocTag', 'loc'],
  ['Speaker', 'speaker'],
  ['Content', 'content'],
  ['CounterName', 'counter'],
  ['ChemistryDelta', 'chemistry'],
];
const ARRAY_FIELDS = [
  ['Outgoing', 'out'],
  ['TrueNodes', 'yes'],
  ['FalseNodes', 'no'],
];

function compactNode(node) {
  const compact = { t: TYPE_CODES[node.type] || node.type };
  for (const [from, to] of STRING_FIELDS) {
    if (node[from] !== undefined) compact[to] = node[from];
  }
  for (const [from, to] of ARRAY_FIELDS) {
    if (Array.isArray(node[from])) compact[to] = node[from];
  }
  if (Array.isArray(node.Outputs)) {
    compact.outputs = node.Outputs.map((output) => ({
      expression: output.Expression || '',
      out: output.Outgoing || [],
    }));
  }
  if (Array.isArray(node.OtherDialogueInfos)) {
    compact.other = node.OtherDialogueInfos.map((info) => ({
      dialogue: info.Dialogue || '',
      tag: info.Tag || '',
    }));
  }
  if (node.Script && typeof node.Script === 'object') {
    compact.script = {
      script: node.Script.Script || '',
      fn: node.Script.Function || '',
    };
  }
  if (Array.isArray(node.GraphPos)) {
    compact.pos = node.GraphPos.map((value) => Math.round(Number(value) || 0));
  }
  return compact;
}

function naturalCompare(a, b) {
  return a.localeCompare(b, 'en', { numeric: true });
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
    const key = line.slice(0, tab);
    const en = line.slice(tab + 1, tab2);
    const zh = line.slice(tab2 + 1);
    rows.set(key, { en, zh });
  }
  return rows;
}

function displayLocalizationText(value) {
  return String(value ?? '').replace(/\\n/g, '\n');
}

const officialRows = parseOfficialLocalization(args.tsv);
const dictEn = JSON.parse(fs.readFileSync(path.join(args.source, 'dict-en.json'), 'utf8'));
const dictZh = JSON.parse(fs.readFileSync(path.join(args.source, 'dict-zh.json'), 'utf8'));

const rooms = [];
let totalNodes = 0;
let totalConvos = 0;
for (const [id, labelEn, labelZh, defaultSender] of ROOM_CONFIG) {
  const rawPath = path.join(args.source, `${id}.json`);
  if (!fs.existsSync(rawPath)) {
    console.error(`Missing KIM room file: ${rawPath}`);
    process.exit(1);
  }
  const rawNodes = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
  const nodes = rawNodes.map(compactNode);
  const conversations = nodes
    .filter((node) => node.t === 'start')
    .map((node) => node.content)
    .filter(Boolean)
    .sort(naturalCompare);
  rooms.push({
    id,
    label: { en: labelEn, zh: labelZh },
    defaultSender,
    conversations,
    nodes,
  });
  totalNodes += nodes.length;
  totalConvos += conversations.length;
}

const usedTags = new Set();
for (const room of rooms) {
  for (const node of room.nodes) {
    if (node.loc) usedTags.add(node.loc);
    if (node.speaker?.startsWith?.('/Lotus/Language/')) usedTags.add(node.speaker);
  }
}
const text = {};
let officialTextCount = 0;
let fallbackTextCount = 0;
for (const tag of usedTags) {
  const official = officialRows.get(tag);
  const officialEn = displayLocalizationText(official?.en);
  const officialZh = displayLocalizationText(official?.zh);
  const useOfficial = Boolean(officialEn && officialZh);
  const en = useOfficial ? officialEn : (dictEn[tag] ?? '');
  const zh = useOfficial ? officialZh : (dictZh[tag] ?? en);
  if (useOfficial) officialTextCount += 1;
  else fallbackTextCount += 1;
  if (en || zh) text[tag] = [en, zh];
}

const output = {
  meta: {
    generatedAt: new Date().toISOString(),
    source: 'https://kim.browse.wf',
    textSource: 'Warframe official localization TSV (ee-localization)',
    languages: ['en', 'zh'],
    rooms: rooms.length,
    conversations: totalConvos,
    nodes: totalNodes,
  },
  rooms,
  text,
};

fs.mkdirSync(path.dirname(args.out), { recursive: true });
fs.writeFileSync(args.out, `${JSON.stringify(output)}\n`, 'utf8');
await stampDataVersions(path.dirname(args.out));
console.log(`Wrote ${args.out}`);
console.log(`  rooms: ${rooms.length}`);
console.log(`  conversations: ${totalConvos}`);
console.log(`  nodes: ${totalNodes}`);
console.log(`  text tags: ${Object.keys(text).length}`);
console.log(`  official localization rows: ${officialTextCount}; browse.wf fallback rows: ${fallbackTextCount}`);
console.log(`  size: ${(fs.statSync(args.out).size / 1024 / 1024).toFixed(2)} MiB`);
