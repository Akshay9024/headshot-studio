"use client";

import type { ReactNode } from "react";

type UploadDropzoneProps = {
  draggingFiles: boolean;
  pendingName: string | null;
  error: ReactNode;
  onBrowse: () => void;
};

function FramingIllustration() {
  return (
    <svg aria-hidden viewBox="0 0 252 196" className="w-[clamp(11rem,28dvh,17rem)] max-w-full">
      <rect x="6" y="8" width="240" height="180" rx="10" fill="#999997" />
      <path fill="#bcbcb9" d="M6 134 156 8h80q10 0 10 10v58L108 188H16q-10 0-10-10Z" />
      <path fill="#29292b" d="M85 84C74 83 69 68 78 59q-4-20 20-21c13-20 58-10 60 16 15 16-4 45-29 52l-31-2Z" />
      <path fill="#eee7da" d="M108 93v17q-1 9-20 16l49 47 14-44-15-11v-17Z" />
      <path fill="#bdb4a6" d="M108 92v11q8 13 28 17v-18Z" />
      <path fill="#faf3e6" d="M148 54q9 10 7 24l5 10-6 2q-2 23-17 21c-13-2-24-11-27-20-12 2-17-19-4-16l6 4 3-13Z" />
      <path fill="#29292b" d="M154 54q-10-15-28-8c-26-5-44 19-31 40l13 20 2-13c-17-8-8-25 2-13l5 5-1-14q23-2 31-14l10 13Z" />
      <g fill="none" stroke="#29292b" strokeLinecap="round" strokeWidth="1.8">
        <path d="M125 75q5-3 12 0m10-1q3-2 7 0m-27 6 3 1h6m12-1h4m-12 17q5 2 10-1m-44-15 2 4" />
        <path stroke="#666564" d="M92 63q6-14 24-18m-14 15q8-9 18-10m-35 7q1-9 12-12" />
      </g>
      <path fill="#29292b" d="M132 81q2 6 3 0m14-1q2 6 3 0" />
      <circle cx="107" cy="93" r="4" fill="var(--color-amber)" stroke="#29292b" strokeWidth="1.5" />
      <path fill="#353537" d="M39 188q2-42 30-52l35-17 27 27 9-26 35 16q23 11 29 52Z" />
      <path fill="#f4f3ef" d="m100 121 6-10 25 24 5-18 8 8-7 63h-14Z" />
      <path fill="#575759" d="m103 115-22 16 9 9-8 6 33 42h15Zm37 6 22 14-8 5 6 7-23 41h-3Z" />
      <path fill="#101010" fillOpacity=".68" fillRule="evenodd" d="M16 8h220q10 0 10 10v160q0 10-10 10H16Q6 188 6 178V18Q6 8 16 8ZM70 20v140h112V20Z" />
      <g fill="none" stroke="#fff">
        <rect x="70" y="20" width="112" height="140" />
        <path strokeWidth="3.5" d="M69 33V19h14m86 0h14v14M69 147v14h14m86 0h14v-14" />
        <path strokeWidth="3" strokeLinecap="round" d="M121 20h10m-10 140h10M70 85v10m112-10v10" />
      </g>
      <path fill="var(--color-amber)" stroke="#141414" strokeWidth="2" strokeLinejoin="round" d="m176 153 26 12-11 3-5 11Z" />
    </svg>
  );
}

export function UploadDropzone({ draggingFiles, pendingName, error, onBrowse }: UploadDropzoneProps) {
  return (
    <div className="flex w-full max-w-[40rem] min-w-0 flex-col gap-6 text-center md:gap-8">
      <div>
        <h2 className="text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-[clamp(2.25rem,4.8dvh,2.875rem)] sm:leading-tight">
          Frame your headshot
        </h2>
        <p className="mt-2 text-sm text-ink-muted sm:text-base">
          Start with a suggested 4:5 crop, adjust the frame and export.
        </p>
      </div>
      <div
        className={`relative flex min-w-0 flex-col items-center rounded-2xl border-2 border-dashed px-6 py-[clamp(1.5rem,4dvh,3rem)] transition-colors has-focus-visible:border-amber ${
          draggingFiles ? "border-amber bg-amber/10" : "border-control bg-panel has-enabled:hover:border-amber has-enabled:hover:bg-raised"
        }`}
      >
        <FramingIllustration />
        <p className="mt-5 max-w-full truncate text-xl font-medium tracking-tight">
          {draggingFiles ? "Drop to open" : pendingName ? `Loading ${pendingName}…` : "Drop a photo here"}
        </p>
        <p id="photo-formats" className="mt-1.5 text-sm text-ink-muted">
          JPEG, PNG or WebP · Up to 10 MB
        </p>
        <button
          type="button"
          onClick={onBrowse}
          aria-describedby="photo-formats"
          disabled={pendingName !== null}
          className="mt-6 inline-flex h-12 cursor-pointer items-center gap-2 rounded-lg bg-paper px-6 text-[15px] font-semibold text-stage transition-colors after:absolute after:inset-0 after:rounded-2xl hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber disabled:cursor-wait disabled:bg-raised disabled:text-ink-muted"
        >
          <svg aria-hidden width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 13V2m-4 4 4-4 4 4M3 12v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4" />
          </svg>
          Choose photo
        </button>
      </div>
      {error}
    </div>
  );
}
