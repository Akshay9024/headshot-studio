"use client";

import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { ASPECT_RATIOS, CropControls, type AspectId } from "@/components/crop-controls";
import { CropEditor, describeCrop } from "@/components/crop-editor";
import { StudioHeader } from "@/components/studio-header";
import { UploadDropzone } from "@/components/upload-dropzone";
import { fitToAspect, sameRect, suggestCrop, type Rect } from "@/lib/crop-geometry";
import {
  ACCEPTED_TYPES,
  checkImageFile,
  downloadBlob,
  exportCrop,
  exportFileName,
  type ExportType,
  type ImageKind,
} from "@/lib/image-file";

const SUGGESTED_ASPECT: AspectId = "4:5";
const SUGGESTED_RATIO = 4 / 5;

type LoadedImage = {
  url: string;
  element: HTMLImageElement;
  name: string;
  kind: ImageKind;
  width: number;
  height: number;
  suggestion: Rect;
};
type Pending = { name: string; url: string | null };
type ExportResult = { tone: "success" | "error"; message: string };
/** The last crop the user set by hand (or load/Reset), and the mode it was set in. Presets derive from it. */
type Framing = { rect: Rect; aspect: AspectId };

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

function ErrorMessage({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-1 text-left text-[13px] text-danger"
    >
      <p className="min-w-0 flex-1 py-1.5 wrap-anywhere">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="-my-1 min-h-8 shrink-0 rounded px-2 text-xs text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-amber any-pointer-coarse:min-h-11 any-pointer-coarse:min-w-11"
      >
        Dismiss
      </button>
    </div>
  );
}

