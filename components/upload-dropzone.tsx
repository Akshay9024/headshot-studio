"use client";

import type { ReactNode } from "react";

type UploadDropzoneProps = {
  draggingFiles: boolean;
  pendingName: string | null;
  error: ReactNode;
  onBrowse: () => void;
};

export function UploadDropzone({ draggingFiles, pendingName, error, onBrowse }: UploadDropzoneProps) {
  return (
    <div className="flex w-full max-w-md min-w-0 flex-col items-center gap-6 text-center">
      <div
        aria-hidden
        className={`relative aspect-[4/5] w-36 rounded-sm border-[1.5px] transition-colors ${
          draggingFiles ? "border-amber bg-amber/10" : "border-control"
        }`}
      >
        <div className="absolute inset-x-3 top-1/3 border-t border-dashed border-control" />
        {draggingFiles && (
          <span className="absolute inset-x-0 bottom-3 text-xs font-medium text-amber">Drop to open</span>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">Frame a headshot from any portrait</h2>
        <p className="text-[13px] leading-relaxed text-ink-muted">
          Drag a photo anywhere onto this window, or choose one. The AI suggestion places a 4:5 crop with the face in
          the upper third, and you can adjust it freely.
        </p>
      </div>
      {pendingName ? (
        <p role="status" className="h-11 max-w-full truncate text-[13px] leading-[2.75rem] text-ink-muted">
          Loading {pendingName}…
        </p>
      ) : (
        <button
          type="button"
          onClick={onBrowse}
          className="h-11 rounded-lg bg-paper px-5 text-sm font-medium text-stage transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
        >
          Choose photo
        </button>
      )}
      <p className="text-xs text-ink-subtle">JPEG, PNG or WebP · up to 10 MB</p>
      {error}
    </div>
  );
}
