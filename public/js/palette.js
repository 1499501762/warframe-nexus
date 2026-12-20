export function normalizeHex(value) {
  let text = String(value ?? '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(text)) return null;
  if (text.length === 3) text = [...text].map((part) => part + part).join('');
  return `#${text.toLowerCase()}`;
}

export function hexToRgb(value) {
  const hex = normalizeHex(value);
  if (!hex) return null;
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export function rgbToHex(rgb) {
  return `#${rgb.map((channel) => Math.max(0, Math.min(255, Math.round(channel)))
    .toString(16).padStart(2, '0')).join('')}`;
}

export function rgbDistance(first, second) {
  const rmean = (first[0] + second[0]) / 2;
  const r = first[0] - second[0];
  const g = first[1] - second[1];
  const b = first[2] - second[2];
  return Math.sqrt((((512 + rmean) * r * r) >> 8) + 4 * g * g + (((767 - rmean) * b * b) >> 8));
}

export function rgbSimilarity(first, second) {
  return 1 - rgbDistance(first, second) / 765;
}

function channelLuminance(channel) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb) {
  return 0.2126 * channelLuminance(rgb[0])
    + 0.7152 * channelLuminance(rgb[1])
    + 0.0722 * channelLuminance(rgb[2]);
}

export function readableTextColor(value) {
  const rgb = hexToRgb(value);
  if (!rgb) return '#000000';
  const luminance = relativeLuminance(rgb);
  const onBlack = (luminance + 0.05) / 0.05;
  const onWhite = 1.05 / (luminance + 0.05);
  return onBlack >= onWhite ? '#000000' : '#ffffff';
}

export function normalizePaletteSearch(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function preparePaletteData(payload) {
  if (payload?.__prepared) return payload;
  return {
    ...payload,
    palettes: (payload.palettes || []).map((palette, order) => ({
      ...palette,
      rgb: palette.colors.map((color) => hexToRgb(color)),
      search: normalizePaletteSearch([
        palette.name?.en,
        palette.name?.zh,
      ].filter(Boolean).join(' ')),
      order,
    })),
    __prepared: true,
  };
}

export function paletteScore(palette, target) {
  let bestIndex = -1;
  let best = -Infinity;
  for (let index = 0; index < palette.rgb.length; index += 1) {
    const similarity = rgbSimilarity(palette.rgb[index], target);
    if (similarity > best) {
      best = similarity;
      bestIndex = index;
    }
  }
  return {
    similarity: Number.isFinite(best) ? best : 0,
    bestIndex,
    hex: bestIndex >= 0 ? palette.colors[bestIndex] : null,
  };
}

export function rankPalettes(data, targetHex) {
  const target = hexToRgb(targetHex);
  if (!target) {
    return data.palettes.map((palette) => ({
      palette,
      similarity: null,
      bestIndex: -1,
      hex: null,
    }));
  }
  return data.palettes
    .map((palette) => ({ palette, ...paletteScore(palette, target) }))
    .sort((a, b) => b.similarity - a.similarity || a.palette.order - b.palette.order);
}

export function filterPalettes(ranked, { query = '', includeLegacy = true } = {}) {
  const needle = normalizePaletteSearch(query);
  return ranked.filter(({ palette }) => (includeLegacy || !palette.isLegacy)
    && (!needle || palette.search.includes(needle)));
}

export function closestColors(data, targetHex, limit = 8) {
  const target = hexToRgb(targetHex);
  if (!target || !Number.isFinite(limit) || limit <= 0) return [];
  const matches = [];
  for (const palette of data.palettes) {
    for (let index = 0; index < palette.rgb.length; index += 1) {
      matches.push({
        paletteId: palette.id,
        paletteName: palette.name,
        isLegacy: palette.isLegacy,
        index,
        hex: palette.colors[index],
        similarity: rgbSimilarity(palette.rgb[index], target),
      });
    }
  }
  return matches.sort((a, b) => b.similarity - a.similarity).slice(0, limit);
}

export function similarityPercent(similarity) {
  if (!Number.isFinite(similarity)) return '—';
  return `${Math.round(Math.max(0, Math.min(1, similarity)) * 100)}%`;
}
