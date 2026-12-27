import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clampOpacity,
  clampRectToWorkArea,
  computeAnchoredBounds,
  computeStackedOverlayLayout,
  isPointInRect,
  nextCorner,
  regionFromDrag,
  stepOpacity,
  unionRects,
} from '../src/shared/geometry';
import { normalizeUrl } from '../src/shared/providers';

describe('clampOpacity', () => {
  it('clamps values below 0.01 up to 0.01', () => {
    assert.equal(clampOpacity(0), 0.01);
    assert.equal(clampOpacity(-0.5), 0.01);
    assert.equal(clampOpacity(0.001), 0.01);
  });

  it('clamps values above 1.0 down to 1.0', () => {
    assert.equal(clampOpacity(1.5), 1.0);
    assert.equal(clampOpacity(100), 1.0);
  });

  it('rounds to 2 decimal places', () => {
    assert.equal(clampOpacity(0.156), 0.16);
    assert.equal(clampOpacity(0.01), 0.01);
  });

  it('handles NaN and Infinity safely', () => {
    assert.equal(clampOpacity(Number.NaN), 0.15);
    assert.equal(clampOpacity(Number.POSITIVE_INFINITY), 0.15);
  });
});

describe('stepOpacity', () => {
  it('steps up and caps at 1.0', () => {
    assert.equal(stepOpacity(0.01, 'up'), 0.02);
    assert.equal(stepOpacity(0.15, 'up'), 0.25);
    assert.equal(stepOpacity(0.8, 'up'), 1.0);
    assert.equal(stepOpacity(1.0, 'up'), 1.0);
  });

  it('steps down and floors at 0.01', () => {
    assert.equal(stepOpacity(1.0, 'down'), 0.8);
    assert.equal(stepOpacity(0.15, 'down'), 0.1);
    assert.equal(stepOpacity(0.02, 'down'), 0.01);
    assert.equal(stepOpacity(0.01, 'down'), 0.01);
  });
});

describe('computeAnchoredBounds', () => {
  const workArea = { x: 100, y: 40, width: 1200, height: 800 };

  it('anchors to all 4 corners with margin and workArea offset', () => {
    assert.deepEqual(computeAnchoredBounds(workArea, 'bottom-right', 400, 600, 10), {
      x: 890,
      y: 230,
      width: 400,
      height: 600,
    });
    assert.deepEqual(computeAnchoredBounds(workArea, 'bottom-left', 400, 600, 10), {
      x: 110,
      y: 230,
      width: 400,
      height: 600,
    });
    assert.deepEqual(computeAnchoredBounds(workArea, 'top-left', 400, 600, 10), {
      x: 110,
      y: 50,
      width: 400,
      height: 600,
    });
    assert.deepEqual(computeAnchoredBounds(workArea, 'top-right', 400, 600, 10), {
      x: 890,
      y: 50,
      width: 400,
      height: 600,
    });
  });

  it('clamps oversized panel dimensions inside workArea', () => {
    const small = { x: 0, y: 0, width: 500, height: 400 };
    assert.deepEqual(computeAnchoredBounds(small, 'bottom-right', 800, 900, 12), {
      x: 12,
      y: 12,
      width: 476,
      height: 376,
    });
  });
});

describe('computeStackedOverlayLayout', () => {
  it('stacks toolbar flush above browser window', () => {
    const layout = computeStackedOverlayLayout(
      { x: 500, y: 200, width: 440, height: 620 },
      58
    );
    assert.deepEqual(layout.toolbar, { x: 500, y: 200, width: 440, height: 58 });
    assert.deepEqual(layout.browser, { x: 500, y: 258, width: 440, height: 562 });
  });

  it('enforces minimum browser height', () => {
    const layout = computeStackedOverlayLayout(
      { x: 0, y: 0, width: 400, height: 100 },
      58
    );
    assert.equal(layout.browser.height, 120);
  });
});

describe('unionRects', () => {
  it('computes the bounding box containing both rects', () => {
    assert.deepEqual(
      unionRects(
        { x: 100, y: 50, width: 400, height: 58 },
        { x: 100, y: 108, width: 400, height: 500 }
      ),
      { x: 100, y: 50, width: 400, height: 558 }
    );
  });
});

