export const CUSTOM_COLOR_STORAGE_KEY = 'wf-nexus-custom-colors';
export const MIN_CONTRAST_RATIO = 4.5;

export const CUSTOM_COLOR_GROUPS = [
  {
    id: 'core',
    labelKey: 'colors.groupCore',
    variables: ['--bg', '--surface', '--text', '--accent'],
  },
  {
    id: 'surfaces',
    labelKey: 'colors.groupSurfaces',
    variables: ['--bg-elevated', '--surface-2', '--surface-3', '--border', '--border-strong'],
  },
  {
    id: 'text',
    labelKey: 'colors.groupText',
    variables: ['--text-muted', '--text-faint'],
  },
  {
    id: 'accent',
    labelKey: 'colors.groupAccent',
    variables: ['--accent-strong', '--accent-soft', '--accent-contrast'],
  },
  {
    id: 'status',
    labelKey: 'colors.groupStatus',
    variables: [
      '--gold', '--gold-soft', '--danger', '--danger-soft',
      '--ok', '--ok-soft', '--blue', '--blue-soft',
    ],
  },
];

export const CUSTOM_COLOR_VARIABLES = CUSTOM_COLOR_GROUPS
  .flatMap((group) => group.variables);

export const CUSTOM_COLOR_LABELS = {
  '--bg': 'colors.var.bg',
  '--bg-elevated': 'colors.var.bgElevated',
  '--surface': 'colors.var.surface',
  '--surface-2': 'colors.var.surface2',
  '--surface-3': 'colors.var.surface3',
  '--text': 'colors.var.text',
  '--text-muted': 'colors.var.textMuted',
  '--text-faint': 'colors.var.textFaint',
  '--border': 'colors.var.border',
  '--border-strong': 'colors.var.borderStrong',
  '--accent': 'colors.var.accent',
  '--accent-strong': 'colors.var.accentStrong',
  '--accent-soft': 'colors.var.accentSoft',
  '--accent-contrast': 'colors.var.accentContrast',
  '--gold': 'colors.var.gold',
  '--gold-soft': 'colors.var.goldSoft',
  '--danger': 'colors.var.danger',
  '--danger-soft': 'colors.var.dangerSoft',
  '--ok': 'colors.var.ok',
  '--ok-soft': 'colors.var.okSoft',
  '--blue': 'colors.var.blue',
  '--blue-soft': 'colors.var.blueSoft',
};

export const CONTRAST_PAIRS = [
  ['--text', '--bg'],
  ['--text', '--bg-elevated'],
  ['--text', '--surface'],
  ['--text-muted', '--bg'],
  ['--text-muted', '--surface'],
  ['--text-faint', '--bg'],
  ['--text-faint', '--surface'],
  ['--accent', '--bg'],
  ['--accent', '--surface'],
  ['--accent-contrast', '--accent'],
];

export function normalizeHexColor(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  return /^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : null;
}

/**
 * Read only the color overrides this feature owns. Unknown variables and
 * values that are not six-digit hex colors are discarded.
 */
export function parseCustomColors(raw) {
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const colors = {};
  for (const variable of CUSTOM_COLOR_VARIABLES) {
    const color = normalizeHexColor(parsed[variable]);
    if (color) colors[variable] = color;
  }
  return colors;
}

/**
 * Apply colors with setProperty/removeProperty only; no CSS text is built from
 * user input, so the validated value can never become a declaration or rule.
 */
export function applyCustomColorOverrides(root, colors) {
  const safe = parseCustomColors(colors || {});
  for (const variable of CUSTOM_COLOR_VARIABLES) {
    if (safe[variable]) root.style.setProperty(variable, safe[variable]);
    else root.style.removeProperty(variable);
  }
}

function channelToLinear(value) {
  const channel = value / 255;
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(color) {
  const normalized = normalizeHexColor(color);
  if (!normalized) return null;
  const channels = [1, 3, 5].map((offset) => Number.parseInt(normalized.slice(offset, offset + 2), 16));
  return (0.2126 * channelToLinear(channels[0]))
    + (0.7152 * channelToLinear(channels[1]))
    + (0.0722 * channelToLinear(channels[2]));
}

export function contrastRatio(foreground, background) {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  if (foregroundLuminance == null || backgroundLuminance == null) return null;
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

export function contrastWarnings(colors) {
  const safe = parseCustomColors(colors || {});
  const warnings = [];
  for (const [foreground, background] of CONTRAST_PAIRS) {
    const ratio = contrastRatio(safe[foreground], safe[background]);
    if (ratio != null && ratio < MIN_CONTRAST_RATIO) {
      warnings.push({ foreground, background, ratio });
    }
  }
  return warnings;
}
