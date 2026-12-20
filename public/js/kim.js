export const KIM_MIN_QUERY_LENGTH = 2;

function naturalCompare(a, b) {
  return String(a).localeCompare(String(b), 'en', { numeric: true });
}

export function normalizeKimSearch(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u201a\u201b\u2032\u2035]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f\u2033\u2036]/g, '"')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim()
    .toLowerCase();
}

export function kimText(data, tag, lang = 'en') {
  const pair = data?.text?.[tag];
  if (!pair) return '';
  return lang === 'en' ? (pair[0] || pair[1] || '') : (pair[1] || pair[0] || '');
}

function speakerFor(data, room, node, lang, playerName) {
  if (node.t === 'choice') return playerName || 'Drifter';
  if (node.speaker) return kimText(data, node.speaker, lang) || node.speaker;
  return room.defaultSender || '';
}

function nodeText(data, node, lang) {
  if (node.loc) return kimText(data, node.loc, lang) || node.loc;
  return node.content || '';
}

function outgoingIds(node) {
  const ids = [];
  for (const id of node.out || []) ids.push(id);
  for (const id of node.yes || []) ids.push(id);
  for (const id of node.no || []) ids.push(id);
  for (const output of node.outputs || []) {
    for (const id of output.out || []) ids.push(id);
  }
  return ids;
}

function traceConversation(room, startId) {
  const seen = new Set();
  const stack = [startId];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    const node = room.nodes[id];
    if (!node) continue;
    seen.add(id);
    for (const next of outgoingIds(node)) {
      if (!seen.has(next)) stack.push(next);
    }
  }
  return [...seen].sort((a, b) => a - b);
}

export function prepareKimData(payload) {
  if (payload.__prepared) return payload;
  const rooms = (payload.rooms || []).map((room) => {
    const starts = new Map();
    for (let id = 0; id < room.nodes.length; id += 1) {
      const node = room.nodes[id];
      if (node.t === 'start' && node.content) starts.set(node.content, id);
    }
    const conversations = room.conversations?.length
      ? room.conversations
      : [...starts.keys()].sort(naturalCompare);
    const convoIndex = new Map();
    const nodeToConvo = new Map();
    for (const convo of conversations) {
      const startId = starts.get(convo);
      if (startId == null) continue;
      const nodeIds = traceConversation(room, startId);
      convoIndex.set(convo, { startId, nodeIds });
      for (const id of nodeIds) {
        if (!nodeToConvo.has(id)) nodeToConvo.set(id, convo);
      }
    }
    return { ...room, starts, conversations, convoIndex, nodeToConvo };
  });
  return { ...payload, rooms, __prepared: true };
}

export function findKimRoom(data, roomId) {
  return data.rooms.find((room) => room.id === roomId) || null;
}

export function getKimRoomLabel(room, lang = 'en') {
  return room.label?.[lang] || room.label?.en || room.id;
}

export function searchKim(data, rawQuery, lang = 'zh', playerName = 'Drifter') {
  const query = normalizeKimSearch(rawQuery);
  const empty = {
    query,
    tooShort: query.length > 0 && query.length < KIM_MIN_QUERY_LENGTH,
    groups: [],
    matchCount: 0,
    conversationCount: 0,
  };
  if (!query || query.length < KIM_MIN_QUERY_LENGTH) return empty;

  const groups = [];
  let matchCount = 0;
  for (const room of data.rooms) {
    for (let id = 0; id < room.nodes.length; id += 1) {
      const node = room.nodes[id];
      if (node.t !== 'dialogue' && node.t !== 'choice') continue;
      const convo = room.nodeToConvo.get(id);
      if (!convo) continue;
      const pair = data.text?.[node.loc || ''];
      if (!pair) continue;
      const candidates = [normalizeKimSearch(pair[0]), normalizeKimSearch(pair[1])];
      if (!candidates.some((candidate) => candidate.includes(query))) continue;
      let group = groups.find((entry) => entry.roomId === room.id && entry.convo === convo);
      if (!group) {
        group = {
          roomId: room.id,
          roomLabel: getKimRoomLabel(room, lang),
          convo,
          matches: [],
        };
        groups.push(group);
      }
      group.matches.push({
        nodeId: id,
        kind: node.t,
        speaker: speakerFor(data, room, node, lang, playerName),
        text: nodeText(data, node, lang),
      });
      matchCount += 1;
    }
  }
  const roomOrder = new Map(data.rooms.map((room, index) => [room.id, index]));
  const convoOrder = new Map(data.rooms.map((room) => [
    room.id,
    new Map(room.conversations.map((convo, index) => [convo, index])),
  ]));
  groups.sort((a, b) => (roomOrder.get(a.roomId) - roomOrder.get(b.roomId))
    || (convoOrder.get(a.roomId).get(a.convo) - convoOrder.get(b.roomId).get(b.convo)));
  return {
    ...empty,
    groups,
    matchCount,
    conversationCount: groups.length,
  };
}

