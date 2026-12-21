import { test } from "node:test";
import assert from "node:assert/strict";
import {
  arrowDelta,
  fitToAspect,
  moveRect,
  resizeRect,
  suggestCrop,
  type ArrowKey,
  type Handle,
  type Rect,
  type Size,
} from "./crop-geometry.ts";

const HANDLES: Handle[] = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];
const RATIOS = [null, 4 / 5, 3 / 4, 1];
const KEYS: ArrowKey[] = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

// mulberry32: small seeded PRNG so every run checks the same cases.
function makeRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = makeRandom(20261221);
const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const pick = <T>(items: readonly T[]) => items[int(0, items.length - 1)];

function randomBounds(): Size {
  const kind = random();
  if (kind < 0.2) return { width: int(1, 20), height: int(1, 20) };
  if (kind < 0.4) {
    const thin = int(1, 60);
    const long = int(1000, 20000);
    return random() < 0.5 ? { width: long, height: thin } : { width: thin, height: long };
  }
  return { width: int(100, 6000), height: int(100, 6000) };
}

function randomRect(b: Size): Rect {
  const width = int(1, b.width);
  const height = int(1, b.height);
  return { x: int(0, b.width - width), y: int(0, b.height - height), width, height };
}

/** A start rect as the app would hold it in locked mode: after a ratio change and some edits. */
function lockedStart(b: Size, ratio: number): Rect {
  let rect = fitToAspect(randomRect(b), ratio, b);
  for (let i = int(0, 2); i > 0; i -= 1) {
    rect = resizeRect(rect, pick(HANDLES), int(-200, 200), int(-200, 200), b, ratio, int(0, 100));
  }
  return rect;
}

function assertValid(r: Rect, b: Size, context: string) {
  for (const v of [r.x, r.y, r.width, r.height]) assert.ok(Number.isInteger(v), `non-integer ${context}`);
  assert.ok(r.width >= 1 && r.height >= 1, `empty ${context}`);
  assert.ok(r.x >= 0 && r.y >= 0, `negative ${context}`);
  assert.ok(r.x + r.width <= b.width && r.y + r.height <= b.height, `out of bounds ${context}`);
}

// Rounding one side from the other keeps |width − ratio·height| ≤ 0.5 for ratios ≤ 1.
function assertRatio(r: Rect, ratio: number, context: string) {
  assert.ok(Math.abs(r.width - ratio * r.height) <= 0.5 + 1e-9, `ratio drift ${context}`);
}

const describe = (...parts: unknown[]) => JSON.stringify(parts);

test("suggestCrop: worked examples", () => {
  assert.deepEqual(suggestCrop({ width: 3000, height: 4000 }, 4 / 5), { x: 540, y: 373, width: 1920, height: 2400 });
  assert.deepEqual(suggestCrop({ width: 4000, height: 3000 }, 4 / 5), { x: 1280, y: 280, width: 1440, height: 1800 });
  assert.deepEqual(suggestCrop({ width: 6000, height: 1000 }, 4 / 5), { x: 2760, y: 93, width: 480, height: 600 });
  assert.deepEqual(suggestCrop({ width: 1000, height: 6000 }, 4 / 5), { x: 0, y: 1500, width: 1000, height: 1250 });
  assert.deepEqual(suggestCrop({ width: 1, height: 1 }, 4 / 5), { x: 0, y: 0, width: 1, height: 1 });
});

