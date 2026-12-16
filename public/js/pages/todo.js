import { badge, el, sectionHeader, timeElement } from '../dom.js';
import { resolveSteelPathIncursions } from '../steel-path-incursions.js';

const HIDDEN_TASKS_KEY = 'wf-nexus-todo-hidden';
const COMPLETED_TASKS_KEY = 'wf-nexus-todo-completed';
const COMPLETED_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

function readHiddenTasks() {
  try {
    const value = JSON.parse(localStorage.getItem(HIDDEN_TASKS_KEY) || '[]');
    return new Set(Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveHiddenTasks(ids) {
  try {
    localStorage.setItem(HIDDEN_TASKS_KEY, JSON.stringify([...ids]));
  } catch {
    // Storage can be unavailable; hiding still works for this session.
  }
}

function readCompletedTasks() {
  const completed = new Map();
  try {
    const value = JSON.parse(localStorage.getItem(COMPLETED_TASKS_KEY) || '[]');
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

function saveCompletedTasks(completed) {
  try {
    localStorage.setItem(COMPLETED_TASKS_KEY, JSON.stringify([...completed]));
  } catch {
    // Storage can be unavailable; completions still work for this session.
  }
}

function typeLabel(i18n, type) {
  return i18n.t(`todo.type.${type}`);
}

function taskOccurrenceKey(task) {
  return `${task.id}@${task.end || 'none'}`;
}

function buildTasks(model, i18n, loc) {
  const tasks = [];
  const add = (task) => {
    if (task) tasks.push(task);
  };

  const dailyReset = model.dailyReset;
  const weeklyReset = model.weeklyReset;

  // Daily and daily-reset reminders.
  if (model.sortie) {
    add({
      id: 'sortie',
      type: 'daily',
      title: i18n.t('todo.sortie'),
      end: model.sortie.end,
      order: 10,
    });
  }

  add({
    id: 'faction-missions',
    type: 'daily',
    title: i18n.t('todo.factionMissions'),
    end: model.sortie?.end || dailyReset,
    order: 15,
  });

  add({
    id: 'faction-standing',
    type: 'daily',
    title: i18n.t('todo.factionStanding'),
    end: dailyReset,
    order: 17,
  });

  const standingFactions = [
    ['conclave', 'todo.conclaveStanding'],
    ['ostron', 'todo.ostronStanding'],
    ['quills', 'todo.quillsStanding'],
    ['solaris', 'todo.solarisStanding'],
    ['ventkids', 'todo.ventkidsStanding'],
    ['solaris-voice', 'todo.solarisVoiceStanding'],
    ['entrati', 'todo.entratiStanding'],
    ['necraloid', 'todo.necraloidStanding'],
    ['cavia', 'todo.caviaStanding'],
    ['holdfasts', 'todo.holdfastsStanding'],
    ['hex', 'todo.hexStanding'],
    ['molten', 'todo.moltenStanding'],
    ['riftblade', 'todo.riftbladeStanding'],
  ];
  standingFactions.forEach(([id, label], index) => {
    add({
      id: `standing:${id}`,
      type: 'daily',
      title: i18n.t(label),
      end: dailyReset,
      order: 50 + index,
    });
  });

  const steelIncursions = resolveSteelPathIncursions(new Date());
  if (steelIncursions) {
    add({
      id: 'steel-incursions',
      type: 'daily',
      title: i18n.t('todo.steelIncursions'),
      end: model.steelPath?.incursions?.expiry,
      order: 20,
    });
  }

  add({
    id: 'simaris:synthesis',
    type: 'daily',
    title: i18n.t('todo.simaris'),
    end: dailyReset,
    order: 30,
  });

  if (model.nightwave?.daily?.length) {
    add({
      id: 'nightwave:daily',
      type: 'daily',
      title: i18n.t('todo.nightwaveDaily'),
      end: dailyReset,
      order: 40,
    });
  }

  add({
    id: 'steel-meridian:store',
    type: 'limited',
    title: i18n.t('todo.steelMeridian'),
    end: weeklyReset,
    order: 130,
  });

  // Weekly missions and weekly-reset activities.
  if (model.nightwave?.weekly?.length) {
    add({
      id: 'nightwave:weekly',
      type: 'weekly',
      title: i18n.t('todo.nightwaveWeekly'),
      end: weeklyReset,
      order: 10,
    });
  }

  add({
    id: 'nightwave:eximus',
    type: 'weekly',
    title: i18n.t('todo.eximus'),
    end: weeklyReset,
    order: 15,
  });

  add({
    id: 'icebind',
    type: 'weekly',
    title: i18n.t('todo.icebind'),
    end: weeklyReset,
    order: 16,
  });

  if (model.archon) {
    add({
      id: 'archon',
      type: 'weekly',
      title: i18n.t('todo.archon'),
      end: model.archon.end,
      order: 20,
    });
  }

  add({
    id: 'netracell',
    type: 'weekly',
    title: i18n.t('todo.netracell'),
    end: weeklyReset,
    order: 30,
  });

  add({
    id: 'circuit:normal',
    type: 'weekly',
    title: i18n.t('todo.circuitNormal'),
    end: weeklyReset,
    order: 40,
  });

  add({
    id: 'circuit:steel',
    type: 'weekly',
    title: i18n.t('todo.circuitSteel'),
    end: weeklyReset,
    order: 50,
  });

  add({
    id: 'ayatan:maroo',
    type: 'weekly',
    title: i18n.t('todo.ayatan'),
    end: weeklyReset,
    order: 60,
  });

  add({
    id: 'clem:weekly',
    type: 'weekly',
    title: i18n.t('todo.clem'),
    end: weeklyReset,
    order: 70,
  });

  add({
    id: 'break-narmer',
    type: 'weekly',
    title: i18n.t('todo.breakNarmer'),
    end: weeklyReset,
    order: 80,
  });

  add({
    id: 'calendar',
    type: 'weekly',
    title: i18n.t('todo.calendar'),
    end: model.calendar?.expiry || weeklyReset,
    order: 90,
  });

  add({
    id: 'descendia:normal',
    type: 'weekly',
    title: i18n.t('todo.descendiaNormal'),
    end: model.descendia?.expiry || weeklyReset,
    order: 100,
  });

  add({
    id: 'descendia:steel',
    type: 'weekly',
    title: i18n.t('todo.descendiaSteel'),
    end: model.descendia?.expiry || weeklyReset,
    order: 110,
  });

  add({
    id: 'clan-weekly',
    type: 'weekly',
    title: i18n.t('todo.clanWeekly'),
    end: model.clanWeeklyInitiative?.expiry || weeklyReset,
    order: 120,
  });

  for (const archimedea of model.archimedeas || []) {
    add({
      id: `archimedea:${archimedea.kind}`,
      type: 'weekly',
      title: i18n.t(archimedea.kind === 'deep' ? 'todo.deep' : 'todo.temporal'),
      end: archimedea.end,
      order: archimedea.kind === 'deep' ? 130 : 140,
    });
  }

  // Limited and weekly/daily-refresh vendors.
  if (model.steelPath) {
    add({
      id: 'steel-store',
      type: 'limited',
      title: i18n.t('todo.steelShop'),
      end: weeklyReset,
      order: 10,
    });
  }

  add({
    id: 'yonta:store',
    type: 'limited',
    title: i18n.t('todo.yonta'),
    end: weeklyReset,
    order: 20,
  });

  add({
    id: 'flare:store',
    type: 'limited',
    title: i18n.t('todo.flare'),
    end: weeklyReset,
    order: 30,
  });

  add({
    id: 'nightcap:store',
    type: 'limited',
    title: i18n.t('todo.nightcap'),
    end: weeklyReset,
    order: 40,
  });

  add({
    id: 'zoba:store',
    type: 'limited',
    title: i18n.t('todo.zoba'),
    end: weeklyReset,
    order: 50,
  });

  add({
    id: 'hunhow:store',
    type: 'limited',
    title: i18n.t('todo.hunhow'),
    end: weeklyReset,
    order: 60,
  });

  add({
    id: 'catulast:store',
    type: 'limited',
    title: i18n.t('todo.catulast'),
    end: weeklyReset,
    order: 65,
  });

  add({
    id: 'natahgasa:store',
    type: 'limited',
    title: i18n.t('todo.natahgasa'),
    end: weeklyReset,
    order: 66,
  });

  add({
    id: 'acrithis:daily',
    type: 'limited',
    title: i18n.t('todo.acrithisDaily'),
    end: dailyReset,
    order: 70,
  });

  add({
    id: 'acrithis:weekly',
    type: 'limited',
    title: i18n.t('todo.acrithisWeekly'),
    end: weeklyReset,
    order: 80,
  });

  add({
    id: 'nightwave:shop',
    type: 'limited',
    title: i18n.t('todo.nightwaveShop'),
    end: weeklyReset,
    order: 90,
  });

  add({
    id: 'bird3:shard',
    type: 'limited',
    title: i18n.t('todo.bird3'),
    end: weeklyReset,
    order: 100,
  });

  if (model.darvo) {
    add({
      id: 'darvo',
      type: 'limited',
      title: i18n.t('todo.darvo'),
      end: model.darvo.end,
      order: 110,
    });
  }

  if (model.voidTrader?.active) {
    add({
      id: 'void-trader',
      type: 'limited',
      title: i18n.t('todo.voidTrader'),
      end: model.voidTrader.end,
      order: 120,
    });
  }

  const typeRank = { daily: 0, weekly: 1, limited: 2 };
  tasks.sort((left, right) => {
    const byType = typeRank[left.type] - typeRank[right.type];
    if (byType) return byType;
    const leftEnd = left.end ? Date.parse(left.end) : Number.POSITIVE_INFINITY;
    const rightEnd = right.end ? Date.parse(right.end) : Number.POSITIVE_INFINITY;
    if (leftEnd !== rightEnd) return leftEnd - rightEnd;
    return left.order - right.order;
  });

  return tasks;
}

function taskTable({
  tasks,
  completed,
  hidden = false,
  i18n,
  onDone,
  onHide,
  onUndo,
  onUnhide,
}) {
  const body = el('tbody');
  if (!tasks.length) {
    body.append(el('tr', {},
      el('td', {
        class: 'todo-table__empty',
        colspan: 4,
        text: hidden
          ? i18n.t('todo.hiddenEmpty')
          : (completed ? i18n.t('todo.completedEmpty') : i18n.t('todo.empty')),
      }),
    ));
  } else {
    for (const task of tasks) {
      body.append(el('tr', {},
        el('td', { attrs: { 'data-label': i18n.t('todo.col.type') } },
          badge(typeLabel(i18n, task.type), task.type === 'daily' ? 'gold' : task.type === 'weekly' ? 'blue' : 'muted'),
        ),
        el('th', {
          scope: 'row',
          attrs: { 'data-label': i18n.t('todo.col.task') },
        }, el('span', { class: 'todo-card-title' },
          el('span', { class: 'todo-card-title__type' },
            badge(typeLabel(i18n, task.type), task.type === 'daily' ? 'gold' : task.type === 'weekly' ? 'blue' : 'muted'),
          ),
          el('span', { text: task.title }),
        )),
        el('td', {
          class: 'todo-table__expiry',
          attrs: { 'data-label': i18n.t('todo.col.expires') },
        }, task.end
          ? timeElement(i18n, task.end, 'countdown countdown--small')
          : el('span', { class: 'muted', text: i18n.t('todo.noExpiry') })),
        el('td', { class: 'todo-table__action' },
          hidden
            ? el('button', {
              type: 'button',
              class: 'button button--ghost todo-action-button todo-action-single',
              text: i18n.t('todo.unhide'),
              onclick: () => onUnhide(task.id),
            })
            : (completed
              ? el('button', {
                type: 'button',
                class: 'button button--ghost todo-action-button todo-action-single',
                text: i18n.t('todo.undo'),
                onclick: () => onUndo(task),
              })
              : el('div', { class: 'todo-row-actions' },
                el('button', {
                  type: 'button',
                  class: 'button button--primary todo-action-button todo-done-button',
                  text: i18n.t('todo.done'),
                  onclick: () => onDone(task),
                }),
                el('button', {
                  type: 'button',
                  class: 'button button--ghost todo-action-button todo-hide-button',
                  text: i18n.t('todo.hide'),
                  onclick: () => onHide(task.id),
                }),
              )),
        ),
      ));
    }
  }
  return el('div', { class: 'todo-table-wrap', tabindex: 0 },
    el('table', {
      class: 'todo-table',
      attrs: { 'aria-label': completed ? i18n.t('todo.completed') : i18n.t('todo.pending') },
    },
      el('thead', {},
        el('tr', {},
          el('th', { scope: 'col', text: i18n.t('todo.col.type') }),
          el('th', { scope: 'col', text: i18n.t('todo.col.task') }),
          el('th', { scope: 'col', text: i18n.t('todo.col.expires') }),
          el('th', { scope: 'col', text: i18n.t('todo.col.action') }),
        ),
      ),
      body,
    ),
  );
}

export function createTodoPage({
  i18n,
  loc,
  model = null,
  meta = null,
  error = null,
  onRefresh = null,
}) {
  let currentModel = model;
  let currentMeta = meta;
  let currentError = error;
  let hiddenExpanded = false;
  let disposed = false;
  let refreshBusy = false;
  let refreshRetryAt = 0;
  let refreshFailures = 0;
  let autoRefreshTimer = 0;
  const completedTasks = readCompletedTasks();
  const hiddenIds = readHiddenTasks();
  const contentHost = el('div', { class: 'todo-content' });
  const page = el('div', { class: 'todo-page' },
    el('div', { class: 'page-heading' },
      el('p', { class: 'eyebrow', text: i18n.t('todo.eyebrow') }),
      el('div', { class: 'page-heading__title' },
        el('h1', { text: i18n.t('todo.title') }),
      ),
    ),
    contentHost,
  );

  function pruneCompleted(now = Date.now()) {
    let changed = false;
    for (const [key, end] of completedTasks) {
      if (end && Date.parse(end) <= now) {
        completedTasks.delete(key);
        changed = true;
      }
    }
    if (changed) saveCompletedTasks(completedTasks);
    return changed;
  }

  function cleanupOldCompleted(now = Date.now()) {
    let changed = false;
    for (const [key, end] of completedTasks) {
      if (end && Date.parse(end) < now - COMPLETED_RETENTION_MS) {
        completedTasks.delete(key);
        changed = true;
      }
    }
    if (changed) saveCompletedTasks(completedTasks);
    return changed;
  }

  function scheduleAutoRefresh() {
    window.clearTimeout(autoRefreshTimer);
    if (disposed || !currentModel) return;
    const now = Date.now();
    const visibleTasks = buildTasks(currentModel, i18n, loc)
      .filter((task) => !hiddenIds.has(task.id));
    if (!visibleTasks.length) return;
    const nextEnd = visibleTasks
      .map((task) => (task.end ? Date.parse(task.end) : Number.POSITIVE_INFINITY))
      .filter((end) => Number.isFinite(end) && end > now + 1000)
      .sort((left, right) => left - right)[0];
    let delay = nextEnd
      ? Math.max(1000, nextEnd - now + 1500)
      : (currentMeta?.static ? 0 : 5 * 60 * 1000);
    if (refreshRetryAt > now) delay = Math.max(delay, refreshRetryAt - now + 500);
    if (delay <= 0) return;
    autoRefreshTimer = window.setTimeout(
      () => refreshAtBoundary(),
      delay,
    );
  }

  async function refreshAtBoundary() {
    if (disposed || refreshBusy) return;
    refreshBusy = true;
    const pruned = pruneCompleted();
    if (pruned) render();
    if (currentMeta?.static) {
      refreshRetryAt = 0;
      refreshFailures = 0;
      refreshBusy = false;
      scheduleAutoRefresh();
      return;
    }
    try {
      if (onRefresh) {
        const result = await onRefresh();
        const nextModel = result?.model || result;
        const nextMeta = result?.meta || null;
        const wasStatic = Boolean(currentMeta?.static);
        const resultIsStatic = Boolean(nextMeta?.static);
        if (nextMeta && (!currentMeta || wasStatic || !resultIsStatic)) currentMeta = nextMeta;
        if (resultIsStatic && !wasStatic && !currentMeta?.static) {
          const retryDelay = Math.min(
            30 * 60 * 1000,
            5 * 60 * 1000 * (2 ** Math.min(refreshFailures, 3)),
          );
          refreshFailures += 1;
          refreshRetryAt = Date.now() + retryDelay;
        } else {
          refreshRetryAt = 0;
          refreshFailures = 0;
        }
        if (!disposed && nextModel && !resultIsStatic) {
          currentModel = nextModel;
          currentError = null;
          render();
        }
      }
    } catch {
      const retryDelay = Math.min(
        30 * 60 * 1000,
        5 * 60 * 1000 * (2 ** Math.min(refreshFailures, 3)),
      );
      refreshFailures += 1;
      refreshRetryAt = Date.now() + retryDelay;
    } finally {
      refreshBusy = false;
      scheduleAutoRefresh();
    }
  }

  function onVisibilityChange() {
    if (document.visibilityState !== 'visible') return;
    if (pruneCompleted()) render();
    scheduleAutoRefresh();
  }

  function onStorageChange(event) {
    if (event.key !== null
      && event.key !== COMPLETED_TASKS_KEY
      && event.key !== HIDDEN_TASKS_KEY) return;
    if (event.key === null || event.key === COMPLETED_TASKS_KEY) {
      completedTasks.clear();
      for (const [key, end] of readCompletedTasks()) completedTasks.set(key, end);
      cleanupOldCompleted();
      pruneCompleted();
    }
    if (event.key === null || event.key === HIDDEN_TASKS_KEY) {
      hiddenIds.clear();
      for (const id of readHiddenTasks()) hiddenIds.add(id);
    }
    render();
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('storage', onStorageChange);

  function render() {
    if (currentError && !currentModel) {
      contentHost.replaceChildren(el('div', { class: 'panel todo-error', attrs: { role: 'alert' } },
        el('p', { text: i18n.t('todo.loadError') }),
        el('p', { class: 'fine-print', text: currentError }),
      ));
      return;
    }
    if (!currentModel) {
      contentHost.replaceChildren(el('div', { class: 'panel todo-loading', attrs: { role: 'status' } },
        el('p', { text: i18n.t('todo.loading') }),
      ));
      return;
    }

    const tasks = buildTasks(currentModel, i18n, loc);
    const pending = tasks.filter((task) => (
      !completedTasks.has(taskOccurrenceKey(task)) && !hiddenIds.has(task.id)
    ));
    const completed = tasks.filter((task) => (
      completedTasks.has(taskOccurrenceKey(task)) && !hiddenIds.has(task.id)
    ));
    const hidden = tasks.filter((task) => hiddenIds.has(task.id));
    const todoPanel = el('section', { class: 'panel todo-panel', attrs: { 'aria-labelledby': 'todo-pending-title' } },
      sectionHeader(i18n, i18n.t('todo.pending'), {
        id: 'todo-pending-title',
        count: pending.length,
      }),
      taskTable({
        tasks: pending,
        completed: false,
        i18n,
        onDone: (task) => {
          completedTasks.set(taskOccurrenceKey(task), task.end);
          saveCompletedTasks(completedTasks);
          render();
        },
        onHide: (id) => {
          hiddenIds.add(id);
          saveHiddenTasks(hiddenIds);
          render();
        },
        onUndo: () => {},
      }),
    );
    const completedPanel = el('section', { class: 'panel todo-panel', attrs: { 'aria-labelledby': 'todo-completed-title' } },
      sectionHeader(i18n, i18n.t('todo.completed'), {
        id: 'todo-completed-title',
        count: completed.length,
      }),
      taskTable({
        tasks: completed,
        completed: true,
        i18n,
        onDone: () => {},
        onUndo: (task) => {
          completedTasks.delete(taskOccurrenceKey(task));
          saveCompletedTasks(completedTasks);
          render();
        },
      }),
    );
    const hiddenPanel = el('section', {
      class: 'panel todo-panel todo-hidden',
      attrs: { 'aria-labelledby': 'todo-hidden-title' },
    },
      sectionHeader(i18n, i18n.t('todo.hidden'), { id: 'todo-hidden-title' }),
      el('div', { class: 'todo-hidden__body' },
        el('button', {
          type: 'button',
          class: 'button button--ghost',
          text: hiddenExpanded ? i18n.t('todo.collapseHidden') : i18n.t('todo.showHidden'),
          onclick: () => {
            hiddenExpanded = !hiddenExpanded;
            render();
          },
        }),
        hiddenExpanded
          ? taskTable({
            tasks: hidden,
            completed: false,
            hidden: true,
            i18n,
            onUnhide: (id) => {
              hiddenIds.delete(id);
              saveHiddenTasks(hiddenIds);
              render();
            },
          })
          : null,
      ),
    );
    const sideColumn = el('div', { class: 'todo-side' }, completedPanel, hiddenPanel);
    contentHost.replaceChildren(todoPanel, sideColumn);
    scheduleAutoRefresh();
  }

  cleanupOldCompleted();
  pruneCompleted();
  render();
  return {
    node: page,
    update({ model: nextModel, meta: nextMeta, error: nextError } = {}) {
      if (nextModel !== undefined) currentModel = nextModel;
      if (nextMeta !== undefined) currentMeta = nextMeta;
      currentError = nextError || null;
      render();
    },
    _cleanup() {
      disposed = true;
      window.clearTimeout(autoRefreshTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('storage', onStorageChange);
    },
  };
}
