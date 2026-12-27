const DEFAULT_COLUMNS = 12;

/**
 * Return the allowed 12-column grid span bounds for a worldstate module.
 */
export function moduleWidthBounds(module) {
  const minValue = Number(module?.min);
  const maxValue = Number(module?.max);
  const min = Number.isFinite(minValue)
    ? Math.max(1, Math.min(DEFAULT_COLUMNS, Math.round(minValue)))
    : 1;
  const max = Number.isFinite(maxValue)
    ? Math.max(min, Math.min(DEFAULT_COLUMNS, Math.round(maxValue)))
    : DEFAULT_COLUMNS;
  return { min, max };
}

export function clampModuleWidth(width, module) {
  const { min, max } = moduleWidthBounds(module);
  const value = Number(width);
  return Number.isFinite(value)
    ? Math.max(min, Math.min(max, Math.round(value)))
    : min;
}

export function moduleWidthOptions(module) {
  const { min, max } = moduleWidthBounds(module);
  return Array.from({ length: max - min + 1 }, (_, index) => min + index);
}

export function gridSpanFromStyle(value) {
  const match = /(?:^|[\s/])span\s+(\d+)\b/i.exec(String(value || ''));
  return match ? Number(match[1]) : null;
}

export function resizeWidthFromPointer({
  startWidth,
  deltaX,
  columnPitch,
  module,
  columns = DEFAULT_COLUMNS,
}) {
  const start = clampModuleWidth(startWidth, module);
  if (!Number.isFinite(deltaX) || !Number.isFinite(columnPitch) || columnPitch <= 0) {
    return start;
  }
  const gridColumns = Number.isFinite(Number(columns)) && Number(columns) > 0
    ? Math.max(1, Math.round(Number(columns)))
    : DEFAULT_COLUMNS;
  const startSpan = Math.max(1, Math.min(gridColumns, Math.round((gridColumns * start) / DEFAULT_COLUMNS)));
  const deltaColumns = Math.round(deltaX / columnPitch);
  if (deltaColumns === 0) return start;
  const { min, max } = moduleWidthBounds(module);
  const minSpan = Math.max(1, Math.min(gridColumns, Math.round((gridColumns * min) / DEFAULT_COLUMNS)));
  const maxSpan = Math.max(minSpan, Math.min(gridColumns, Math.round((gridColumns * max) / DEFAULT_COLUMNS)));
  const targetSpan = Math.max(minSpan, Math.min(maxSpan, startSpan + deltaColumns));
  if (targetSpan === startSpan) return start;
  return clampModuleWidth(Math.round((targetSpan * DEFAULT_COLUMNS) / gridColumns), module);
}
