import type { Rect } from "@/lib/crop-geometry";
import type { ExportType } from "@/lib/image-file";

const LOW_RESOLUTION_SIDE = 600;

type CropPreviewProps = {
  source: { url: string; width: number; height: number };
  crop: Rect;
  format: ExportType;
};

export function CropPreview({ source, crop, format }: CropPreviewProps) {
  const keepsAlpha = format === "image/png";
  const lowResolution = Math.min(crop.width, crop.height) < LOW_RESOLUTION_SIDE;

  return (
    <section aria-label="Output preview" className="flex min-h-0 flex-col gap-2 md:max-lg:row-span-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Live preview</h2>
        {lowResolution && <p className="text-xs text-amber">Low resolution · &lt;{LOW_RESOLUTION_SIDE} px</p>}
      </div>
      <div className="grid h-[clamp(10rem,30dvh,16rem)] place-items-center rounded-lg bg-stage p-2 @container-size ring-1 ring-hairline ring-inset md:h-auto md:flex-1">
        <div
          className={`relative overflow-hidden @container-size ring-1 ring-white/15 ${keepsAlpha ? "checkerboard" : "bg-white"}`}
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
              // Offset against the crop window to avoid rounding the scaled image size in WebKit.
              transform: `translate(${(-crop.x / crop.width) * 100}cqw, ${(-crop.y / crop.height) * 100}cqh)`,
            }}
          />
        </div>
      </div>
      <p className="text-center font-mono text-[13px] leading-5 tabular-nums">
        {crop.width} × {crop.height} px <span className="text-ink-muted">· {keepsAlpha ? "PNG" : "JPEG"}</span>
      </p>
    </section>
  );
}