test("suggestCrop: valid, ratio-true, centred and upper-placed for any size", () => {
  const sizes: Size[] = [
    { width: 1, height: 2 },
    { width: 2, height: 1 },
    { width: 3, height: 4 },
    { width: 7, height: 13 },
    { width: 100000, height: 10 },
    { width: 10, height: 100000 },
  ];
  for (let i = 0; i < 500; i += 1) sizes.push(randomBounds());
  for (const size of sizes) {
    for (const ratio of [4 / 5, 3 / 4, 1]) {
      const crop = suggestCrop(size, ratio);
      const context = describe(size, ratio, crop);
      assertValid(crop, size, context);
      assertRatio(crop, ratio, context);
      assert.deepEqual(suggestCrop(size, ratio), crop, `not deterministic ${context}`);
      const leftMargin = crop.x;
      const rightMargin = size.width - crop.x - crop.width;
      assert.ok(Math.abs(leftMargin - rightMargin) <= 1, `not centred ${context}`);
      const cropCentreY = crop.y + crop.height / 2;
      assert.ok(cropCentreY <= size.height / 2 + 0.5, `not in upper half ${context}`);
    }
  }
});

test("zero movement and ±0.4 px offsets leave the crop unchanged", () => {
  for (let i = 0; i < 2000; i += 1) {
    const b = randomBounds();
    const start = randomRect(b); // deliberately not ratio-true: the guarantee holds for any crop
    for (const [dx, dy] of [
      [0, 0],
      [0.4, -0.4],
      [-0.4, 0.4],
    ]) {
      assert.deepEqual(moveRect(start, dx, dy, b), start);
      for (const handle of HANDLES) {
        for (const ratio of RATIOS) {
          for (const minSize of [0, 48, 1e6]) {
            const result = resizeRect(start, handle, dx, dy, b, ratio, minSize);
            assert.deepEqual(result, start, describe("changed", b, start, handle, ratio, minSize, dx, dy));
          }
        }
      }
    }
  }
});

test("moveRect keeps size and stays inside the image", () => {
  for (let i = 0; i < 2000; i += 1) {
    const b = randomBounds();
    const start = randomRect(b);
    const moved = moveRect(start, int(-30000, 30000), int(-30000, 30000), b);
    assertValid(moved, b, describe(b, start, moved));
    assert.equal(moved.width, start.width);
    assert.equal(moved.height, start.height);
  }
});

test("resizeRect invariants: bounds, ratio, anchor, direction, minimum", () => {
  for (let i = 0; i < 20000; i += 1) {
    const b = randomBounds();
    const ratio = pick(RATIOS);
    const start = ratio === null ? randomRect(b) : lockedStart(b, ratio);
    const handle = pick(HANDLES);
    const dx = (random() - 0.5) * 2 * b.width * 1.5;
    const dy = (random() - 0.5) * 2 * b.height * 1.5;
    const minSize = pick([0, int(1, 400), 1e6]);
    const result = resizeRect(start, handle, dx, dy, b, ratio, minSize);
    const context = describe(b, ratio, start, handle, dx, dy, minSize, result);

    assertValid(result, b, context);
    if (result === start) continue;

    const sx = handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0;
    const sy = handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0;
    const min = Math.max(1, Math.ceil(minSize));
    const sign = (v: number) => Math.sign(Math.round(v * 1e9));

    // The opposite edge (or both opposite edges for a corner) never moves.
    if (sx > 0) assert.equal(result.x, start.x, `left moved ${context}`);
    if (sx < 0) assert.equal(result.x + result.width, start.x + start.width, `right moved ${context}`);
    if (sy > 0) assert.equal(result.y, start.y, `top moved ${context}`);
    if (sy < 0) assert.equal(result.y + result.height, start.y + start.height, `bottom moved ${context}`);

    if (ratio === null) {
      // Free: only the dragged edges move, each in the pointer's direction.
      if (sx === 0) assert.equal(result.width, start.width, `width changed ${context}`);
      if (sy === 0) assert.equal(result.height, start.height, `height changed ${context}`);
      if (sx !== 0) assert.ok(sign(result.width - start.width) * sign(sx * dx) >= 0, `x direction ${context}`);
      if (sy !== 0) assert.ok(sign(result.height - start.height) * sign(sy * dy) >= 0, `y direction ${context}`);
      assert.ok(result.width >= Math.min(min, start.width), `width below minimum ${context}`);
      assert.ok(result.height >= Math.min(min, start.height), `height below minimum ${context}`);
      continue;
    }

    assertRatio(result, ratio, context);
    if (sx !== 0 && sy !== 0) {
      const requested = sx * ratio * dx + sy * dy;
      assert.ok(sign(result.height - start.height) * sign(requested) >= 0, `corner direction ${context}`);
      assert.ok(
        result.height >= Math.min(Math.ceil(Math.max(min, min / ratio)), start.height),
        `corner below minimum ${context}`,
      );
      // A large outward drag reaches the image edge exactly: one more pixel would not fit.
      if (requested > 0 && Math.abs(requested) > b.width + b.height) {
        const roomHeight = sy > 0 ? b.height - result.y : result.y + result.height;
        const roomWidth = sx > 0 ? b.width - result.x : result.x + result.width;
        const next = result.height + 1;
        assert.ok(next > roomHeight || Math.round(next * ratio) > roomWidth, `stopped short ${context}`);
      }
    } else if (sx !== 0) {
      assert.ok(sign(result.width - start.width) * sign(sx * dx) >= 0, `edge direction ${context}`);
      assert.ok(
        result.width >= Math.min(Math.ceil(Math.max(min, min * ratio)), start.width),
        `edge below minimum ${context}`,
      );
    } else {
      assert.ok(sign(result.height - start.height) * sign(sy * dy) >= 0, `edge direction ${context}`);
      assert.ok(
        result.height >= Math.min(Math.ceil(Math.max(min, min / ratio)), start.height),
        `edge below minimum ${context}`,
      );
    }
  }
});

