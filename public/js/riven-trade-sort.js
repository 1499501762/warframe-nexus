export const DEFAULT_TRADE_SORT = 'name';

export const TRADE_SORT_OPTIONS = [
  { value: 'name', column: 'name', direction: 'asc', labelKey: 'riven.trade.sortName' },
  { value: 'nameDesc', column: 'name', direction: 'desc', labelKey: 'riven.trade.sortNameDesc' },
  { value: 'type', column: 'type', direction: 'asc', labelKey: 'riven.trade.sortType' },
  { value: 'typeDesc', column: 'type', direction: 'desc', labelKey: 'riven.trade.sortTypeDesc' },
  { value: 'state', column: 'state', direction: 'asc', labelKey: 'riven.trade.sortState' },
  { value: 'stateDesc', column: 'state', direction: 'desc', labelKey: 'riven.trade.sortStateDesc' },
  { value: 'popular', column: 'heat', direction: 'desc', labelKey: 'riven.trade.sortPopular' },
  { value: 'popularAsc', column: 'heat', direction: 'asc', labelKey: 'riven.trade.sortPopularAsc' },
  { value: 'average', column: 'average', direction: 'desc', labelKey: 'riven.trade.sortAverage' },
  { value: 'averageAsc', column: 'average', direction: 'asc', labelKey: 'riven.trade.sortAverageAsc' },
  { value: 'median', column: 'median', direction: 'desc', labelKey: 'riven.trade.sortMedian' },
  { value: 'medianAsc', column: 'median', direction: 'asc', labelKey: 'riven.trade.sortMedianAsc' },
  { value: 'min', column: 'min', direction: 'desc', labelKey: 'riven.trade.sortMin' },
  { value: 'minAsc', column: 'min', direction: 'asc', labelKey: 'riven.trade.sortMinAsc' },
  { value: 'max', column: 'max', direction: 'desc', labelKey: 'riven.trade.sortMax' },
  { value: 'maxAsc', column: 'max', direction: 'asc', labelKey: 'riven.trade.sortMaxAsc' },
];

export const TRADE_SORT_COLUMN_LABELS = {
  name: 'riven.trade.weapon',
  type: 'riven.trade.category',
  state: 'riven.trade.state',
  heat: 'riven.trade.samples',
  average: 'riven.trade.average',
  median: 'riven.trade.median',
  min: 'riven.trade.min',
  max: 'riven.trade.max',
};

const OPTIONS_BY_VALUE = new Map(TRADE_SORT_OPTIONS.map((option) => [option.value, option]));

const NUMERIC_SORT_FIELDS = {
  heat: ['pop', 'avg'],
  average: ['avg', 'pop'],
  median: ['median', 'pop'],
  min: ['min', 'avg', 'pop'],
  max: ['max', 'avg', 'pop'],
};

export function tradeSortOption(value) {
  return OPTIONS_BY_VALUE.get(value) || OPTIONS_BY_VALUE.get(DEFAULT_TRADE_SORT);
}

/**
 * Header clicks toggle the direction for the active column. Clicking a new
 * column starts with its useful direction: names/types/states ascending and
 * price/heat statistics descending.
 */
export function nextTradeSortValue(currentValue, column) {
  const current = OPTIONS_BY_VALUE.get(currentValue);
  if (current && current.column === column) {
    const nextDirection = current.direction === 'asc' ? 'desc' : 'asc';
    return TRADE_SORT_OPTIONS.find(
      (option) => option.column === column && option.direction === nextDirection,
    )?.value || current.value;
  }
  const defaultDirection = column === 'name' || column === 'type' || column === 'state'
    ? 'asc'
    : 'desc';
  return TRADE_SORT_OPTIONS.find(
    (option) => option.column === column && option.direction === defaultDirection,
  )?.value || DEFAULT_TRADE_SORT;
}

function numericValue(row, field) {
  const value = Number(row?.[field]);
  return Number.isFinite(value) ? value : 0;
}

export function compareTradeRows(
  left,
  right,
  sortValue,
  { compareNames = () => 0, compareTypes = () => 0 } = {},
) {
  const option = tradeSortOption(sortValue);
  const direction = option.direction === 'asc' ? 1 : -1;

  if (option.column === 'name') {
    const byName = compareNames(left, right) * direction;
    if (byName !== 0) return byName;
    return Number(left.rerolled) - Number(right.rerolled);
  }
  if (option.column === 'type') {
    const byType = compareTypes(left, right) * direction;
    if (byType !== 0) return byType;
    return compareNames(left, right);
  }
  if (option.column === 'state') {
    const byState = (Number(Boolean(left.rerolled)) - Number(Boolean(right.rerolled))) * direction;
    if (byState !== 0) return byState;
    return compareNames(left, right);
  }

  for (const field of NUMERIC_SORT_FIELDS[option.column] || []) {
    const byField = (numericValue(left, field) - numericValue(right, field)) * direction;
    if (byField !== 0) return byField;
  }
  return 0;
}

export function sortTradeRows(rows, sortValue, comparators) {
  return [...rows].sort((left, right) => (
    compareTradeRows(left, right, sortValue, comparators)
  ));
}