export function buildKimFlowGraph(data, roomId, convo, lang = 'en', options = {}) {
  const room = findKimRoom(data, roomId);
  const info = room?.convoIndex?.get(convo);
  if (!room || !info) return null;
  const playerName = options.playerName || 'Drifter';
  const nodes = info.nodeIds.map((id) => {
    const node = room.nodes[id];
    return {
      id,
      kind: node.t,
      text: node.t === 'dialogue' || node.t === 'choice' ? nodeText(data, node, lang) : '',
      speaker: speakerFor(data, room, node, lang, playerName),
      node,
    };
  });
  const ids = new Set(info.nodeIds);
  const edges = [];
  for (const entry of nodes) {
    const node = entry.node;
    const add = (to, kind, label = '') => {
      if (ids.has(to)) edges.push({ from: entry.id, to, kind, label });
    };
    for (const to of node.out || []) add(to, 'normal');
    for (const to of node.yes || []) add(to, 'branch', 'true');
    for (const to of node.no || []) add(to, 'branch', 'false');
    for (const output of node.outputs || []) {
      for (const to of output.out || []) add(to, 'branch', output.expression || '');
    }
  }
  return {
    roomId,
    roomLabel: getKimRoomLabel(room, lang),
    convo,
    startId: info.startId,
    nodes,
    edges,
  };
}

function branchLabel(lang, kind, value) {
  if (lang === 'en') {
    if (kind === 'boolTrue') return `$ Boolean ${value} is true`;
    if (kind === 'boolFalse') return `$ Boolean ${value} is false`;
    if (kind === 'scriptTrue') return `$ ${value} evaluates to true`;
    if (kind === 'scriptFalse') return `$ ${value} evaluates to false`;
    if (kind === 'multi') return `$ ${String(value).split(', ').join(' & ')}`;
    if (kind === 'counter') return `$ Counter ${value}`;
  }
  if (kind === 'boolTrue') return `$ 布尔条件 ${value} 为真`;
  if (kind === 'boolFalse') return `$ 布尔条件 ${value} 为假`;
  if (kind === 'scriptTrue') return `$ ${value} 为真`;
  if (kind === 'scriptFalse') return `$ ${value} 为假`;
  if (kind === 'multi') return `$ ${String(value).split(', ').join(' & ')}`;
  if (kind === 'counter') return `$ 计数器 ${value}`;
  return value;
}

