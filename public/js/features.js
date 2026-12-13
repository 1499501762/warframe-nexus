export const FEATURES = [
  { id: 'todo', path: 'todo', icon: 'todo', available: true },
  { id: 'live', path: 'live', icon: 'live', available: true },
  { id: 'arbitration', path: 'arbitration', icon: 'arbitration', available: true },
  { id: 'riven', path: 'riven', icon: 'riven', available: true },
  { id: 'glyphs', path: 'glyphs', icon: 'glyphs', available: true },
  { id: 'colors', path: 'colors', icon: 'colors' },
  { id: 'messenger', path: 'messenger', icon: 'messenger' },
  { id: 'drops', path: 'drops', icon: 'drops', available: true },
];

export function featureById(id) {
  return FEATURES.find((feature) => feature.id === id) || null;
}

export function featureByPath(path) {
  return FEATURES.find((feature) => feature.path === path) || null;
}
