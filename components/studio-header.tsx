"use client";

type StudioHeaderProps = {
  source: { name: string; url: string; width: number; height: number } | null;
  pending: { name: string; url: string | null } | null;
  onReplace: () => void;
};

export function StudioHeader({ source, pending, onReplace }: StudioHeaderProps) {
  const shown = pending ?? source;
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-hairline bg-panel px-5">
      <h1 className="text-[15px] font-semibold tracking-tight text-ink">Headshot Studio</h1>
      {shown ? (
        <div className="flex min-w-0 items-center gap-3">
          <div className="size-9 shrink-0 overflow-hidden rounded-md bg-raised">
            {shown.url && (
              // eslint-disable-next-line @next/next/no-img-element -- local blob URL thumbnail
              <img src={shown.url} alt="" className="size-full object-cover" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] text-ink">{shown.name}</p>
            <p className="truncate text-xs text-ink-subtle" role={pending ? "status" : undefined}>
              {pending || !source ? (
                "Loading…"
              ) : (
                <>
                  <span className="font-mono tabular-nums">
                    {source.width} × {source.height} px
                  </span>{" "}
                  · drop a photo anywhere to replace
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onReplace}
            className="h-9 shrink-0 rounded-lg border border-control px-3 text-[13px] text-ink transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber any-pointer-coarse:h-11"
          >
            Replace photo
          </button>
        </div>
      ) : (
        <p className="text-xs text-ink-subtle">Processed on this device. Nothing is uploaded.</p>
      )}
    </header>
  );
}
