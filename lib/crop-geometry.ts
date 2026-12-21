/**
 * Crop geometry in natural image pixels.
 *
 * Every function is pure and returns an integer rect inside `bounds`. Callers
 * pass deltas in image pixels measured from the rect at gesture start, so
 * rounding never accumulates during a drag.
 *
 * `ratio` is width / height; `null` means free resizing.
 */

export type Rect = { x: number; y: number; width: number; height: number };
export type Size = { width: number; height: number };
export type Handle = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
export type ArrowKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Outward direction of a handle; each component is -1, 0 or 1. */
export function handleDirection(handle: Handle): [number, number] {
  return [
    handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0,
    handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0,
  ];
}

const CROP_HEIGHT_SHARE = 0.6;
const FACE_Y_SHARE = 1 / 3;
const FACE_POSITION_IN_CROP = 0.4;

/**
 * Framing heuristic, not face detection. It assumes the face sits on the
 * vertical centre line a third of the way down the image (the "upper-centre
 * third"). The crop takes 60% of the image height (head and shoulders of a
 * half-body portrait), narrowed if the image is too thin, and places the face
 * 40% down the crop to leave headroom.
 */
export function suggestCrop(image: Size, ratio: number): Rect {
  const height = Math.max(
    1,
    Math.min(Math.round(image.height * CROP_HEIGHT_SHARE), Math.floor(image.width / ratio)),
  );
  const width = clamp(Math.round(height * ratio), 1, image.width);
  return {
    x: clamp(Math.round((image.width - width) / 2), 0, image.width - width),
    y: clamp(
      Math.round(image.height * FACE_Y_SHARE - height * FACE_POSITION_IN_CROP),
      0,
      image.height - height,
    ),
    width,
    height,
  };
}

export function moveRect(start: Rect, dx: number, dy: number, bounds: Size): Rect {
  return {
    ...start,
    x: clamp(Math.round(start.x + dx), 0, bounds.width - start.width),
    y: clamp(Math.round(start.y + dy), 0, bounds.height - start.height),
  };
}

/**
 * Resizes from `handle`; the opposite edge or corner stays fixed and handles never cross.
 *
 * `minSize` stops shrinking below that many image pixels, but the crop's starting
 * size is always allowed: a crop that is already smaller (tiny image, small
 * suggestion, viewport change) is never enlarged without the user asking.
 */
export function resizeRect(
  start: Rect,
  handle: Handle,
  dx: number,
  dy: number,
  bounds: Size,
  ratio: number | null,
  minSize: number,
): Rect {
  const [sx, sy] = handleDirection(handle);
  const min = Math.max(1, Math.ceil(minSize));
  if (ratio === null) return resizeFree(start, sx, sy, dx, dy, bounds, min);
  if (sx !== 0 && sy !== 0) return resizeLockedCorner(start, sx, sy, dx, dy, bounds, ratio, min);
  return resizeLockedEdge(start, sx, sy, dx, dy, bounds, ratio, min);
}

