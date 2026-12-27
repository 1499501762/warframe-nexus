import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearTodoTasksForModules,
  markTodoTasksForModule,
  markWorldstateForTodoTask,
  readCompletedModules,
  readTodoCompletedTasks,
  saveCompletedModules,
  saveTodoCompletedTasks,
  todoTaskOccurrencesForModule,
  unmarkWorldstateForTodoUndo,
  worldstateCompletionToken,
} from '../public/js/completion-sync.js';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
}

const now = Date.UTC(2026, 11, 25, 10, 0, 0);
const model = {
  dailyReset: '2026-12-25T17:00:00.000Z',
  weeklyReset: '2026-12-28T00:00:00.000Z',
  sortie: { end: '2026-12-25T17:00:00.000Z' },
  archon: { activation: '2026-12-21T00:00:00.000Z', end: '2026-12-28T00:00:00.000Z' },
  nightwave: { season: 22, daily: [{}], weekly: [{}] },
  steelPath: {
    activation: '2026-12-21T00:00:00.000Z',
    incursions: { expiry: '2026-12-25T17:00:00.000Z' },
  },
  darvo: { activation: '2026-12-25T00:00:00.000Z', end: '2026-12-26T02:00:00.000Z' },
  archimedeas: [
    { kind: 'deep', end: '2026-12-28T00:00:00.000Z' },
    { kind: 'temporal', end: '2026-12-28T00:00:00.000Z' },
  ],
};

test('todo completion temporarily completes the matching worldstate module', () => {
  const storage = memoryStorage();
  const todo = new Map([[`sortie@${model.sortie.end}`, model.sortie.end]]);
  saveTodoCompletedTasks(todo, storage);
  assert.equal(markWorldstateForTodoTask('sortie', model, now, storage), 'sortie');
  assert.equal(
    readCompletedModules(storage).sortie,
    worldstateCompletionToken('sortie', model, now),
  );
  todo.set(`circuit:normal@${model.weeklyReset}`, model.weeklyReset);
  saveTodoCompletedTasks(todo, storage);
  assert.equal(markWorldstateForTodoTask('circuit:normal', model, now, storage), null);
  assert.equal(readCompletedModules(storage).circuit, undefined);
  todo.set(`circuit:steel@${model.weeklyReset}`, model.weeklyReset);
  saveTodoCompletedTasks(todo, storage);
  assert.equal(markWorldstateForTodoTask('circuit:normal', model, now, storage), 'circuit');
  assert.equal(
    readCompletedModules(storage).circuit,
    worldstateCompletionToken('circuit', model, now),
  );
  assert.equal(markWorldstateForTodoTask('unmapped-task', model, now, storage), null);
});

test('a multi-task module stays visible until all matching todo tasks are complete', () => {
  const storage = memoryStorage();
  const completed = new Map([
    [`nightwave:daily@${model.dailyReset}`, model.dailyReset],
  ]);
  saveTodoCompletedTasks(completed, storage);
  assert.equal(markWorldstateForTodoTask('nightwave:daily', model, now, storage), null);
  assert.equal(readCompletedModules(storage).nightwave, undefined);
  completed.set(`nightwave:weekly@${model.weeklyReset}`, model.weeklyReset);
  saveTodoCompletedTasks(completed, storage);
  assert.equal(markWorldstateForTodoTask('nightwave:weekly', model, now, storage), 'nightwave');
  assert.equal(
    readCompletedModules(storage).nightwave,
    worldstateCompletionToken('nightwave', model, now),
  );
  assert.equal(markWorldstateForTodoTask('nightwave:eximus', model, now, storage), null);
});

test('worldstate completion marks every matching current todo occurrence done', () => {
  const storage = memoryStorage();
  saveCompletedModules({ circuit: 'token', archimedeaTemporal: 'token' }, storage);
  assert.equal(markTodoTasksForModule('circuit', model, now, storage), true);
  assert.equal(markTodoTasksForModule('archimedeaTemporal', model, now, storage), true);
  const completed = readTodoCompletedTasks(storage);
  assert.equal(completed.get(`circuit:normal@${model.weeklyReset}`), model.weeklyReset);
  assert.equal(completed.get(`circuit:steel@${model.weeklyReset}`), model.weeklyReset);
  assert.equal(
    completed.get(`archimedea:temporal@${model.weeklyReset}`),
    model.weeklyReset,
  );
  assert.equal(markTodoTasksForModule('circuit', model, now, storage), false);
});

