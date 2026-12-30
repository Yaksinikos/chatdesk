export const ACTIVITY_WIDTH = 410;
export const ACTIVITY_MARGIN = 18;

function finite(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function computeActivityBounds({
  parentWidth,
  parentHeight,
  width = ACTIVITY_WIDTH,
  height = 120,
  margin = ACTIVITY_MARGIN,
} = {}) {
  const safeMargin = Math.max(0, finite(margin, ACTIVITY_MARGIN));
  const safeWidth = Math.max(1, finite(width, ACTIVITY_WIDTH));
  const safeHeight = Math.max(1, finite(height, 120));
  const maxX = finite(parentWidth, safeWidth + 2 * safeMargin) - safeWidth - safeMargin;
  const maxY = finite(parentHeight, safeHeight + 2 * safeMargin) - safeHeight - safeMargin;
  return {
    x: Math.round(Math.max(safeMargin, maxX)),
    y: Math.round(Math.max(safeMargin, maxY)),
    width: safeWidth,
    height: safeHeight,
  };
}