function resizeFree(s: Rect, sx: number, sy: number, dx: number, dy: number, b: Size, min: number): Rect {
  let left = s.x;
  let top = s.y;
  let right = s.x + s.width;
  let bottom = s.y + s.height;
  const minWidth = Math.min(min, s.width);
  const minHeight = Math.min(min, s.height);
  if (sx > 0) right = clamp(Math.round(right + dx), left + minWidth, b.width);
  if (sx < 0) left = clamp(Math.round(left + dx), 0, right - minWidth);
  if (sy > 0) bottom = clamp(Math.round(bottom + dy), top + minHeight, b.height);
  if (sy < 0) top = clamp(Math.round(top + dy), 0, bottom - minHeight);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * The size is the projection of the pointer offset onto the corner's diagonal,
 * direction (sx·r, sy). It is linear in the pointer, so it changes continuously
 * in every direction of movement: Δh = (sx·r·dx + sy·dy) / (r² + 1).
 */
function resizeLockedCorner(
  s: Rect,
  sx: number,
  sy: number,
  dx: number,
  dy: number,
  b: Size,
  ratio: number,
  min: number,
): Rect {
  const anchorX = sx > 0 ? s.x : s.x + s.width;
  const anchorY = sy > 0 ? s.y : s.y + s.height;
  const roomWidth = sx > 0 ? b.width - anchorX : anchorX;
  const roomHeight = sy > 0 ? b.height - anchorY : anchorY;
  const widthFor = (h: number) => Math.max(1, Math.round(h * ratio));
  const maxHeight = Math.min(roomHeight, largestFitting(roomWidth, (roomWidth + 0.5) / ratio, widthFor));
  const height = clampToStart(
    Math.round(s.height + (sx * ratio * dx + sy * dy) / (ratio * ratio + 1)),
    Math.ceil(Math.max(min, min / ratio)),
    maxHeight,
    s.height,
  );
  if (height === s.height) return s;
  const width = widthFor(height);
  return {
    x: sx > 0 ? anchorX : anchorX - width,
    y: sy > 0 ? anchorY : anchorY - height,
    width,
    height,
  };
}

/** The opposite edge stays fixed; the perpendicular axis stays centred, shifted to stay inside the image. */
function resizeLockedEdge(
  s: Rect,
  sx: number,
  sy: number,
  dx: number,
  dy: number,
  b: Size,
  ratio: number,
  min: number,
): Rect {
  if (sx !== 0) {
    const anchorX = sx > 0 ? s.x : s.x + s.width;
    const heightFor = (w: number) => Math.max(1, Math.round(w / ratio));
    const maxWidth = Math.min(
      sx > 0 ? b.width - anchorX : anchorX,
      largestFitting(b.height, (b.height + 0.5) * ratio, heightFor),
    );
    const width = clampToStart(
      Math.round(s.width + sx * dx),
      Math.ceil(Math.max(min, min * ratio)),
      maxWidth,
      s.width,
    );
    if (width === s.width) return s;
    const height = heightFor(width);
    return {
      x: sx > 0 ? anchorX : anchorX - width,
      y: recentre(s.y, s.height, height, b.height),
      width,
      height,
    };
  }

  const anchorY = sy > 0 ? s.y : s.y + s.height;
  const widthFor = (h: number) => Math.max(1, Math.round(h * ratio));
  const maxHeight = Math.min(
    sy > 0 ? b.height - anchorY : anchorY,
    largestFitting(b.width, (b.width + 0.5) / ratio, widthFor),
  );
  const height = clampToStart(
    Math.round(s.height + sy * dy),
    Math.ceil(Math.max(min, min / ratio)),
    maxHeight,
    s.height,
  );
  if (height === s.height) return s;
  const width = widthFor(height);
  return {
    x: recentre(s.x, s.width, width, b.width),
    y: sy > 0 ? anchorY : anchorY - height,
    width,
    height,
  };
}

/** Keeps the integer centre `start + ⌊size/2⌋` fixed so repeated resizes cannot drift; clamps into the image. */
function recentre(start: number, size: number, nextSize: number, limit: number): number {
  return clamp(start + Math.floor(size / 2) - Math.floor(nextSize / 2), 0, limit - nextSize);
}

/** Clamps to [min, max] widened to include `start`, so clamping alone never moves the crop. */
function clampToStart(value: number, min: number, max: number, start: number): number {
  return clamp(value, Math.min(min, start), Math.max(max, start));
}

/**
 * Largest n ≥ 1 whose rounded companion dimension `derive(n)` fits within `limit`.
 * `estimate` is the exact real-valued answer; checking `derive` itself keeps the
 * result consistent with how the other side is rounded, including at image edges.
 */
function largestFitting(limit: number, estimate: number, derive: (n: number) => number): number {
  let n = Math.max(1, Math.floor(estimate) + 1);
  while (n > 1 && derive(n) > limit) n -= 1;
  return n;
}

/** For a ratio change: keeps the centre and roughly the area, then fits inside the image. */
export function fitToAspect(rect: Rect, ratio: number, bounds: Size): Rect {
  const widthFor = (h: number) => Math.max(1, Math.round(h * ratio));
  const height = Math.min(
    Math.max(1, Math.round(Math.sqrt((rect.width * rect.height) / ratio))),
    bounds.height,
    largestFitting(bounds.width, (bounds.width + 0.5) / ratio, widthFor),
  );
  const width = widthFor(height);
  return {
    x: recentre(rect.x, rect.width, width, bounds.width),
    y: recentre(rect.y, rect.height, height, bounds.height),
    width,
    height,
  };
}

const KEY_VECTORS: Record<ArrowKey, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * The pointer delta equivalent to one arrow press of `step` image pixels.
 * On a ratio-locked corner, an arrow pointing away from the crop grows it along
 * the diagonal and one pointing inward shrinks it. The delta is chosen so the
 * projection changes the height by exactly `step`.
 */
export function arrowDelta(
  key: ArrowKey,
  step: number,
  target: Handle | "move",
  ratio: number | null,
): { dx: number; dy: number } {
  const [kx, ky] = KEY_VECTORS[key];
  if (target !== "move" && ratio !== null) {
    const [sx, sy] = handleDirection(target);
    if (sx !== 0 && sy !== 0) {
      const direction = Math.sign(kx * sx + ky * sy);
      return { dx: direction * step * sx * ratio, dy: direction * step * sy };
    }
  }
  return { dx: kx * step, dy: ky * step };
}

export function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}
