"use client";

import type { Rect } from "@/lib/crop-geometry";
import type { ExportType } from "@/lib/image-file";

type CropControlsProps = {
  source: { name: string; url: string; width: number; height: number };
  pending: { name: string; url: string } | null;
  uploadError: string | null;
  crop: Rect;
  format: ExportType;
  canReset: boolean;
  exporting: boolean;
  onReplace: () => void;
  onReset: () => void;
  onFormatChange: (format: ExportType) => void;
  onExport: () => void;
};

const FORMATS: readonly { value: ExportType; label: string; detail: string }[] = [
  { value: "image/jpeg", label: "JPEG", detail: "smaller file" },
  { value: "image/png", label: "PNG", detail: "lossless, keeps transparency" },
];

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400";

export function CropControls(props: CropControlsProps) {
  const { source, pending, uploadError, crop, format, canReset, exporting } = props;
  const shown = pending ?? source;

  return (
    <div className="flex flex-col gap-6 p-6">
      <section aria-label="Photo" className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL thumbnail */}
          <img src={shown.url} alt="" className="size-14 shrink-0 rounded-md object-cover" />
          <div className="min-w-0">
            <p className="truncate text-sm text-neutral-100">{shown.name}</p>
            <p className="text-xs text-neutral-400" role={pending ? "status" : undefined}>
              {pending ? "Loading…" : `${source.width} × ${source.height} px`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={props.onReplace}
          className={`rounded-lg border border-neutral-700 px-3 py-2 text-sm text-neutral-200 hover:bg-neutral-800 ${focusRing}`}
        >
          Replace photo
        </button>
        {uploadError && (
          <p role="alert" className="text-sm text-red-400">
            {uploadError}
          </p>
        )}
      </section>

      <section aria-label="Output" className="flex flex-col gap-1">
        <p className="text-xs uppercase tracking-wide text-neutral-500">Output size</p>
        <p className="text-sm tabular-nums text-neutral-100">
          {crop.width} × {crop.height} px
        </p>
      </section>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xs uppercase tracking-wide text-neutral-500">Format</legend>
        {FORMATS.map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-sm text-neutral-200">
            <input
              type="radio"
              name="format"
              value={option.value}
              checked={format === option.value}
              onChange={() => props.onFormatChange(option.value)}
              className="accent-sky-400"
            />
            {option.label}
            <span className="text-neutral-500">· {option.detail}</span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={props.onReset}
          disabled={!canReset}
          className={`rounded-lg border border-neutral-700 px-3 py-2 text-sm text-neutral-200 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
        >
          Reset to suggestion
        </button>
        <button
          type="button"
          onClick={props.onExport}
          disabled={exporting || pending !== null}
          aria-busy={exporting}
          aria-describedby={pending ? "export-wait" : undefined}
          className={`rounded-lg bg-sky-400 px-3 py-2.5 text-sm font-medium text-neutral-950 hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`}
        >
          {exporting ? "Exporting…" : "Export cropped image"}
        </button>
        {pending && (
          <p id="export-wait" className="text-xs text-neutral-400">
            Export is available once {pending.name} has loaded.
          </p>
        )}
      </div>
    </div>
  );
}
