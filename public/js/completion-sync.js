import { darvoFallbackToken, sortieFallbackToken } from './time.js';
import { resolveSteelPathIncursions } from './steel-path-incursions.js';

export const TODO_COMPLETED_TASKS_KEY = 'wf-nexus-todo-completed';
export const WORLDSTATE_COMPLETED_KEY = 'wf-nexus-worldstate-completed';

/** Todo task IDs that have a corresponding completable worldstate module. */
export const TODO_TASK_MODULES = Object.freeze({
  sortie: 'sortie',
  archon: 'archon',
  'circuit:normal': 'circuit',
  'circuit:steel': 'circuit',
  'archimedea:deep': 'archimedeaDeep',
  'archimedea:temporal': 'archimedeaTemporal',
  'steel-store': 'steelPathShop',
  'steel-incursions': 'steelPathIncursions',
  darvo: 'darvo',
  'nightwave:daily': 'nightwave',
  'nightwave:weekly': 'nightwave',
  'clan-weekly': 'clanWeekly',
});

export const MODULE_TODO_TASKS = Object.freeze(
  Object.entries(TODO_TASK_MODULES).reduce((groups, [taskId, moduleKey]) => {
    (groups[moduleKey] ||= []).push(taskId);
    return groups;
  }, {}),
);

export function dailyCompletionToken(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function weeklyCompletionToken(date = new Date()) {
  const start = new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  ));
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  return start.toISOString().slice(0, 10);
}

export function worldstateCompletionToken(key, model, now = Date.now()) {
  if (!model) return null;
  const date = new Date(now);
  if (key === 'arbitration') {
    return `arbitration:${Math.floor(now / 3_600_000)}`;
  }
  if (key === 'sortie') {
    return `sortie:${model.sortie?.end || sortieFallbackToken(date)}`;
  }
  if (key === 'steelPathShop') {
    return `steelPathShop:${model.steelPath?.activation || weeklyCompletionToken(date)}`;
  }
  if (key === 'steelPathIncursions') {
    return `steelPathIncursions:${model.steelPath?.incursions?.expiry || dailyCompletionToken(date)}`;
  }
  if (key === 'darvo') {
    return `darvo:${model.darvo?.activation || model.darvo?.end || darvoFallbackToken(date)}`;
  }
  if (key === 'nightwave') {
    return `nightwave:${model.nightwave?.season || ''}:${weeklyCompletionToken(date)}`;
  }
  if (key === 'archon') {
    return `archon:${model.archon?.activation || weeklyCompletionToken(date)}`;
  }
  if (key === 'clanWeekly') return `clanWeekly:${weeklyCompletionToken(date)}`;
  if (key === 'circuit') return `circuit:${weeklyCompletionToken(date)}`;
  if (key === 'archimedeaDeep' || key === 'archimedeaTemporal') {
    const kind = key === 'archimedeaDeep' ? 'deep' : 'temporal';
    const entry = model.archimedeas?.find((item) => item.kind === kind);
    return `${key}:${entry?.end || weeklyCompletionToken(date)}`;
  }
  return null;
}

export function readTodoCompletedTasks(storage = globalThis.localStorage) {
  const completed = new Map();
  try {
    const value = JSON.parse(storage.getItem(TODO_COMPLETED_TASKS_KEY) || '[]');
    if (!Array.isArray(value)) return completed;
    for (const entry of value) {
      if (Array.isArray(entry) && typeof entry[0] === 'string') {
        completed.set(entry[0], typeof entry[1] === 'string' ? entry[1] : null);
      }
    }
  } catch {
    return new Map();
  }
  return completed;
}

export function saveTodoCompletedTasks(completed, storage = globalThis.localStorage) {
  try {
    storage.setItem(TODO_COMPLETED_TASKS_KEY, JSON.stringify([...completed]));
  } catch {
    // Storage can be unavailable; completion syncing is best effort.
  }
}

export function readCompletedModules(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage.getItem(WORLDSTATE_COMPLETED_KEY) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? { ...value } : {};
  } catch {
    return {};
  }
}

export function saveCompletedModules(completed, storage = globalThis.localStorage) {
  try {
    storage.setItem(WORLDSTATE_COMPLETED_KEY, JSON.stringify(completed));
  } catch {
    // Storage can be unavailable; completion syncing is best effort.
  }
}