test("resizing is continuous: 1 px of pointer travel never makes an edge jump", () => {
  for (let i = 0; i < 1500; i += 1) {
    const b = { width: int(200, 4000), height: int(200, 4000) };
    const ratio = pick(RATIOS);
    const start = ratio === null ? randomRect(b) : lockedStart(b, ratio);
    const handle = pick(HANDLES);
    const angle = random() * 2 * Math.PI;
    const minSize = int(0, 200);
    // Off-centre paths cross the gesture origin's diagonals, where axis-switching rules jump.
    const originX = int(-300, 300);
    const originY = int(-300, 300);
    // Locked edges derive the other side by dividing by the ratio, so one step can move it ⌈1/r⌉ px.
    const limit = ratio === null ? 1 : Math.ceil(1 / ratio) + 1;
    let previous = resizeRect(start, handle, originX, originY, b, ratio, minSize);
    for (let distance = 1; distance <= 600; distance += 1) {
      const current = resizeRect(
        start,
        handle,
        originX + distance * Math.cos(angle),
        originY + distance * Math.sin(angle),
        b,
        ratio,
        minSize,
      );
      const jumps = [
        current.x - previous.x,
        current.y - previous.y,
        current.x + current.width - (previous.x + previous.width),
        current.y + current.height - (previous.y + previous.height),
      ].map(Math.abs);
      assert.ok(
        Math.max(...jumps) <= limit,
        describe("jump", b, ratio, start, handle, angle, distance, previous, current),
      );
      previous = current;
    }
  }
});

