"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, RefObject } from "react";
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

const HANDLES: readonly Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const EDGE_LABELS: Partial<Record<Handle, string>> = { n: "Top edge", e: "Right edge", s: "Bottom edge", w: "Left edge" };
const ARROW_KEYS: readonly ArrowKey[] = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const SIDE_NAMES: Record<ArrowKey, string> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "top", ArrowDown: "bottom" };

type Target = Handle | "move";
type Gesture = {
  pointerId: number;
  target: Target;
  start: Rect;
  /** Last rect sent to onEdit; the `crop` prop can lag a render behind during fast moves. */
  latest: Rect;
  originX: number;
  originY: number;
  scaleX: number;
  scaleY: number;
  minSize: number;
};

type Metrics = { scaleX: number; scaleY: number; minSize: number };

type CropEditorProps = {
  imageUrl: string;
  imageName: string;
  size: Size;
  crop: Rect;
  ratio: number | null;
  boxRef: RefObject<HTMLDivElement | null>;
  onEdit: (crop: Rect) => void;
  /** `null` cancels any pending announcement. */
  onAnnounce: (text: string | null) => void;
};

export const describeCrop = (crop: Rect) =>
  `${crop.width} by ${crop.height} pixels, ${crop.x} from left, ${crop.y} from top`;

function targetOf(element: EventTarget | null): Target {
  const value = element instanceof HTMLElement ? element.dataset.handle : undefined;
  return HANDLES.find((handle) => handle === value) ?? "move";
}

function clampMessage(target: Target, key: ArrowKey): string {
  if (target === "move") return `At the ${SIDE_NAMES[key]} edge of the image`;
  const { dx: kx, dy: ky } = arrowDelta(key, 1, "move", null);
  const [sx, sy] = handleDirection(target);
  return kx * sx + ky * sy > 0 ? "At the edge of the image" : "Minimum size reached";
}

/**
 * Edge handles are sliders. Top and bottom values count up from the image's bottom so that,
 * as the slider pattern expects, Up/Right increase the value and also move the edge up.
 */
function sliderValue(handle: Handle, rect: Rect, size: Size): number {
  if (handle === "e") return rect.x + rect.width;
  if (handle === "w") return rect.x;
  if (handle === "n") return size.height - rect.y;
  return size.height - (rect.y + rect.height);
}

/** A delta larger than any reachable edge travel, so the geometry clamps it to the true limit. */
const farDistance = (size: Size) => 2 * Math.max(size.width, size.height);

function edgeSlider(handle: Handle, crop: Rect, size: Size, ratio: number | null, minSize: number) {
  const [sx, sy] = handleDirection(handle);
  const far = farDistance(size);
  const grown = sliderValue(handle, resizeRect(crop, handle, sx * far, sy * far, size, ratio, minSize), size);
  const shrunk = sliderValue(handle, resizeRect(crop, handle, -sx * far, -sy * far, size, ratio, minSize), size);
  const bottom = crop.y + crop.height;
  const where =
    handle === "e" ? `Right edge at ${crop.x + crop.width} px`
    : handle === "w" ? `Left edge at ${crop.x} px`
    : handle === "n" ? `Top edge at ${crop.y} px from the top`
    : `Bottom edge at ${bottom} px from the top`;
  return {
    value: sliderValue(handle, crop, size),
    min: Math.min(grown, shrunk),
    max: Math.max(grown, shrunk),
    text: `${where}; crop ${crop.width} by ${crop.height} pixels`,
  };
}

/** Maps slider keys to the spatial arrow they mean for this edge, with a step multiplier. */
function sliderKey(handle: Handle, key: string, shift: boolean): { arrow: ArrowKey; multiplier: number } | null {
  const horizontal = handle === "e" || handle === "w";
  const increase: ArrowKey = horizontal ? "ArrowRight" : "ArrowUp";
  const decrease: ArrowKey = horizontal ? "ArrowLeft" : "ArrowDown";
  const base = shift ? 10 : 1;
  if (key === "ArrowRight" || key === "ArrowUp") return { arrow: increase, multiplier: base };
  if (key === "ArrowLeft" || key === "ArrowDown") return { arrow: decrease, multiplier: base };
  if (key === "PageUp") return { arrow: increase, multiplier: 10 };
  if (key === "PageDown") return { arrow: decrease, multiplier: 10 };
  if (key === "End") return { arrow: increase, multiplier: Number.POSITIVE_INFINITY };
  if (key === "Home") return { arrow: decrease, multiplier: Number.POSITIVE_INFINITY };
  return null;
}

