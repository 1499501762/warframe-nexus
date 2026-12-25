import { RIVEN_WEAPONS } from './riven-weapons.js';
import { RIVEN_TRADE_TYPE_KEYS } from './riven-trade.js';

export const DEFAULT_TRADE_SORT = 'name';

export const TRADE_SORT_OPTIONS = [
  { presetId: 1, value: 'name', column: 'name', direction: 'asc', labelKey: 'riven.trade.sortName' },
  { presetId: 2, value: 'nameDesc', column: 'name', direction: 'desc', labelKey: 'riven.trade.sortNameDesc' },
  { presetId: 3, value: 'type', column: 'type', direction: 'asc', labelKey: 'riven.trade.sortType' },
  { presetId: 4, value: 'typeDesc', column: 'type', direction: 'desc', labelKey: 'riven.trade.sortTypeDesc' },
  { presetId: 5, value: 'state', column: 'state', direction: 'asc', labelKey: 'riven.trade.sortState' },
  { presetId: 6, value: 'stateDesc', column: 'state', direction: 'desc', labelKey: 'riven.trade.sortStateDesc' },
  { presetId: 7, value: 'popular', column: 'heat', direction: 'desc', labelKey: 'riven.trade.sortPopular' },
  { presetId: 8, value: 'popularAsc', column: 'heat', direction: 'asc', labelKey: 'riven.trade.sortPopularAsc' },
  { presetId: 9, value: 'average', column: 'average', direction: 'desc', labelKey: 'riven.trade.sortAverage' },
  { presetId: 10, value: 'averageAsc', column: 'average', direction: 'asc', labelKey: 'riven.trade.sortAverageAsc' },
  { presetId: 11, value: 'median', column: 'median', direction: 'desc', labelKey: 'riven.trade.sortMedian' },
  { presetId: 12, value: 'medianAsc', column: 'median', direction: 'asc', labelKey: 'riven.trade.sortMedianAsc' },
  { presetId: 13, value: 'min', column: 'min', direction: 'desc', labelKey: 'riven.trade.sortMin' },
  { presetId: 14, value: 'minAsc', column: 'min', direction: 'asc', labelKey: 'riven.trade.sortMinAsc' },
  { presetId: 15, value: 'max', column: 'max', direction: 'desc', labelKey: 'riven.trade.sortMax' },
  { presetId: 16, value: 'maxAsc', column: 'max', direction: 'asc', labelKey: 'riven.trade.sortMaxAsc' },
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
const OPTIONS_BY_PRESET = new Map(TRADE_SORT_OPTIONS.map((option) => [option.presetId, option]));
const WEAPONS_BY_EN = new Map(
  RIVEN_WEAPONS.map((weapon) => [weapon.en.toLocaleLowerCase(), weapon]),
);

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

export const DEFAULT_TRADE_SORT_PRESET_ID = tradeSortOption(DEFAULT_TRADE_SORT).presetId;

export function tradeSortOptionByPresetId(presetId) {
  return OPTIONS_BY_PRESET.get(Number(presetId)) || null;
}

export function tradePresetIdForSort(value) {
  return tradeSortOption(value).presetId;
}

export function tradeWeaponSortName(row) {
  if (!row.compatibility) return `\uFFFF${row.itemType}`;
  const weapon = WEAPONS_BY_EN.get(row.compatibility.toLocaleLowerCase());
  return weapon?.en || row.compatibility;
}

export function tradeTypeSortLabel(itemType, messages = {}) {
  const key = RIVEN_TRADE_TYPE_KEYS[itemType];
  if (key && typeof messages?.[key] === 'string') return messages[key];
  return String(itemType ?? '').replace(/\s*Riven Mod$/i, '');
}

/**
 * Comparators shared by the browser and the server-side pre-sort path. Keeping
 * the locale/collator logic here prevents the top-100 preset order from
 * drifting away from the full-data client sort.
 */
export function createTradeSortComparators({ locale = 'en-US', messages = {} } = {}) {
  const nameCollator = new Intl.Collator('en', {
    numeric: true,
    sensitivity: 'base',
  });
  const typeCollator = new Intl.Collator(locale, {
    numeric: true,
    sensitivity: 'base',
  });
  return {
    compareNames: (left, right) => nameCollator.compare(
      tradeWeaponSortName(left),
      tradeWeaponSortName(right),
    ),
    compareTypes: (left, right) => typeCollator.compare(
      tradeTypeSortLabel(left.itemType, messages),
      tradeTypeSortLabel(right.itemType, messages),
    ),
  };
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