test("reversible edits do not drift when unclamped", () => {
  const b = { width: 3000, height: 4000 };
  const suggestion = suggestCrop(b, 4 / 5);
  let edge = suggestion;
  let switched = suggestion;
  for (let i = 0; i < 10; i += 1) {
    edge = resizeRect(resizeRect(edge, "e", 1, 0, b, 4 / 5, 0), "e", -1, 0, b, 4 / 5, 0);
    switched = fitToAspect(fitToAspect(switched, 1, b), 4 / 5, b);
  }
  assert.deepEqual(edge, suggestion);
  assert.deepEqual(switched, suggestion);

  const big = { width: 50000, height: 50000 };
  const centre = (r: Rect) => [r.x + Math.floor(r.width / 2), r.y + Math.floor(r.height / 2)];
  for (let i = 0; i < 2000; i += 1) {
    const ratio = pick([4 / 5, 3 / 4, 1]);
    const other = pick([4 / 5, 3 / 4, 1].filter((r) => r !== ratio));
    const start = fitToAspect({ x: 20000, y: 20000, width: int(10, 6000), height: int(10, 6000) }, ratio, big);
    const handle = pick(["n", "e", "s", "w"] as const);
    const d = int(1, 9);
    const cycle = (r: Rect) => resizeRect(resizeRect(r, handle, d, d, big, ratio, 0), handle, -d, -d, big, ratio, 0);
    const once = cycle(start);
    let repeated = once;
    let ratioSwitched = start;
    for (let k = 0; k < 20; k += 1) {
      repeated = cycle(repeated);
      ratioSwitched = fitToAspect(fitToAspect(ratioSwitched, other, big), ratio, big);
    }
    const context = describe(ratio, other, start, handle, d);
    // The first cycle may re-derive one side by 1 px; later cycles must be exact.
    assert.deepEqual(repeated, once, `edge drift ${context}`);
    assert.deepEqual(centre(repeated), centre(start), `edge centre moved ${context}`);
    assert.deepEqual(centre(ratioSwitched), centre(start), `ratio centre moved ${context}`);
  }
});

test("arrowDelta: one locked-corner key press changes the height by exactly one step", () => {
  const b = { width: 4000, height: 4000 };
  for (const ratio of [4 / 5, 3 / 4, 1]) {
    const start = fitToAspect({ x: 1500, y: 1500, width: 1000, height: 1000 }, ratio, b);
    for (const handle of ["ne", "se", "sw", "nw"] as const) {
      for (const key of KEYS) {
        for (const step of [1, 10]) {
          const { dx, dy } = arrowDelta(key, step, handle, ratio);
          const result = resizeRect(start, handle, dx, dy, b, ratio, 0);
          const [kx, ky] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
          const outward = kx * (handle.includes("e") ? 1 : -1) + ky * (handle.includes("s") ? 1 : -1) > 0;
          assert.equal(result.height - start.height, outward ? step : -step, describe(ratio, handle, key, step));
        }
      }
    }
  }
  assert.deepEqual(arrowDelta("ArrowLeft", 10, "move", 4 / 5), { dx: -10, dy: 0 });
  assert.deepEqual(arrowDelta("ArrowDown", 1, "se", null), { dx: 0, dy: 1 });
});

test("fitToAspect: ratio-true, inside the image, keeps centre and area when it fits", () => {
  for (let i = 0; i < 5000; i += 1) {
    const b = randomBounds();
    const ratio = pick([4 / 5, 3 / 4, 1]);
    const rect = randomRect(b);
    const fitted = fitToAspect(rect, ratio, b);
    const context = describe(b, ratio, rect, fitted);
    assertValid(fitted, b, context);
    assertRatio(fitted, ratio, context);

    const idealHeight = Math.sqrt((rect.width * rect.height) / ratio);
    const centreX = rect.x + rect.width / 2;
    const centreY = rect.y + rect.height / 2;
    const fitsUnmoved =
      idealHeight >= 20 &&
      centreX - (idealHeight * ratio) / 2 >= 1 &&
      centreX + (idealHeight * ratio) / 2 <= b.width - 1 &&
      centreY - idealHeight / 2 >= 1 &&
      centreY + idealHeight / 2 <= b.height - 1;
    if (fitsUnmoved) {
      assert.ok(Math.abs(fitted.x + fitted.width / 2 - centreX) <= 1, `centre x ${context}`);
      assert.ok(Math.abs(fitted.y + fitted.height / 2 - centreY) <= 1, `centre y ${context}`);
      const areaChange = Math.abs(fitted.width * fitted.height - rect.width * rect.height) / (rect.width * rect.height);
      assert.ok(areaChange <= 0.1, `area ${context}`);
    }
  }
});
