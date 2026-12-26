import type { ShapePath } from "./types";

// Work in fitted viewBox units so the limit also follows aspect ratio and layers.
export function panelStrokeLimit(paths: ShapePath[]): number {
  let shortest = Infinity;
  const boxes = paths.map(({ points }) => {
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;
    for (const [x, y] of points) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    shortest = Math.min(shortest, right - left, bottom - top);
    return { left, right, top, bottom };
  });
  let clearance = Infinity;
  for (let index = 0; index < boxes.length; index++) {
    const a = boxes[index];
    for (let next = index + 1; next < boxes.length; next++) {
      const b = boxes[next];
      const dx = Math.max(a.left - b.right, b.left - a.right, 0);
      const dy = Math.max(a.top - b.bottom, b.top - a.bottom, 0);
      clearance = Math.min(clearance, Math.hypot(dx, dy));
    }
  }
  return Math.min(clearance * 0.8, shortest * 0.4);
}
