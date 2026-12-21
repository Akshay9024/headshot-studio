import type { Rect } from "./crop-geometry";

export type ImageKind = "jpeg" | "png" | "webp";
export type ExportType = "image/jpeg" | "image/png";

export const ACCEPTED_TYPES = "image/jpeg,image/png,image/webp";
export const MAX_BYTES = 10_000_000;
const JPEG_QUALITY = 0.92;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Identifies the format from the file's leading bytes; the reported MIME type can be empty or wrong. */
async function detectKind(file: Blob): Promise<ImageKind | null> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (PNG_SIGNATURE.every((value, index) => bytes[index] === value)) return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

export async function checkImageFile(file: File): Promise<{ kind: ImageKind } | { error: string }> {
  if (file.size > MAX_BYTES) {
    // One decimal would show a file just over the limit as "10.0 MB", so near the limit report exact bytes.
    const size =
      file.size < 10_050_000 ? `${file.size.toLocaleString("en-US")} bytes` : `${(file.size / 1_000_000).toFixed(1)} MB`;
    return { error: `${file.name} is ${size}. The limit is 10 MB (10,000,000 bytes).` };
  }
  const kind = await detectKind(file);
  return kind ? { kind } : { error: `${file.name} isn't a JPEG, PNG or WebP image.` };
}

/** Copies the crop 1:1 from the full-resolution image; JPEG gets a white matte under any transparency. */
export async function exportCrop(source: HTMLImageElement, crop: Rect, type: ExportType): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = crop.width;
  canvas.height = crop.height;
  try {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This crop is too large for your browser to export. Try a smaller crop.");
    if (type === "image/jpeg") {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, crop.width, crop.height);
    }
    context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Your browser couldn't encode the image. Try a smaller crop."))),
        type,
        JPEG_QUALITY,
      ),
    );
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export function exportFileName(sourceName: string, crop: Rect, type: ExportType): string {
  const base = sourceName.replace(/\.[^.]+$/, "") || "photo";
  return `${base}-headshot-${crop.width}x${crop.height}.${type === "image/png" ? "png" : "jpg"}`;
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // Revoking immediately can cancel the download in some browsers; FileSaver.js waits 40 s.
  window.setTimeout(() => URL.revokeObjectURL(url), 40_000);
}