describe('clampRectToWorkArea', () => {
  const workArea = { x: 0, y: 0, width: 1280, height: 720 };

  it('preserves rect already inside workArea', () => {
    assert.deepEqual(clampRectToWorkArea({ x: 200, y: 100, width: 440, height: 600 }, workArea), {
      x: 200,
      y: 100,
      width: 440,
      height: 600,
    });
  });

  it('clamps off-screen rect back inside workArea', () => {
    assert.deepEqual(
      clampRectToWorkArea({ x: 1100, y: -50, width: 440, height: 600 }, workArea),
      { x: 840, y: 0, width: 440, height: 600 }
    );
  });

  it('clamps oversized rect to workArea dimensions', () => {
    assert.deepEqual(
      clampRectToWorkArea({ x: 50, y: 50, width: 1600, height: 900 }, workArea),
      { x: 0, y: 0, width: 1280, height: 720 }
    );
  });
});

describe('isPointInRect', () => {
  const rect = { x: 100, y: 100, width: 200, height: 200 };

  it('checks inclusion with and without margin', () => {
    assert.equal(isPointInRect({ x: 150, y: 150 }, rect), true);
    assert.equal(isPointInRect({ x: 95, y: 150 }, rect, 0), false);
    assert.equal(isPointInRect({ x: 95, y: 150 }, rect, 10), true);
  });
});

describe('regionFromDrag', () => {
  const display = { x: 0, y: 0, width: 1920, height: 1080 };

  it('turns a drag into a screen rect', () => {
    assert.deepEqual(regionFromDrag({ x: 100, y: 50 }, { x: 400, y: 250 }, display), {
      x: 100,
      y: 50,
      width: 300,
      height: 200,
    });
  });

  it('gives the same rect when dragging up and to the left', () => {
    assert.deepEqual(regionFromDrag({ x: 400, y: 250 }, { x: 100, y: 50 }, display), {
      x: 100,
      y: 50,
      width: 300,
      height: 200,
    });
  });

  it('offsets by the display position, including displays left of the primary one', () => {
    const left = { x: -1280, y: 120, width: 1280, height: 720 };
    assert.deepEqual(regionFromDrag({ x: 10, y: 20 }, { x: 110, y: 70 }, left), {
      x: -1270,
      y: 140,
      width: 100,
      height: 50,
    });
  });

  it('stops at the display edge when the cursor leaves it', () => {
    assert.deepEqual(regionFromDrag({ x: 1800, y: 1000 }, { x: 2500, y: -40 }, display), {
      x: 1800,
      y: 0,
      width: 120,
      height: 1000,
    });
  });

  it('treats a click or a tiny drag as a cancel', () => {
    assert.equal(regionFromDrag({ x: 100, y: 100 }, { x: 100, y: 100 }, display), null);
    assert.equal(regionFromDrag({ x: 100, y: 100 }, { x: 107, y: 400 }, display), null);
    assert.notEqual(regionFromDrag({ x: 100, y: 100 }, { x: 108, y: 108 }, display), null);
  });

  it('rejects coordinates that are not numbers', () => {
    assert.equal(regionFromDrag({ x: Number.NaN, y: 0 }, { x: 100, y: 100 }, display), null);
  });
});

describe('nextCorner', () => {
  it('cycles through all 4 corners', () => {
    let c = nextCorner('bottom-right');
    assert.equal(c, 'bottom-left');
    c = nextCorner(c);
    assert.equal(c, 'top-left');
    c = nextCorner(c);
    assert.equal(c, 'top-right');
    c = nextCorner(c);
    assert.equal(c, 'bottom-right');
  });
});

describe('normalizeUrl', () => {
  it('prepends https:// when missing', () => {
    assert.equal(normalizeUrl('chatgpt.com'), 'https://chatgpt.com/');
  });

  it('accepts valid http and https URLs', () => {
    assert.equal(normalizeUrl('https://gemini.google.com/app'), 'https://gemini.google.com/app');
    assert.equal(normalizeUrl('http://localhost:3000'), 'http://localhost:3000/');
  });

  it('rejects empty or non-http schemes', () => {
    assert.equal(normalizeUrl('   '), null);
    assert.equal(normalizeUrl('javascript:alert(1)'), null);
    assert.equal(normalizeUrl('file:///C:/Windows'), null);
  });
});