export function HeadshotStudio() {
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [aspect, setAspect] = useState<AspectId>(SUGGESTED_ASPECT);
  const [format, setFormat] = useState<ExportType>("image/jpeg");
  const [pending, setPending] = useState<Pending | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [exportingFrom, setExportingFrom] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [draggingFiles, setDraggingFiles] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cropBoxRef = useRef<HTMLDivElement>(null);
  const loadSeq = useRef(0);
  const loadedUrl = useRef<string | null>(null);
  const ownedUrls = useRef(new Set<string>());
  const framing = useRef<Framing | null>(null);
  const dragDepth = useRef(0);
  const announceTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const urls = ownedUrls.current;
    const sequence = loadSeq;
    const timer = announceTimer;
    return () => {
      sequence.current += 1;
      window.clearTimeout(timer.current);
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (exportResult?.tone !== "success") return;
    const timer = window.setTimeout(() => setExportResult(null), 6000);
    return () => window.clearTimeout(timer);
  }, [exportResult]);

  /** Debounced so key repeat doesn't flood screen readers; clearing first lets identical messages repeat. `null` only cancels. */
  function announce(text: string | null) {
    window.clearTimeout(announceTimer.current);
    setAnnouncement("");
    if (text) announceTimer.current = window.setTimeout(() => setAnnouncement(text), 300);
  }

  function release(url: string) {
    URL.revokeObjectURL(url);
    ownedUrls.current.delete(url);
  }

  async function loadFiles(files: File[]) {
    if (files.length === 0) return;
    const id = ++loadSeq.current;
    const isCurrent = () => id === loadSeq.current;
    const fail = (message: string) => {
      if (!isCurrent()) return;
      setPending(null);
      setUploadError(message);
    };
    setUploadError(null);
    if (files.length > 1) return fail("Choose one image at a time.");
    const [file] = files;
    setPending({ name: file.name, url: null });

    let checked: Awaited<ReturnType<typeof checkImageFile>>;
    try {
      checked = await checkImageFile(file);
    } catch {
      checked = { error: `${file.name} couldn't be read. Try choosing it again.` };
    }
    if (!isCurrent()) return;
    if ("error" in checked) return fail(checked.error);

    const url = URL.createObjectURL(file);
    ownedUrls.current.add(url);
    setPending({ name: file.name, url });
    const element = new Image();
    element.src = url;
    try {
      await element.decode();
    } catch {
      release(url);
      return fail(`${file.name} couldn't be decoded. It may be damaged or incomplete.`);
    }
    if (!isCurrent()) return release(url);
    const size = { width: element.naturalWidth, height: element.naturalHeight };
    if (!(size.width > 0 && size.height > 0)) {
      release(url);
      return fail(`${file.name} has no usable image dimensions.`);
    }

    for (const owned of ownedUrls.current) if (owned !== url) release(owned);
    const suggestion = suggestCrop(size, SUGGESTED_RATIO);
    framing.current = { rect: suggestion, aspect: SUGGESTED_ASPECT };
    loadedUrl.current = url;
    setImage({ url, element, name: file.name, kind: checked.kind, ...size, suggestion });
    setCrop(suggestion);
    setAspect(SUGGESTED_ASPECT);
    setFormat(checked.kind === "jpeg" ? "image/jpeg" : "image/png");
    setExportResult(null);
    setPending(null);
    announce(`${file.name} loaded. AI suggestion: ${describeCrop(suggestion)}`);
  }

  function handleEdit(next: Rect) {
    setCrop(next);
    framing.current = { rect: next, aspect };
  }

  function handleAspectChange(next: AspectId) {
    if (!image) return;
    setAspect(next);
    const ratio = ASPECT_RATIOS[next];
    const base = framing.current;
    // Free keeps the visible crop and only unlocks it.
    if (ratio === null || !base) return;
    const rect = base.aspect === next ? base.rect : fitToAspect(base.rect, ratio, image);
    setCrop(rect);
    announce(describeCrop(rect));
  }

  function handleReset() {
    if (!image) return;
    framing.current = { rect: image.suggestion, aspect: SUGGESTED_ASPECT };
    setCrop(image.suggestion);
    setAspect(SUGGESTED_ASPECT);
    cropBoxRef.current?.focus({ preventScroll: true });
    announce(`Reset to AI suggestion. ${describeCrop(image.suggestion)}`);
  }

  async function handleExport() {
    if (!image || !crop || pending || exportingFrom === image.url) return;
    const snapshot = { image, crop, format };
    const source = snapshot.image.url;
    setExportingFrom(source);
    setExportResult(null);
    try {
      const blob = await exportCrop(snapshot.image.element, snapshot.crop, snapshot.format);
      const fileName = exportFileName(snapshot.image.name, snapshot.crop, snapshot.format);
      downloadBlob(blob, fileName);
      // An export that finishes after its image was replaced still downloads, but must not overwrite newer feedback.
      if (loadedUrl.current === source) setExportResult({ tone: "success", message: `Download started:\n${fileName}` });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Export failed. Please try again.";
      if (loadedUrl.current === source) setExportResult({ tone: "error", message });
    } finally {
      setExportingFrom((current) => (current === source ? null : current));
    }
  }

  const openPicker = () => inputRef.current?.click();
  const uploadErrorMessage = uploadError && (
    <ErrorMessage message={uploadError} onDismiss={() => setUploadError(null)} />
  );

  return (
    <div
      className="flex min-h-dvh flex-col md:h-dvh"
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        dragDepth.current += 1;
        setDraggingFiles(true);
      }}
      onDragLeave={(event) => {
        if (!hasFiles(event)) return;
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDraggingFiles(false);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = hasFiles(event) ? "copy" : "none";
      }}
      onDrop={(event) => {
        event.preventDefault();
        dragDepth.current = 0;
        setDraggingFiles(false);
        if (hasFiles(event)) void loadFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <StudioHeader source={image} pending={pending} onReplace={openPicker} />

      {image && crop ? (
        <>
          {uploadErrorMessage && <div className="border-b border-hairline bg-panel px-5 py-2">{uploadErrorMessage}</div>}
          <main className="flex min-h-0 flex-1 flex-col has-[.crop-thirds]:select-none lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
            <section aria-label="Crop editor" className="relative min-h-64 flex-1 overflow-clip p-6 max-md:min-h-[max(16rem,60svh)]">
              <CropEditor
                key={image.url}
                imageUrl={image.url}
                imageName={image.name}
                size={image}
                crop={crop}
                ratio={ASPECT_RATIOS[aspect]}
                boxRef={cropBoxRef}
                onEdit={handleEdit}
                onAnnounce={announce}
              />
              {draggingFiles && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-3 grid place-items-center rounded-xl border-2 border-dashed border-amber bg-stage/75"
                >
                  <p className="text-sm font-medium text-amber">Drop to replace photo</p>
                </div>
              )}
            </section>
            <aside
              aria-label="Crop settings"
              className="shrink-0 overflow-y-auto border-t border-hairline bg-panel md:max-lg:max-h-[52dvh] lg:border-t-0 lg:border-l"
            >
              <CropControls
                source={image}
                crop={crop}
                aspect={aspect}
                format={format}
                isSuggested={aspect === SUGGESTED_ASPECT && sameRect(crop, image.suggestion)}
                exporting={exportingFrom === image.url}
                pendingName={pending?.name ?? null}
                exportStatus={
                  pending
                    ? `Export is available once ${pending.name} has loaded.`
                    : exportResult?.tone === "success"
                      ? exportResult.message
                      : ""
                }
                exportError={
                  exportResult?.tone === "error" && (
                    <ErrorMessage message={exportResult.message} onDismiss={() => setExportResult(null)} />
                  )
                }
                onAspectChange={handleAspectChange}
                onFormatChange={setFormat}
                onReset={handleReset}
                onExport={handleExport}
              />
            </aside>
          </main>
        </>
      ) : (
        <main className="grid flex-1 place-items-center p-6">
          <UploadDropzone
            draggingFiles={draggingFiles}
            pendingName={pending?.name ?? null}
            error={uploadErrorMessage}
            onBrowse={openPicker}
          />
        </main>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES}
        tabIndex={-1}
        aria-hidden
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          void loadFiles(files);
        }}
      />
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
