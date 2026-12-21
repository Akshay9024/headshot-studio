"use client";

import { useState } from "react";

type UploadDropzoneProps = {
  pending: { name: string; url: string } | null;
  error: string | null;
  onBrowse: () => void;
};

export function UploadDropzone({ pending, error, onBrowse }: UploadDropzoneProps) {
  const [dragOver, setDragOver] = useState(false);

  return (
    <div
      onDragEnter={() => setDragOver(true)}
      onDragLeave={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node && event.currentTarget.contains(next))) setDragOver(false);
      }}
      onDrop={() => setDragOver(false)}
      className={`flex w-full max-w-xl flex-col items-center gap-4 rounded-2xl border-2 border-dashed px-8 py-14 text-center transition-colors ${
        dragOver ? "border-sky-400 bg-sky-400/10" : "border-neutral-700 bg-neutral-900/40"
      }`}
    >
      {pending ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL thumbnail */}
          <img src={pending.url} alt="" className="size-24 rounded-lg object-cover" />
          <p className="text-sm text-neutral-300" role="status">
            Loading {pending.name}…
          </p>
        </>
      ) : (
        <>
          <p className="text-lg font-medium text-neutral-100">
            {dragOver ? "Release to upload" : "Drop a portrait photo here"}
          </p>
          <button
            type="button"
            onClick={onBrowse}
            className="rounded-lg bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            Choose a photo
          </button>
          <p className="text-xs text-neutral-400">JPEG, PNG or WebP · up to 10 MB</p>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
