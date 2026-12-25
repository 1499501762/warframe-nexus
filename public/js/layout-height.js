export const MIN_MODULE_HEIGHT = 96;
export const MAX_MODULE_HEIGHT = 12000;
export const MODULE_HEIGHT_SNAP = 12;
export const MODULE_HEIGHT_STEP = 12;

export function clampModuleHeight(value, {
  min = MIN_MODULE_HEIGHT,
  max = MAX_MODULE_HEIGHT,
} = {}) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.max(min, Math.min(max, Math.round(number)));
}

export function snapModuleHeightUp(value, {
  min = MIN_MODULE_HEIGHT,
  step = MODULE_HEIGHT_STEP,
} = {}) {
  const number = Number(value);
  const stride = Number(step) > 0 ? Number(step) : MODULE_HEIGHT_STEP;
  if (!Number.isFinite(number)) return min;
  return Math.max(min, Math.ceil(number / stride) * stride);
}

export function resizeHeightFromPointer({
  startHeight,
  deltaY,
  defaultHeight,
  min = MIN_MODULE_HEIGHT,
  max = MAX_MODULE_HEIGHT,
  snap = MODULE_HEIGHT_SNAP,
  step = MODULE_HEIGHT_STEP,
}) {
  const start = clampModuleHeight(startHeight, { min, max });
  const delta = Number(deltaY);
  if (!Number.isFinite(delta)) return { height: start, auto: false };
  const target = start + delta;
  if (
    Number.isFinite(defaultHeight)
    && defaultHeight > 0
    && Math.abs(target - defaultHeight) <= snap
  ) {
    return { height: snapModuleHeightUp(defaultHeight), auto: true };
  }
  const stride = Number(step) > 0 ? Number(step) : MODULE_HEIGHT_STEP;
  const snapped = Math.round(target / stride) * stride;
  return { height: clampModuleHeight(snapped, { min, max }), auto: false };
}

export function modulePaginationActive(contentHeight, moduleHeight) {
  const content = Number(contentHeight);
  const current = Number(moduleHeight);
  return Number.isFinite(content)
    && Number.isFinite(current)
    && current > 0
    && content >= current * 2;
}

export function modulePageState({
  scrollTop,
  clientHeight,
  scrollHeight,
}) {
  const height = Math.max(1, Number(clientHeight) || 0);
  const total = Math.max(1, Number(scrollHeight) || 0);
  const top = Number.isFinite(Number(scrollTop)) ? Number(scrollTop) : 0;
  const pages = Math.max(1, Math.ceil(total / height));
  const page = Math.max(1, Math.min(pages, Math.floor((top + height * 0.5) / height) + 1));
  return { page, pages };
}

export function modulePageScrollTarget({
  scrollTop,
  clientHeight,
  scrollHeight,
}, direction) {
  const height = Math.max(1, Number(clientHeight) || 0);
  const total = Math.max(1, Number(scrollHeight) || 0);
  const state = modulePageState({ scrollTop, clientHeight: height, scrollHeight: total });
  const target = (state.page - 1 + Math.sign(Number(direction) || 0)) * height;
  return Math.max(0, Math.min(Math.max(0, total - height), target));
}

export function modulePageSnapTarget({
  scrollTop,
  clientHeight,
  scrollHeight,
}) {
  const height = Math.max(1, Number(clientHeight) || 0);
  const total = Math.max(1, Number(scrollHeight) || 0);
  const top = Number.isFinite(Number(scrollTop)) ? Number(scrollTop) : 0;
  const maxTop = Math.max(0, total - height);
  const state = modulePageState({ scrollTop: top, clientHeight: height, scrollHeight: total });
  const current = Math.min(maxTop, (state.page - 1) * height);
  const previous = Math.min(maxTop, Math.max(0, (state.page - 2) * height));
  const next = Math.min(maxTop, state.page * height);
  let best = current;
  for (const candidate of [previous, next]) {
    if (Math.abs(top - candidate) < Math.abs(top - best)) best = candidate;
  }
  return best;
}
