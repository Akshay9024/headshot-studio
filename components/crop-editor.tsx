"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import {
  arrowDelta,
  handleDirection,
  moveRect,
  resizeRect,
  sameRect,
  type ArrowKey,
  type Handle,
  type Rect,
  type Size,
} from "@/lib/crop-geometry";

const HANDLES: readonly { handle: Handle; label: string }[] = [
  { handle: "nw", label: "Resize from top-left corner" },
  { handle: "n", label: "Resize from top edge" },
  { handle: "ne", label: "Resize from top-right corner" },
  { handle: "e", label: "Resize from right edge" },
  { handle: "se", label: "Resize from bottom-right corner" },
  { handle: "s", label: "Resize from bottom edge" },
  { handle: "sw", label: "Resize from bottom-left corner" },
  { handle: "w", label: "Resize from left edge" },
];
const ARROW_KEYS: readonly ArrowKey[] = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const SIDE_NAMES: Record<ArrowKey, string> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "top", ArrowDown: "bottom" };

type Target = Handle | "move";
type Gesture = {
  pointerId: number;
  target: Target;
  start: Rect;
  originX: number;
  originY: number;
  scaleX: number;
  scaleY: number;
  minSize: number;
};

type CropEditorProps = {
  imageUrl: string;
  imageName: string;
  size: Size;
  crop: Rect;
  ratio: number | null;
  onChange: (crop: Rect) => void;
};

const describeCrop = (crop: Rect) =>
  `${crop.width} by ${crop.height} pixels, ${crop.x} from left, ${crop.y} from top`;

function targetOf(element: EventTarget | null): Target {
  const value = element instanceof HTMLElement ? element.dataset.handle : undefined;
  return HANDLES.find((entry) => entry.handle === value)?.handle ?? "move";
}

function clampMessage(target: Target, key: ArrowKey): string | null {
  if (target === "move") return `At the ${SIDE_NAMES[key]} edge of the image`;
  const { dx: kx, dy: ky } = arrowDelta(key, 1, "move", null);
  const [sx, sy] = handleDirection(target);
  const outward = kx * sx + ky * sy;
  if (outward > 0) return "At the edge of the image";
  if (outward < 0) return "Minimum size reached";
  return `Use the ${sx !== 0 ? "left and right" : "up and down"} arrow keys for this edge`;
}

export function CropEditor({ imageUrl, imageName, size, crop, ratio, onChange }: CropEditorProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const announceTimer = useRef<number | undefined>(undefined);
  const [announcement, setAnnouncement] = useState("");
  const hintId = useId();

  useEffect(() => {
    boxRef.current?.focus({ preventScroll: true });
    return () => window.clearTimeout(announceTimer.current);
  }, []);

  function announce(text: string) {
    window.clearTimeout(announceTimer.current);
    announceTimer.current = window.setTimeout(() => setAnnouncement(text), 300);
  }

  /** Image pixels per CSS pixel, and the minimum crop (two handle sizes on screen) in image pixels. */
  function measure() {
    const frame = frameRef.current;
    const box = boxRef.current;
    if (!frame || !box) return null;
    const bounds = frame.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return null;
    const scaleX = size.width / bounds.width;
    const handleSize = parseFloat(getComputedStyle(box).getPropertyValue("--handle")) || 0;
    return { scaleX, scaleY: size.height / bounds.height, minSize: 2 * handleSize * scaleX };
  }

  function transform(target: Target, start: Rect, dx: number, dy: number, minSize: number): Rect {
    return target === "move"
      ? moveRect(start, dx, dy, size)
      : resizeRect(start, target, dx, dy, size, ratio, minSize);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (gestureRef.current || !event.isPrimary || event.button !== 0) return;
    const metrics = measure();
    if (!metrics) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gestureRef.current = {
      pointerId: event.pointerId,
      target: targetOf(event.target),
      start: crop,
      originX: event.clientX,
      originY: event.clientY,
      ...metrics,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current;
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const next = transform(
      gesture.target,
      gesture.start,
      (event.clientX - gesture.originX) * gesture.scaleX,
      (event.clientY - gesture.originY) * gesture.scaleY,
      gesture.minSize,
    );
    if (!sameRect(next, crop)) onChange(next);
  }

  function endGesture(event: PointerEvent<HTMLDivElement>) {
    if (gestureRef.current?.pointerId !== event.pointerId) return;
    gestureRef.current = null;
    announce(describeCrop(crop));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const key = ARROW_KEYS.find((candidate) => candidate === event.key);
    if (!key || gestureRef.current) return;
    event.preventDefault();
    const metrics = measure();
    if (!metrics) return;
    const target = targetOf(event.target);
    const step = Math.max(1, Math.round(metrics.scaleX)) * (event.shiftKey ? 10 : 1);
    const { dx, dy } = arrowDelta(key, step, target, ratio);
    const next = transform(target, crop, dx, dy, metrics.minSize);
    if (sameRect(next, crop)) {
      const message = clampMessage(target, key);
      if (message) announce(message);
      return;
    }
    onChange(next);
    announce(describeCrop(next));
  }

  const placement = {
    left: `${(crop.x / size.width) * 100}%`,
    top: `${(crop.y / size.height) * 100}%`,
    width: `${(crop.width / size.width) * 100}%`,
    height: `${(crop.height / size.height) * 100}%`,
  };

  return (
    <div className="grid size-full place-items-center [container-type:size]">
      <div
        ref={frameRef}
        className="relative select-none"
        style={{
          aspectRatio: `${size.width} / ${size.height}`,
          width: `min(100cqw, calc(100cqh * ${size.width / size.height}))`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL; next/image adds nothing here */}
        <img
          src={imageUrl}
          alt={`Photo being cropped: ${imageName}`}
          draggable={false}
          className="absolute inset-0 size-full"
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute shadow-[0_0_0_9999px_rgb(0_0_0/0.55)]" style={placement} />
        </div>
        <div
          ref={boxRef}
          role="group"
          aria-label="Crop selection"
          aria-describedby={hintId}
          tabIndex={0}
          className="crop-box absolute"
          style={placement}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
          onLostPointerCapture={endGesture}
          onKeyDown={handleKeyDown}
        >
          {HANDLES.map(({ handle, label }) => (
            <button key={handle} type="button" data-handle={handle} aria-label={label} className="crop-handle" />
          ))}
        </div>
      </div>
      <p id={hintId} className="sr-only">
        Drag to move the crop, or drag a corner or edge to resize it. With the keyboard, arrow keys move the
        crop or the focused handle; hold Shift for larger steps.
      </p>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