export function CropEditor({ imageUrl, imageName, size, crop, ratio, boxRef, onEdit, onAnnounce }: CropEditorProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const [gesturing, setGesturing] = useState(false);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const hintId = useId();
  const valueId = useId();

  useEffect(() => {
    boxRef.current?.focus({ preventScroll: true });
  }, [boxRef]);

  // Scale and minimum size come from the observed frame size, so pointer moves never read layout.
  useEffect(() => {
    const frame = frameRef.current;
    const box = boxRef.current;
    if (!frame || !box) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width === 0 || height === 0) return;
      const scaleX = size.width / width;
      const handleSize = parseFloat(getComputedStyle(box).getPropertyValue("--handle")) || 0;
      setMetrics({ scaleX, scaleY: size.height / height, minSize: 2 * handleSize * scaleX });
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [boxRef, size.width, size.height]);

  function transform(target: Target, start: Rect, dx: number, dy: number, minSize: number): Rect {
    return target === "move"
      ? moveRect(start, dx, dy, size)
      : resizeRect(start, target, dx, dy, size, ratio, minSize);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (gestureRef.current || !event.isPrimary || event.button !== 0 || !metrics) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gestureRef.current = {
      pointerId: event.pointerId,
      target: targetOf(event.target),
      start: crop,
      latest: crop,
      originX: event.clientX,
      originY: event.clientY,
      ...metrics,
    };
    setGesturing(true);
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
    if (sameRect(next, gesture.latest)) return;
    gesture.latest = next;
    onEdit(next);
  }

  function endGesture(event: PointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) return;
    gestureRef.current = null;
    setGesturing(false);
    if (!sameRect(gesture.start, gesture.latest)) onAnnounce(describeCrop(gesture.latest));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (gestureRef.current) return;
    const target = targetOf(event.target);
    const isEdge = target !== "move" && EDGE_LABELS[target] !== undefined;
    const arrow = ARROW_KEYS.find((candidate) => candidate === event.key);
    const mapped =
      target !== "move" && isEdge
        ? sliderKey(target, event.key, event.shiftKey)
        : arrow
          ? { arrow, multiplier: event.shiftKey ? 10 : 1 }
          : null;
    if (!mapped) return;
    event.preventDefault();
    if (!metrics) return;
    const unit = Math.max(1, Math.round(metrics.scaleX));
    const step = Number.isFinite(mapped.multiplier) ? unit * mapped.multiplier : farDistance(size);
    const { dx, dy } = arrowDelta(mapped.arrow, step, target, ratio);
    const next = transform(target, crop, dx, dy, metrics.minSize);
    if (sameRect(next, crop)) {
      onAnnounce(clampMessage(target, mapped.arrow));
      return;
    }
    onEdit(next);
    // Sliders announce their own value text, so only cancel anything stale; the crop body has no value.
    onAnnounce(isEdge ? null : describeCrop(next));
  }

  const placement = {
    left: `${(crop.x / size.width) * 100}%`,
    top: `${(crop.y / size.height) * 100}%`,
    width: `${(crop.width / size.width) * 100}%`,
    height: `${(crop.height / size.height) * 100}%`,
  };

  return (
    <div className="absolute inset-6 grid place-items-center @container-size">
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
          <div className="absolute shadow-[0_0_0_9999px_rgb(0_0_0/0.6)]" style={placement} />
        </div>
        <div
          ref={boxRef}
          role="group"
          aria-label="Crop selection"
          aria-describedby={`${valueId} ${hintId}`}
          tabIndex={0}
          className={`crop-box absolute ${gesturing ? "crop-thirds" : ""}`}
          style={placement}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
          onLostPointerCapture={endGesture}
          onKeyDown={handleKeyDown}
        >
          {HANDLES.map((handle) => {
            const label = EDGE_LABELS[handle];
            if (!label) return <span key={handle} aria-hidden data-handle={handle} className="crop-handle" />;
            const slider = edgeSlider(handle, crop, size, ratio, metrics?.minSize ?? 0);
            return (
              <div
                key={handle}
                role="slider"
                tabIndex={0}
                data-handle={handle}
                aria-label={label}
                aria-orientation={handle === "e" || handle === "w" ? "horizontal" : "vertical"}
                aria-valuemin={slider.min}
                aria-valuemax={slider.max}
                aria-valuenow={slider.value}
                aria-valuetext={slider.text}
                className="crop-handle"
              />
            );
          })}
        </div>
      </div>
      <p id={valueId} className="sr-only">
        Crop {describeCrop(crop)}.
      </p>
      <p id={hintId} className="sr-only">
        Drag to move the crop, or drag a corner or edge to resize it. With the keyboard, arrow keys move the crop;
        Tab to the four edge sliders to resize. Hold Shift for larger steps.
      </p>
    </div>
  );
}
