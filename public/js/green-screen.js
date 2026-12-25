export const GREEN_SCREEN_CONFIG_KEY = 'wf-nexus-green-screen';
export const GREEN_SCREEN_MODE_KEY = 'wf-nexus-green-screen-mode';
export const GREEN_SCREEN_CLASS = 'green-screen';
export const DEFAULT_GREEN_SCREEN_CONFIG = Object.freeze({
  onlySelected: false,
  modules: [],
});

export function isGreenScreenQuery(search) {
  try {
    return (new URLSearchParams(search || '').get('bg') || '').trim().toLowerCase() === 'green';
  } catch {
    return false;
  }
}

export function normalizeGreenScreenConfig(raw, validKeys = []) {
  let entry = raw;
  if (typeof raw === 'string') {
    try {
      entry = JSON.parse(raw);
    } catch {
      entry = null;
    }
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    return { ...DEFAULT_GREEN_SCREEN_CONFIG, modules: [] };
  }
  const known = new Set(validKeys);
  const modules = [];
  if (Array.isArray(entry.modules)) {
    for (const key of entry.modules) {
      if (typeof key === 'string' && known.has(key) && !modules.includes(key)) modules.push(key);
    }
  }
  return {
    onlySelected: entry.onlySelected === true,
    modules,
  };
}

export function greenScreenModuleAllowed(key, active, config) {
  if (!active || !config?.onlySelected) return true;
  return Array.isArray(config.modules) && config.modules.includes(key);
}

let active = false;
const listeners = new Set();
let shortcutInstalled = false;

function storedGreenScreenMode() {
  try {
    return localStorage.getItem(GREEN_SCREEN_MODE_KEY) === 'on';
  } catch {
    return false;
  }
}

function rememberGreenScreenMode(value) {
  try {
    localStorage.setItem(GREEN_SCREEN_MODE_KEY, value ? 'on' : 'off');
  } catch {
    // Storage may be unavailable (private mode / file:// restrictions).
  }
}

export function isGreenScreenActive() {
  return active;
}

export function subscribeGreenScreen(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setGreenScreenActive(next) {
  const normalized = Boolean(next);
  if (normalized === active) return active;
  active = normalized;
  rememberGreenScreenMode(active);
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle(GREEN_SCREEN_CLASS, active);
  }
  for (const listener of [...listeners]) listener(active);
  return active;
}

export function initGreenScreenMode(search = window.location.search) {
  if (isGreenScreenQuery(search) || storedGreenScreenMode()) setGreenScreenActive(true);
  if (!shortcutInstalled && typeof window !== 'undefined') {
    shortcutInstalled = true;
    window.addEventListener('keydown', (event) => {
      if (!active || event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('dialog[open]')) return;
      setGreenScreenActive(false);
    });
  }
  return active;
}
