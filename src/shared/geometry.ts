import type { Corner, Point, Rect } from './types';

export const OPACITY_STEPS = [0.01, 0.02, 0.05, 0.1, 0.15, 0.25, 0.4, 0.6, 0.8, 1.0] as const;

export const CORNERS: readonly Corner[] = [
  'bottom-right',
  'bottom-left',
  'top-left',
  'top-right',
] as const;

export function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) {
    return 0.15;
  }
  const clamped = Math.min(1.0, Math.max(0.01, value));
  return Math.round(clamped * 100) / 100;
}

export function stepOpacity(current: number, direction: 'up' | 'down'): number {
  const normalized = clampOpacity(current);
  const epsilon = 0.001;

  if (direction === 'up') {
    for (const step of OPACITY_STEPS) {
      if (step > normalized + epsilon) {
        return step;
      }
    }
    return 1.0;
  }

  for (let i = OPACITY_STEPS.length - 1; i >= 0; i--) {
    const step = OPACITY_STEPS[i];
    if (step < normalized - epsilon) {
      return step;
    }
  }
  return 0.01;
}

export function computeAnchoredBounds(
  workArea: Rect,
  corner: Corner,
  width: number,
  height: number,
  margin: number
): Rect {
  const maxW = Math.max(16, workArea.width - margin * 2);
  const maxH = Math.max(16, workArea.height - margin * 2);
  const finalW = Math.min(Math.max(16, Math.round(width)), maxW);
  const finalH = Math.min(Math.max(16, Math.round(height)), maxH);

  const isRight = corner === 'bottom-right' || corner === 'top-right';
  const isBottom = corner === 'bottom-right' || corner === 'bottom-left';

  const x = isRight
    ? workArea.x + workArea.width - finalW - margin
    : workArea.x + margin;
  const y = isBottom
    ? workArea.y + workArea.height - finalH - margin
    : workArea.y + margin;

  return { x: Math.round(x), y: Math.round(y), width: finalW, height: finalH };
}

export function computeStackedOverlayLayout(
  panelBounds: Rect,
  toolbarHeight: number
): { toolbar: Rect; browser: Rect } {
  const tbH = Math.max(1, Math.round(toolbarHeight));
  const browserH = Math.max(120, Math.round(panelBounds.height) - tbH);

  return {
    toolbar: {
      x: Math.round(panelBounds.x),
      y: Math.round(panelBounds.y),
      width: Math.round(panelBounds.width),
      height: tbH,
    },
    browser: {
      x: Math.round(panelBounds.x),
      y: Math.round(panelBounds.y) + tbH,
      width: Math.round(panelBounds.width),
      height: browserH,
    },
  };
}

export function unionRects(a: Rect, b: Rect): Rect {
  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.width, b.x + b.width);
  const maxY = Math.max(a.y + a.height, b.y + b.height);
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function clampRectToWorkArea(rect: Rect, workArea: Rect): Rect {
  const width = Math.min(Math.max(16, Math.round(rect.width)), Math.max(16, workArea.width));
  const height = Math.min(Math.max(16, Math.round(rect.height)), Math.max(16, workArea.height));
  const minX = workArea.x;
  const minY = workArea.y;
  const maxX = workArea.x + workArea.width - width;
  const maxY = workArea.y + workArea.height - height;
  const x = Math.min(Math.max(Math.round(rect.x), minX), Math.max(minX, maxX));
  const y = Math.min(Math.max(Math.round(rect.y), minY), Math.max(minY, maxY));
  return { x, y, width, height };
}

export function isPointInRect(point: Point, rect: Rect, margin = 0): boolean {
  return (
    point.x >= rect.x - margin &&
    point.x <= rect.x + rect.width + margin &&
    point.y >= rect.y - margin &&
    point.y <= rect.y + rect.height + margin
  );
}

/** Anything smaller is a click or a slip of the mouse, not a selection. */
export const MIN_REGION_SIZE = 8;

/** Turns a drag, given relative to the display's top-left corner, into a screen rect. */
export function regionFromDrag(start: Point, end: Point, display: Rect): Rect | null {
  const clampX = (x: number) => Math.min(Math.max(Math.round(x), 0), display.width);
  const clampY = (y: number) => Math.min(Math.max(Math.round(y), 0), display.height);
  const left = Math.min(clampX(start.x), clampX(end.x));
  const top = Math.min(clampY(start.y), clampY(end.y));
  const width = Math.max(clampX(start.x), clampX(end.x)) - left;
  const height = Math.max(clampY(start.y), clampY(end.y)) - top;

  // Written so that NaN fails the check too.
  if (!(width >= MIN_REGION_SIZE && height >= MIN_REGION_SIZE)) {
    return null;
  }
  return { x: display.x + left, y: display.y + top, width, height };
}

export function nextCorner(corner: Corner): Corner {
  const index = CORNERS.indexOf(corner);
  return CORNERS[(index + 1) % CORNERS.length];
}
