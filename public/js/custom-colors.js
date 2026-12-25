export const CUSTOM_COLOR_STORAGE_KEY = 'wf-nexus-custom-colors';
export const CUSTOM_COLOR_AUTO_STORAGE_KEY = 'wf-nexus-custom-colors-auto';
export const CUSTOM_COLOR_GENERATED_STORAGE_KEY = 'wf-nexus-custom-colors-generated';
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
export const CUSTOM_COLOR_CORE_VARIABLES = CUSTOM_COLOR_GROUPS[0].variables;
export const CUSTOM_COLOR_ADVANCED_VARIABLES = CUSTOM_COLOR_GROUPS
  .slice(1)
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

export function parseCustomColorAuto(raw) {
  return raw !== 'off' && raw !== false;
}

export function customColorsFor(colors, variables) {
  const safe = parseCustomColors(colors);
  const selected = {};
  for (const variable of variables) {
    if (safe[variable]) selected[variable] = safe[variable];
  }
  return selected;
}

export function parseGeneratedCustomColors(raw) {
  return customColorsFor(raw, CUSTOM_COLOR_ADVANCED_VARIABLES);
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

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function hexToRgb(color) {
  const normalized = normalizeHexColor(color);
  if (!normalized) return null;
  return [1, 3, 5].map((offset) => Number.parseInt(normalized.slice(offset, offset + 2), 16));
}

function rgbToHex(channels) {
  return `#${channels
    .map((channel) => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, '0'))
    .join('')}`;
}

function mixHexColors(first, second, amount) {
  const firstChannels = hexToRgb(first);
  const secondChannels = hexToRgb(second);
  if (!firstChannels || !secondChannels) return firstChannels ? first : second;
  return rgbToHex(firstChannels.map((channel, index) => (
    channel + (secondChannels[index] - channel) * amount
  )));
}

function linearChannelToSrgb(value) {
  const channel = clamp(value, 0, 1);
  return channel <= 0.0031308
    ? 12.92 * channel
    : (1.055 * (channel ** (1 / 2.4))) - 0.055;
}

function oklabToLinearRgb(lightness, a, b) {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

function oklchToSrgb(lightness, chroma, hue) {
  const radians = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(radians);
  const b = chroma * Math.sin(radians);
  return oklabToLinearRgb(lightness, a, b).map(linearChannelToSrgb);
}

function oklchToHex(lightness, chroma, hue) {
  const tone = clamp(lightness, 0, 1);
  const targetChroma = Math.max(0, chroma);
  let low = 0;
  let high = targetChroma;
  let best = oklchToSrgb(tone, 0, hue);
  for (let index = 0; index < 18; index += 1) {
    const middle = (low + high) / 2;
    const candidate = oklchToSrgb(tone, middle, hue);
    if (candidate.every((channel) => channel >= 0 && channel <= 1)) {
      best = candidate;
      low = middle;
    } else {
      high = middle;
    }
  }
  return rgbToHex(best.map((channel) => channel * 255));
}

function hexToOklch(color) {
  const channels = hexToRgb(color);
  if (!channels) return null;
  const [red, green, blue] = channels.map((channel) => channelToLinear(channel));
  const l = 0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue;
  const m = 0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue;
  const s = 0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue;
  const lRoot = Math.cbrt(l);
  const mRoot = Math.cbrt(m);
  const sRoot = Math.cbrt(s);
  const lightness = 0.2104542553 * lRoot + 0.7936177850 * mRoot - 0.0040720468 * sRoot;
  const a = 1.9779984951 * lRoot - 2.4285922050 * mRoot + 0.4505937099 * sRoot;
  const b = 0.0259040371 * lRoot + 0.7827717662 * mRoot - 0.8086757660 * sRoot;
  return {
    l: lightness,
    c: Math.hypot(a, b),
    h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360,
  };
}

function rotateHueToward(hue, targetHue, amount) {
  const delta = ((targetHue - hue + 540) % 360) - 180;
  return (hue + delta * amount + 360) % 360;
}

const STATUS_COLOR_SEEDS = [
  { regular: '--gold', soft: '--gold-soft', hue: 84, chroma: 0.12, lightTone: 0.50, darkTone: 0.82 },
  { regular: '--danger', soft: '--danger-soft', hue: 28, chroma: 0.17, lightTone: 0.50, darkTone: 0.80 },
  { regular: '--ok', soft: '--ok-soft', hue: 148, chroma: 0.12, lightTone: 0.52, darkTone: 0.82 },
  { regular: '--blue', soft: '--blue-soft', hue: 250, chroma: 0.12, lightTone: 0.50, darkTone: 0.82 },
];

/**
 * Generate the advanced color roles from the four user-facing core colors.
 * The tonal steps and semantic hue families are deliberately M3-like, but the
 * implementation stays dependency-free and preserves the user's exact core
 * colors instead of replacing them with generated tones.
 */
export function generateAdvancedColors(coreColors) {
  const bg = normalizeHexColor(coreColors?.['--bg']) || '#f3f1ea';
  const surface = normalizeHexColor(coreColors?.['--surface']) || '#ffffff';
  const text = normalizeHexColor(coreColors?.['--text']) || '#1c2429';
  const accent = normalizeHexColor(coreColors?.['--accent']) || '#0d6e72';
  const dark = relativeLuminance(bg) < 0.45;
  const surfaceLch = hexToOklch(surface);
  const accentLch = hexToOklch(accent);
  const backgroundLch = hexToOklch(bg);

  const surfaceSteps = dark ? [0.045, 0.085] : [-0.055, -0.105];
  const textMix = dark ? [0.25, 0.36] : [0.25, 0.33];
  const surfaceTint = surfaceLch.c >= 0.015
    ? { chroma: surfaceLch.c, hue: surfaceLch.h }
    : { chroma: Math.max(backgroundLch.c, 0.006), hue: backgroundLch.h };
  const accentStrongLightness = dark
    ? clamp(accentLch.l + 0.08, 0.78, 0.95)
    : clamp(accentLch.l - 0.12, 0.18, 0.40);
  const accentSoftLightness = dark ? 0.32 : 0.92;

  const generated = {
    '--bg-elevated': mixHexColors(bg, surface, 0.65),
    '--surface-2': oklchToHex(surfaceLch.l + surfaceSteps[0], surfaceTint.chroma, surfaceTint.hue),
    '--surface-3': oklchToHex(surfaceLch.l + surfaceSteps[1], surfaceTint.chroma, surfaceTint.hue),
    '--border': mixHexColors(surface, text, dark ? 0.14 : 0.17),
    '--border-strong': mixHexColors(surface, text, dark ? 0.26 : 0.30),
    '--text-muted': mixHexColors(text, surface, textMix[0]),
    '--text-faint': mixHexColors(text, surface, textMix[1]),
    '--accent-strong': oklchToHex(accentStrongLightness, accentLch.c * 0.95, accentLch.h),
    '--accent-soft': oklchToHex(
      accentSoftLightness,
      Math.min(0.06, accentLch.c * 0.30),
      accentLch.h,
    ),
    '--accent-contrast': contrastRatio('#ffffff', accent) >= contrastRatio('#000000', accent)
      ? '#ffffff'
      : '#000000',
  };

  for (const seed of STATUS_COLOR_SEEDS) {
    const hue = accentLch.c >= 0.015
      ? rotateHueToward(seed.hue, accentLch.h, 0.12)
      : seed.hue;
    const tone = dark ? seed.darkTone : seed.lightTone;
    const softTone = dark ? 0.34 : 0.94;
    generated[seed.regular] = oklchToHex(tone, seed.chroma, hue);
    generated[seed.soft] = oklchToHex(softTone, seed.chroma * 0.34, hue);
  }

  return generated;
}