function todoTaskForModule(moduleKey, model, now) {
  const dailyReset = model?.dailyReset;
  const weeklyReset = model?.weeklyReset;
  switch (moduleKey) {
    case 'sortie':
      return model?.sortie ? { taskId: 'sortie', end: model.sortie.end || null } : null;
    case 'archon':
      return model?.archon ? { taskId: 'archon', end: model.archon.end || null } : null;
    case 'circuit:normal':
    case 'circuit:steel':
      return { taskId: moduleKey, end: weeklyReset || null };
    case 'archimedea:deep':
    case 'archimedea:temporal': {
      const kind = moduleKey.split(':')[1];
      const entry = model?.archimedeas?.find((item) => item.kind === kind);
      return entry ? { taskId: moduleKey, end: entry.end || null } : null;
    }
    case 'steel-store':
      return model?.steelPath ? { taskId: moduleKey, end: weeklyReset || null } : null;
    case 'steel-incursions':
      return resolveSteelPathIncursions(new Date(now))
        ? { taskId: moduleKey, end: model?.steelPath?.incursions?.expiry || null }
        : null;
    case 'darvo':
      return model?.darvo ? { taskId: moduleKey, end: model.darvo.end || null } : null;
    case 'nightwave:daily':
      return model?.nightwave?.daily?.length
        ? { taskId: moduleKey, end: dailyReset || null }
        : null;
    case 'nightwave:weekly':
      return model?.nightwave?.weekly?.length
        ? { taskId: moduleKey, end: weeklyReset || null }
        : null;
    case 'nightwave:eximus':
      return { taskId: moduleKey, end: weeklyReset || null };
    case 'clan-weekly':
      return { taskId: moduleKey, end: weeklyReset || null };
    default:
      return null;
  }
}

export function todoTaskOccurrencesForModule(moduleKey, model, now = Date.now()) {
  return (MODULE_TODO_TASKS[moduleKey] || [])
    .map((taskId) => todoTaskForModule(taskId, model, now))
    .filter(Boolean)
    .map((task) => ({
      ...task,
      key: `${task.taskId}@${task.end || 'none'}`,
    }));
}

/** Hide a many-to-one module only once every matching todo is completed. */
export function markWorldstateForTodoTask(taskId, model, now = Date.now(), storage = globalThis.localStorage) {
  const moduleKey = TODO_TASK_MODULES[taskId];
  if (!moduleKey || !model) return null;
  const completed = readTodoCompletedTasks(storage);
  const tasks = todoTaskOccurrencesForModule(moduleKey, model, now);
  if (!tasks.length || !tasks.every((occurrence) => completed.has(occurrence.key))) return null;
  const token = worldstateCompletionToken(moduleKey, model, now);
  if (!token) return null;
  const modules = readCompletedModules(storage);
  if (modules[moduleKey] === token) return null;
  modules[moduleKey] = token;
  saveCompletedModules(modules, storage);
  return moduleKey;
}

/** When a worldstate module is completed, mark all matching current todo tasks done. */
export function markTodoTasksForModule(moduleKey, model, now = Date.now(), storage = globalThis.localStorage) {
  if (!model || !readCompletedModules(storage)[moduleKey]) return false;
  const completed = readTodoCompletedTasks(storage);
  let changed = false;
  for (const occurrence of todoTaskOccurrencesForModule(moduleKey, model, now)) {
    if (!completed.has(occurrence.key) || completed.get(occurrence.key) !== occurrence.end) {
      completed.set(occurrence.key, occurrence.end);
      changed = true;
    }
  }
  if (changed) saveTodoCompletedTasks(completed, storage);
  return changed;
}

/** Undo a todo: a multi-task module is no longer complete once any task is undone. */
export function unmarkWorldstateForTodoUndo(taskId, model, remainingCompleted, now = Date.now(), storage = globalThis.localStorage) {
  const moduleKey = TODO_TASK_MODULES[taskId];
  if (!moduleKey || !model) return null;
  const tasks = todoTaskOccurrencesForModule(moduleKey, model, now);
  const allDone = tasks.length > 0
    && tasks.every((occurrence) => remainingCompleted.has(occurrence.key));
  if (allDone) return null;
  const completed = readCompletedModules(storage);
  if (!(moduleKey in completed)) return null;
  delete completed[moduleKey];
  saveCompletedModules(completed, storage);
  return moduleKey;
}

/** Restore/undo worldstate modules: drop the associated todo completions too. */
export function clearTodoTasksForModules(moduleKeys, storage = globalThis.localStorage) {
  const taskIds = new Set(moduleKeys.flatMap((moduleKey) => MODULE_TODO_TASKS[moduleKey] || []));
  if (!taskIds.size) return false;
  const completed = readTodoCompletedTasks(storage);
  let changed = false;
  for (const key of completed.keys()) {
    if (taskIds.has(key.slice(0, key.indexOf('@')))) {
      completed.delete(key);
      changed = true;
    }
  }
  if (changed) saveTodoCompletedTasks(completed, storage);
  return changed;
}
