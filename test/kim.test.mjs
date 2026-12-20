import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  buildKimFlowGraph,
  createKimSession,
  prepareKimData,
  searchKim,
  systemText,
} from '../public/js/kim.js';

const data = prepareKimData(JSON.parse(fs.readFileSync('public/data/kim.json', 'utf8')));

test('bundled KIM data contains the full dialogue corpus', () => {
  assert.equal(data.meta.rooms, 14);
  assert.equal(data.meta.conversations, 498);
  assert.equal(data.meta.nodes, 41130);
  assert.ok(data.meta.version);
  assert.equal(data.rooms.reduce((sum, room) => sum + room.conversations.length, 0), 498);
});

test('KIM dialogue text uses the official localization table', () => {
  assert.match(data.meta.textSource, /official localization/i);
  assert.equal(
    data.text['/Lotus/Language/1999Texting/AoiRomance/TxtAoi_AoiRank2Convo5_860'][1],
    '对于日木国太空计划来说并不算太荒谬！',
  );
  assert.equal(
    data.text['/Lotus/Language/1999Texting/EleanorRomance/TxtEleanor_EleanorRank1Convo4_206'][1],
    '哦，天啊，我现在想起来了。死之阋神星。那些废弃船只。火卫二的表面。',
  );
  // The official TSV stores newlines as literal backslash-n sequences.
  const reply = data.text['/Lotus/Language/1999Texting/HexDialogue/TxtHex_HexRankUpTo2_25'][1];
  assert.equal(reply, '它？\n¿Qué?');
  assert.equal(reply.includes('\\n'), false);
});

test('KIM search matches Chinese and English text and groups matches by conversation', () => {
  const chinese = searchKim(data, '双衍王境', 'zh', '漂泊者');
  assert.ok(chinese.conversationCount > 0);
  assert.ok(chinese.matchCount >= chinese.conversationCount);
  assert.ok(chinese.groups.every((group) => group.matches.length > 0));
  assert.ok(chinese.groups.some((group) => group.matches
    .some((message) => message.text.includes('双衍王境'))));

  const english = searchKim(data, 'ghost', 'zh', '漂泊者');
  assert.ok(english.conversationCount > 0);
  assert.ok(english.groups[0].matches.some((message) => !message.text.toLowerCase().includes('ghost')));

  const tooShort = searchKim(data, '我', 'zh', '漂泊者');
  assert.equal(tooShort.tooShort, true);
  assert.equal(tooShort.groups.length, 0);
});

test('KIM simulator follows choices, applies Chemistry, and reaches an ending', () => {
  const session = createKimSession(data, 'ArthurDialogue_rom.dialogue', 'ArthurRank1Convo2', 'zh', {
    playerName: '漂泊者',
  });
  assert.ok(session.history.length > 0);
  assert.ok(session.pending.length > 0);
  assert.ok(session.pending.every((choice) => choice.kind === 'reply'));
  let rounds = 0;
  while (!session.finished && rounds < 100) {
    assert.ok(session.pending.length > 0);
    assert.equal(session.choose(0), true);
    rounds += 1;
  }
  assert.equal(session.finished, true);
  assert.equal(session.totalChemistry, 20);
  assert.ok(session.history.some((entry) => entry.kind === 'dialogue' && entry.chemistry === 10));
  assert.ok(session.history.some((entry) => entry.kind === 'choice' && entry.speaker === '漂泊者'));
  const ending = session.history.at(-1);
  assert.equal(ending.system, 'end');
  assert.match(systemText('zh', ending), /对话已结束/);

  session.restart();
  assert.equal(session.totalChemistry, 0);
  assert.ok(session.pending.length > 0);
});

test('KIM simulator marks boolean and condition branches for the condition heading', () => {
  const session = createKimSession(data, 'HexDialogue_rom.dialogue', 'HexFlareConvo1', 'zh', {
    playerName: '漂泊者',
  });
  assert.ok(session.pending.length > 0);
  assert.ok(session.pending.every((choice) => choice.kind === 'condition'));
});

test('every bundled KIM conversation can be played to an ending', () => {
  let finished = 0;
  for (const room of data.rooms) {
    for (const convo of room.conversations) {
      const session = createKimSession(data, room.id, convo, 'zh', { playerName: '漂泊者' });
      let rounds = 0;
      while (!session.finished && rounds < 500) {
        assert.ok(session.pending.length > 0, `${room.id}/${convo} stalled`);
        session.choose(0);
        rounds += 1;
      }
      assert.equal(session.finished, true, `${room.id}/${convo} did not finish`);
      finished += 1;
    }
  }
  assert.equal(finished, 498);
});

test('KIM flow graphs are built locally from bundled nodes and official localized text', () => {
  const graph = buildKimFlowGraph(data, 'ArthurDialogue_rom.dialogue', 'ArthurRank1Convo2', 'zh', {
    playerName: '漂泊者',
  });
  assert.equal(graph.roomLabel, 'Broadsword（亚瑟）');
  assert.equal(graph.startId, 21);
  assert.equal(graph.nodes.length, 20);
  assert.equal(graph.edges.length, 23);
  assert.equal(graph.nodes.find((entry) => entry.id === 20).text, '漂泊者。');
  assert.equal(graph.nodes.find((entry) => entry.id === 22).kind, 'choice');
  assert.equal(graph.nodes.find((entry) => entry.id === 21).kind, 'start');
  assert.ok(graph.edges.some((edge) => edge.from === 21 && edge.to === 20));

  let branchEdges = 0;
  for (const room of data.rooms) {
    for (const convo of room.conversations) {
      const current = buildKimFlowGraph(data, room.id, convo, 'zh', { playerName: '漂泊者' });
      assert.ok(current.nodes.length > 0, `${room.id}/${convo}`);
      assert.ok(current.nodes.every((entry) => Array.isArray(entry.node.pos)), `${room.id}/${convo} positions`);
      const ids = new Set(current.nodes.map((entry) => entry.id));
      assert.ok(current.edges.every((edge) => ids.has(edge.from) && ids.has(edge.to)), `${room.id}/${convo} edges`);
      branchEdges += current.edges.filter((edge) => edge.kind === 'branch').length;
    }
  }
  assert.ok(branchEdges > 0);
});
