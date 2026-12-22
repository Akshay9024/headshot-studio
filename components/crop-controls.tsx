"use client";

import type { ReactNode } from "react";
import { CropPreview } from "@/components/crop-preview";
import type { Rect } from "@/lib/crop-geometry";
import type { ExportType } from "@/lib/image-file";

export type AspectId = "4:5" | "3:4" | "1:1" | "free";
export const ASPECT_RATIOS: Record<AspectId, number | null> = { "4:5": 4 / 5, "3:4": 3 / 4, "1:1": 1, free: null };

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber";

type CropControlsProps = {
  source: { url: string; width: number; height: number };
  crop: Rect;
  aspect: AspectId;
  format: ExportType;
  isSuggested: boolean;
  exporting: boolean;
  pendingName: string | null;
  exportStatus: string;
  exportError: ReactNode;
  onAspectChange: (aspect: AspectId) => void;
  onFormatChange: (format: ExportType) => void;
  onReset: () => void;
  onExport: () => void;
};

function RatioGlyph({ ratio }: { ratio: number | null }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-4 rounded-[2px] border-[1.5px] border-current ${ratio === null ? "border-dashed" : ""}`}
      style={{ width: `${16 * (ratio ?? 1)}px` }}
    />
  );
}

function Segmented<T extends string>(props: {
  legend: string;
  hint?: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string; glyph?: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 w-full text-sm font-medium">
        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
          {props.legend}
          {props.hint && <span className="text-xs font-normal text-ink-muted">{props.hint}</span>}
        </span>
      </legend>
      <div className="flex gap-0.5 rounded-lg border border-control bg-stage p-0.5">
        {props.options.map((option) => (
          <label
            key={option.value}
            className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md text-[13px] font-medium text-ink-muted transition-colors hover:bg-raised hover:text-ink has-checked:bg-amber/10 has-checked:text-amber has-checked:ring-1 has-checked:ring-amber/70 has-checked:ring-inset has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-amber any-pointer-coarse:h-11"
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

  return (
    <div className="flex flex-col gap-5 p-5 *:min-w-0 md:grid md:max-lg:grid-cols-2 md:max-lg:gap-x-7 lg:h-full lg:grid-rows-[minmax(10rem,1fr)_repeat(4,auto)] lg:gap-[clamp(0.75rem,5dvh-1.375rem,1.5rem)] lg:py-4">
      <CropPreview source={source} crop={crop} format={format} />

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

      <Segmented
        legend="Format"
        hint={format === "image/png" ? "Keeps transparency" : "Transparency becomes white"}
        name="format"
        value={format}
        onChange={props.onFormatChange}
        options={[
          { value: "image/jpeg", label: "JPEG" },
          { value: "image/png", label: "PNG" },
        ]}
      />

      <section aria-labelledby="suggestion-heading" className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="suggestion-heading" className="text-sm font-medium">
            AI suggestion
          </h2>
          <p className={`text-xs font-medium ${isSuggested ? "text-amber" : "text-ink-muted"}`}>{isSuggested ? "Applied" : "Edited"}</p>
        </div>
        <p className="text-[13px] leading-[18px] text-ink-muted">
          No face detection: a fixed 4:5 crop from the image size, centred near the top.
        </p>
        <button
          type="button"
          onClick={props.onReset}
          disabled={isSuggested}
          className={`mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-control text-[13px] font-medium transition-colors enabled:hover:bg-raised disabled:cursor-not-allowed disabled:border-hairline disabled:text-ink-subtle any-pointer-coarse:h-11 ${focusRing}`}
        >
          <svg aria-hidden width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3v5h5M3 8a7 7 0 1 1 .8 6" />
          </svg>
          Reset to AI Suggestion
        </button>
      </section>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={props.onExport}
          disabled={exporting || pendingName !== null}
          aria-busy={exporting}
          aria-describedby={pendingName ? "export-status" : undefined}
          className={`inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-paper text-[15px] font-semibold text-stage transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-raised disabled:text-ink-subtle ${focusRing}`}
        >
          <svg aria-hidden width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 2v11m-4-4 4 4 4-4M3 13v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3" />
          </svg>
          {exporting ? "Exporting…" : "Export cropped image"}
        </button>
        <div className="grid h-8 place-items-center text-center text-xs">
          <p
            id="export-status"
            role="status"
            className="col-start-1 row-start-1 line-clamp-2 whitespace-pre-line wrap-anywhere"
            title={props.exportStatus}
          >
            {props.exportStatus}
          </p>
          {!props.exportStatus && <p className="col-start-1 row-start-1 text-ink-muted">Processed on this device</p>}
        </div>
        {props.exportError}
      </div>
    </div>
  );
}