export function createKimSession(data, roomId, convo, lang = 'en', options = {}) {
  const room = findKimRoom(data, roomId);
  const info = room?.convoIndex?.get(convo);
  if (!room || !info) throw new Error('Conversation not found');
  const playerName = options.playerName || 'Drifter';
  const session = {
    roomId,
    convo,
    history: [],
    pending: [],
    finished: false,
    totalChemistry: 0,
  };

  function add(entry) {
    session.history.push(entry);
  }

  function processChoices(ids, chemistry) {
    const list = Array.isArray(ids) ? ids : [];
    session.pending = [];
    if (list.length === 1) return processNode(list[0], chemistry);
    if (list.length > 1) {
      session.finished = false;
      session.pending = list.map((id) => ({
        label: nodeText(data, room.nodes[id], lang) || id,
        target: [id],
        kind: room.nodes[id]?.t === 'choice' ? 'reply' : 'condition',
      }));
      return;
    }
    session.finished = true;
  }

  function processNode(id, chemistry) {
    const node = room.nodes[id];
    if (!node) {
      session.finished = true;
      return;
    }
    if (node.t === 'dialogue') {
      add({
        kind: 'dialogue',
        speaker: speakerFor(data, room, node, lang, playerName),
        text: nodeText(data, node, lang),
        chemistry: typeof chemistry === 'number' && chemistry !== 0 ? chemistry : null,
      });
      if (typeof chemistry === 'number') session.totalChemistry += chemistry;
      return processChoices(node.out, undefined);
    }
    if (node.t === 'choice') {
      add({ kind: 'choice', speaker: playerName, text: nodeText(data, node, lang) });
      return processChoices(node.out, chemistry);
    }
    if (node.t === 'chemistry') return processChoices(node.out, node.chemistry ?? 0);
    if (node.t === 'end') {
      add({ kind: 'system', system: 'end', chemistry: chemistry ?? null, next: node.content || '' });
      return processChoices(node.out, chemistry);
    }
    if (node.t === 'setBool' || node.t === 'resetBool') {
      add({ kind: 'system', system: 'setBool', name: node.content || '', value: node.t === 'setBool' });
      return processChoices(node.out, chemistry);
    }
    if (node.t === 'checkBool' || node.t === 'checkScript') {
      session.finished = false;
      const field = node.t === 'checkBool' ? node.content : `${node.script?.script || ''}:${node.script?.fn || ''}`;
      const prefix = node.t === 'checkBool' ? 'bool' : 'script';
      session.pending = [
        { label: branchLabel(lang, `${prefix}True`, field), target: node.yes || [], kind: 'condition' },
        { label: branchLabel(lang, `${prefix}False`, field), target: node.no || [], kind: 'condition' },
      ];
      return;
    }
    if (node.t === 'checkMulti') {
      session.finished = false;
      session.pending = (node.outputs || []).map((output) => ({
        label: branchLabel(lang, 'multi', output.expression),
        target: output.out || [],
        kind: 'condition',
      }));
      if (!session.pending.length) session.finished = true;
      return;
    }
    if (node.t === 'checkCounter') {
      session.finished = false;
      session.pending = (node.outputs || []).map((output) => ({
        label: branchLabel(lang, 'counter', `${node.counter || ''} — ${output.expression}`),
        target: output.out || [],
        kind: 'condition',
      }));
      if (!session.pending.length) session.finished = true;
      return;
    }
    if (node.t === 'special') {
      if (node.other?.length === 1) {
        add({ kind: 'system', system: 'completion', tag: node.other[0].tag, dialogue: node.other[0].dialogue });
      }
      return processChoices(node.out, chemistry);
    }
    if (node.t === 'incCounter') {
      const parts = String(node.content || '').trim().split(/\s+/);
      add({
        kind: 'system',
        system: 'incCounter',
        name: parts.slice(0, -1).join(' ') || node.counter || '',
        amount: Number(parts.at(-1)) || 0,
      });
      return processChoices(node.out, chemistry);
    }
    return processChoices(node.out, chemistry);
  }

  function choose(index) {
    if (session.finished || !session.pending[index]) return false;
    const picked = session.pending[index];
    session.pending = [];
    session.finished = false;
    processChoices(picked.target, undefined);
    return true;
  }

  function restart() {
    session.history.length = 0;
    session.pending = [];
    session.finished = false;
    session.totalChemistry = 0;
    processNode(info.startId, undefined);
    return session;
  }

  session.choose = choose;
  session.restart = restart;
  return restart();
}

export function systemText(lang, entry) {
  const zh = lang !== 'en';
  if (entry.system === 'end') {
    let text = zh ? '对话已结束。' : 'Chat finished.';
    if (entry.chemistry) text += zh ? ` +${entry.chemistry} 好感度。` : ` +${entry.chemistry} Chemistry.`;
    if (entry.next) {
      const next = String(entry.next).split('/').pop();
      text += zh ? ` 下一段对话将是 ${next}。` : ` The next chat after this would be ${next}.`;
    }
    return text;
  }
  if (entry.system === 'setBool') {
    if (zh) return `布尔条件 ${entry.name} 已变为${entry.value ? ' true' : ' false'}。`;
    return `Boolean ${entry.name} is now ${entry.value ? 'true' : 'false'}.`;
  }
  if (entry.system === 'completion') {
    const tag = entry.tag || '';
    const dialogue = String(entry.dialogue || '').split('/').pop();
    if (zh) return `${tag} 现在会进入 ${dialogue} 对话队列。`;
    return `${tag} would now be queued in ${dialogue}.`;
  }
  if (entry.system === 'incCounter') {
    if (zh) return `计数器 ${entry.name} 增加 ${entry.amount}。`;
    return `Counter ${entry.name} increased by ${entry.amount}.`;
  }
  return entry.text || '';
}
