export const ACTIVITY_WIDTH = 410;
export const ACTIVITY_MARGIN = 18;

export function computeActivityBounds({
  parentWidth,
  parentHeight,
  width = ACTIVITY_WIDTH,
  height = 120,
  margin = ACTIVITY_MARGIN,
} = {}) {
  return {
    x: Math.round(Math.max(margin, Number(parentWidth) - width - margin)),
    y: Math.round(Math.max(margin, Number(parentHeight) - height - margin)),
    width,
    height,
  };
}