test('undoing any mapped todo of a multi-task module immediately clears the module completion', () => {
  const storage = memoryStorage();
  const weekly = model.weeklyReset;
  const completed = new Map([
    [`circuit:normal@${weekly}`, weekly],
    [`circuit:steel@${weekly}`, weekly],
  ]);
  saveTodoCompletedTasks(completed, storage);
  saveCompletedModules({ circuit: 'token' }, storage);
  assert.equal(unmarkWorldstateForTodoUndo('circuit:normal', model, completed, now, storage), null);
  completed.delete(`circuit:normal@${weekly}`);
  assert.equal(unmarkWorldstateForTodoUndo('circuit:normal', model, completed, now, storage), 'circuit');
  assert.equal(readCompletedModules(storage).circuit, undefined);
});

test('restoring a completed worldstate module also restores its todo tasks', () => {
  const storage = memoryStorage();
  saveCompletedModules({ circuit: 'token', nightwave: 'token' }, storage);
  saveTodoCompletedTasks(new Map([
    [`circuit:normal@${model.weeklyReset}`, model.weeklyReset],
    [`circuit:steel@${model.weeklyReset}`, model.weeklyReset],
    [`nightwave:daily@${model.dailyReset}`, model.dailyReset],
    [`nightwave:weekly@${model.weeklyReset}`, model.weeklyReset],
    [`nightwave:eximus@${model.weeklyReset}`, model.weeklyReset],
    [`sortie@${model.sortie.end}`, model.sortie.end],
  ]), storage);
  assert.equal(clearTodoTasksForModules(['circuit', 'nightwave'], storage), true);
  const completed = readTodoCompletedTasks(storage);
  assert.equal(completed.has(`circuit:normal@${model.weeklyReset}`), false);
  assert.equal(completed.has(`nightwave:daily@${model.dailyReset}`), false);
  assert.equal(completed.has(`nightwave:eximus@${model.weeklyReset}`), true);
  assert.equal(completed.has(`sortie@${model.sortie.end}`), true);
});

test('module-to-todo occurrences use the same refresh ends as the todo page', () => {
  assert.deepEqual(todoTaskOccurrencesForModule('archimedeaDeep', model, now), [
    { taskId: 'archimedea:deep', end: model.weeklyReset, key: `archimedea:deep@${model.weeklyReset}` },
  ]);
  const nightwave = todoTaskOccurrencesForModule('nightwave', model, now);
  assert.deepEqual(nightwave.map((entry) => entry.taskId), [
    'nightwave:daily',
    'nightwave:weekly',
  ]);
  assert.equal(nightwave[0].end, model.dailyReset);
  assert.equal(nightwave[1].end, model.weeklyReset);
});

test('Clan Weekly Initiative completion syncs with the weekly vault module', () => {
  const storage = memoryStorage();
  const weekly = model.weeklyReset;
  const completed = new Map([[`clan-weekly@${weekly}`, weekly]]);
  saveTodoCompletedTasks(completed, storage);
  assert.equal(markWorldstateForTodoTask('clan-weekly', model, now, storage), 'clanWeekly');
  assert.equal(
    readCompletedModules(storage).clanWeekly,
    worldstateCompletionToken('clanWeekly', model, now),
  );
  assert.deepEqual(todoTaskOccurrencesForModule('clanWeekly', model, now), [
    { taskId: 'clan-weekly', end: weekly, key: `clan-weekly@${weekly}` },
  ]);

  const reverseStorage = memoryStorage();
  saveCompletedModules({ clanWeekly: 'token' }, reverseStorage);
  assert.equal(markTodoTasksForModule('clanWeekly', model, now, reverseStorage), true);
  assert.equal(
    readTodoCompletedTasks(reverseStorage).get(`clan-weekly@${weekly}`),
    weekly,
  );
});
