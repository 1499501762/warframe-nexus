export const FEATURES = [
  { id: 'todo', path: 'todo', icon: 'todo', available: true },
  { id: 'live', path: 'live', icon: 'live', available: true },
  { id: 'arbitration', path: 'arbitration', icon: 'arbitration', available: true },
  { id: 'riven', path: 'riven', icon: 'riven', available: true },
  { id: 'drops', path: 'drops', icon: 'drops', available: true },
  { id: 'glyphs', path: 'glyphs', icon: 'glyphs', available: true },
  { id: 'palette', path: 'palette', icon: 'colors', available: true },
  { id: 'kim', path: 'kim', icon: 'messenger', available: true },
];

export function featureById(id) {
  return FEATURES.find((feature) => feature.id === id) || null;
}

export function featureByPath(path) {
  return FEATURES.find((feature) => feature.path === path) || null;
}
