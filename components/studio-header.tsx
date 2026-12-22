"use client";

import { useState } from "react";

type StudioHeaderProps = {
  source: { name: string; url: string; width: number; height: number } | null;
  pending: { name: string; url: string | null } | null;
  onReplace: () => void;
};

/** Stays invisible until loaded, so a file that fails to decode never shows a broken-image icon. */
function Thumbnail({ url }: { url: string }) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- local blob URL thumbnail
    <img
      src={url}
      alt=""
      onLoad={() => setLoadedUrl(url)}
      className={`size-full object-cover ${loadedUrl === url ? "" : "invisible"}`}
    />
  );
}

export function StudioHeader({ source, pending, onReplace }: StudioHeaderProps) {
  const shown = pending ?? source;
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-hairline bg-panel px-4 sm:gap-5 sm:px-6">
      <h1 className="flex shrink-0 items-center gap-2.5 text-[17px] leading-6 font-semibold tracking-tight whitespace-nowrap">
        <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path stroke="var(--color-amber)" d="M2 8V3a1 1 0 0 1 1-1h5m8 0h5a1 1 0 0 1 1 1v5M2 16v5a1 1 0 0 0 1 1h5m8 0h5a1 1 0 0 0 1-1v-5" />
          <circle cx="12" cy="9" r="3.25" fill="currentColor" />
          <path fill="currentColor" d="M5.5 18a6.6 5 0 0 1 13 0Z" />
        </svg>
        <span className={shown ? "max-sm:sr-only" : ""}>Headshot Studio</span>
      </h1>
      {shown ? (
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:border-l sm:border-hairline sm:pl-5">
          <div className="size-9 shrink-0 overflow-hidden rounded-md bg-raised max-[400px]:hidden">
            {shown.url && <Thumbnail url={shown.url} />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium" title={shown.name}>
              {shown.name}
            </p>
            <p className="truncate font-mono text-xs text-ink-muted tabular-nums" role={pending ? "status" : undefined}>
              {pending || !source ? "Loading…" : `${source.width} × ${source.height} px`}
            </p>
          </div>
          <p className="hidden shrink-0 text-[13px] text-ink-muted lg:block">Drop anywhere to replace</p>
          <button
            type="button"
            onClick={onReplace}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-control px-3 text-[13px] font-medium transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber any-pointer-coarse:h-11"
          >
            <svg aria-hidden width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h14l-4-4m4 12H3l4 4" />
            </svg>
            Replace photo
          </button>
        </div>
      ) : (
        <p className="ml-auto flex items-center gap-2 text-right text-xs text-ink-muted sm:text-[13px]">
          <svg aria-hidden className="shrink-0" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="4" y="8" width="12" height="10" rx="2" />
            <path d="M6.5 8V5.5a3.5 3.5 0 0 1 7 0V8M10 12v2" />
          </svg>
          <span className="max-sm:hidden">Your photo stays on this device</span>
          <span className="sm:hidden">On-device only</span>
        </p>
      )}
    </header>
  );
}
