"use client";

import type { ReactNode } from "react";
import type { Rect } from "@/lib/crop-geometry";
import type { ExportType } from "@/lib/image-file";

export type AspectId = "4:5" | "3:4" | "1:1" | "free";
export const ASPECT_RATIOS: Record<AspectId, number | null> = { "4:5": 4 / 5, "3:4": 3 / 4, "1:1": 1, free: null };

const LOW_RESOLUTION_SIDE = 600;
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber";

type CropControlsProps = {
  source: { url: string; width: number; height: number };
  crop: Rect;
  aspect: AspectId;
  format: ExportType;
  isSuggested: boolean;
  exporting: boolean;
  pendingName: string | null;
  exportFeedback: ReactNode;
  onAspectChange: (aspect: AspectId) => void;
  onFormatChange: (format: ExportType) => void;
  onReset: () => void;
  onExport: () => void;
};

function RatioGlyph({ ratio }: { ratio: number | null }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-3.5 rounded-[2px] border-[1.5px] border-current ${ratio === null ? "border-dashed" : ""}`}
      style={{ width: `${14 * (ratio ?? 1)}px` }}
    />
  );
}

function Segmented<T extends string>(props: {
  legend: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string; glyph?: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-xs font-medium text-ink-muted">{props.legend}</legend>
      <div className="flex rounded-lg border border-control p-0.5">
        {props.options.map((option) => (
          <label
            key={option.value}
            className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md text-[13px] text-ink-muted transition-colors hover:text-ink has-checked:bg-raised has-checked:text-amber has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-amber any-pointer-coarse:h-11"
          >
            <input
              type="radio"
              name={props.name}
              value={option.value}
              checked={props.value === option.value}
              onChange={() => props.onChange(option.value)}
              className="sr-only"
            />
            {option.glyph}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function CropControls(props: CropControlsProps) {
  const { source, crop, format, isSuggested, exporting, pendingName } = props;
  const keepsAlpha = format === "image/png";
  const lowResolution = Math.min(crop.width, crop.height) < LOW_RESOLUTION_SIDE;

  return (
    <div className="flex flex-col gap-5 p-5 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:gap-x-6 lg:grid lg:h-full lg:grid-rows-[minmax(8rem,18rem)_repeat(6,auto)] lg:content-start">
      <section aria-label="Output preview" className="flex flex-col gap-2 md:max-lg:row-span-5 lg:row-span-2 lg:grid lg:grid-rows-[subgrid]">
        <div className="grid h-[clamp(8rem,26dvh,15rem)] place-items-center @container-size lg:h-auto">
          <div
            className={`relative overflow-hidden shadow-[0_0_0_1px_var(--color-hairline)] ${keepsAlpha ? "checkerboard" : "bg-white"}`}
            style={{
              aspectRatio: `${crop.width} / ${crop.height}`,
              width: `min(100cqw, calc(100cqh * ${crop.width / crop.height}))`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL preview */}
            <img
              src={source.url}
              alt=""
              draggable={false}
              className="absolute top-0 left-0 max-w-none"
              style={{
                width: `${(source.width / crop.width) * 100}%`,
                height: `${(source.height / crop.height) * 100}%`,
                transform: `translate(${(-crop.x / source.width) * 100}%, ${(-crop.y / source.height) * 100}%)`,
              }}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-center font-mono text-[13px] text-ink tabular-nums">
            {crop.width} × {crop.height} px <span className="text-ink-subtle">· {keepsAlpha ? "PNG" : "JPEG"}</span>
          </p>
          {lowResolution && (
            <p className="text-center text-xs text-ink-muted">
              Under {LOW_RESOLUTION_SIDE} px on the short side; may look soft in print.
            </p>
          )}
        </div>
      </section>

      <Segmented
        legend="Aspect ratio"
        name="aspect"
        value={props.aspect}
        onChange={props.onAspectChange}
        options={(["4:5", "3:4", "1:1", "free"] as const).map((id) => ({
          value: id,
          label: id === "free" ? "Free" : id,
          glyph: <RatioGlyph ratio={ASPECT_RATIOS[id]} />,
        }))}
      />

      <div className="flex flex-col gap-2">
        <Segmented
          legend="Format"
          name="format"
          value={format}
          onChange={props.onFormatChange}
          options={[
            { value: "image/jpeg", label: "JPEG" },
            { value: "image/png", label: "PNG" },
          ]}
        />
        <p className="text-xs text-ink-subtle">
          {keepsAlpha ? "Lossless, keeps transparency." : "Smaller file; transparency becomes white."}
        </p>
      </div>

      <section aria-labelledby="suggestion-heading" className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="suggestion-heading" className="text-xs font-medium text-ink-muted">
            AI suggestion
          </h2>
          <p className={`text-xs ${isSuggested ? "text-amber" : "text-ink-subtle"}`}>{isSuggested ? "Applied" : "Edited"}</p>
        </div>
        <p className="text-xs leading-relaxed text-ink-subtle">
          A fixed rule, not face detection: a centred 4:5 crop, 60% of the photo&apos;s height, with the face
          assumed in the upper third.
        </p>
        <button
          type="button"
          onClick={props.onReset}
          disabled={isSuggested}
          className={`mt-1 h-9 rounded-lg border border-control text-[13px] text-ink transition-colors hover:bg-raised disabled:cursor-not-allowed disabled:border-hairline disabled:text-ink-subtle disabled:hover:bg-transparent any-pointer-coarse:h-11 ${focusRing}`}
        >
          Reset to AI Suggestion
        </button>
      </section>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={props.onExport}
          disabled={exporting || pendingName !== null}
          aria-busy={exporting}
          aria-describedby={pendingName ? "export-wait" : undefined}
          className={`h-11 rounded-lg bg-paper text-sm font-medium text-stage transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-raised disabled:text-ink-subtle ${focusRing}`}
        >
          {exporting ? "Exporting…" : "Export cropped image"}
        </button>
        {pendingName && (
          <p id="export-wait" className="text-xs text-ink-muted">
            Export is available once {pendingName} has loaded.
          </p>
        )}
        {props.exportFeedback}
      </div>
      <p className="text-xs text-ink-subtle">Processed on this device. Nothing is uploaded.</p>
    </div>
  );
}
