"use client";

import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { CropControls } from "@/components/crop-controls";
import { CropEditor } from "@/components/crop-editor";
import { UploadDropzone } from "@/components/upload-dropzone";
import { sameRect, suggestCrop, type Rect } from "@/lib/crop-geometry";
import {
  ACCEPTED_TYPES,
  checkImageFile,
  downloadBlob,
  exportCrop,
  exportFileName,
  type ExportType,
  type ImageKind,
} from "@/lib/image-file";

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
type Pending = { name: string; url: string };
type Toast = { id: number; tone: "success" | "error"; message: string };

export function HeadshotStudio() {
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [format, setFormat] = useState<ExportType>("image/jpeg");
  const [pending, setPending] = useState<Pending | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const loadSeq = useRef(0);
  const ownedUrls = useRef(new Set<string>());

  useEffect(() => {
    const urls = ownedUrls.current;
    const sequence = loadSeq;
    return () => {
      sequence.current += 1;
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.tone === "error" ? 8000 : 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function release(url: string) {
    URL.revokeObjectURL(url);
    ownedUrls.current.delete(url);
  }

  async function loadFiles(files: File[]) {
    if (files.length === 0) return;
    const id = ++loadSeq.current;
    const isCurrent = () => id === loadSeq.current;
    setPending(null);
    setUploadError(null);
    if (files.length > 1) {
      setUploadError("Choose one image at a time.");
      return;
    }
    const [file] = files;

    let checked: Awaited<ReturnType<typeof checkImageFile>>;
    try {
      checked = await checkImageFile(file);
    } catch {
      checked = { error: `${file.name} couldn't be read. Try choosing it again.` };
    }
    if (!isCurrent()) return;
    if ("error" in checked) {
      setUploadError(checked.error);
      return;
    }

    const url = URL.createObjectURL(file);
    ownedUrls.current.add(url);
    setPending({ name: file.name, url });
    const element = new Image();
    element.src = url;
    try {
      await element.decode();
    } catch {
      release(url);
      if (isCurrent()) {
        setPending(null);
        setUploadError(`${file.name} couldn't be decoded. It may be damaged or incomplete.`);
      }
      return;
    }
    if (!isCurrent()) {
      release(url);
      return;
    }

    for (const owned of ownedUrls.current) if (owned !== url) release(owned);
    const size = { width: element.naturalWidth, height: element.naturalHeight };
    const suggestion = suggestCrop(size, SUGGESTED_RATIO);
    setImage({ url, element, name: file.name, kind: checked.kind, ...size, suggestion });
    setCrop(suggestion);
    setFormat(checked.kind === "jpeg" ? "image/jpeg" : "image/png");
    setPending(null);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    void loadFiles(Array.from(event.dataTransfer.files));
  }

  async function handleExport() {
    if (!image || !crop || exporting || pending) return;
    const snapshot = { image, crop, format };
    setExporting(true);
    try {
      const blob = await exportCrop(snapshot.image.element, snapshot.crop, snapshot.format);
      const fileName = exportFileName(snapshot.image.name, snapshot.crop, snapshot.format);
      downloadBlob(blob, fileName);
      setToast({ id: Date.now(), tone: "success", message: `Exported ${fileName}` });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Export failed. Please try again.";
      setToast({ id: Date.now(), tone: "error", message });
    } finally {
      setExporting(false);
    }
  }

  const openPicker = () => inputRef.current?.click();

  return (
    <div
      className="flex min-h-dvh flex-col bg-neutral-950 text-neutral-100 lg:h-dvh"
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
    >
      <header className="flex items-center justify-between gap-4 border-b border-neutral-800 px-6 py-3">
        <h1 className="text-sm font-semibold tracking-tight">Headshot Studio</h1>
        <p className="text-xs text-neutral-400">Runs in your browser. Your photo is never uploaded.</p>
      </header>

      {image && crop ? (
        <main className="grid flex-1 grid-rows-[62dvh_auto] lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-1">
          <section aria-label="Crop editor" className="min-h-0 p-6">
            <CropEditor
              key={image.url}
              imageUrl={image.url}
              imageName={image.name}
              size={image}
              crop={crop}
              ratio={null}
              onChange={setCrop}
            />
          </section>
          <aside className="border-t border-neutral-800 lg:overflow-y-auto lg:border-t-0 lg:border-l">
            <CropControls
              source={image}
              pending={pending}
              uploadError={uploadError}
              crop={crop}
              format={format}
              canReset={!sameRect(crop, image.suggestion)}
              exporting={exporting}
              onReplace={openPicker}
              onReset={() => setCrop(image.suggestion)}
              onFormatChange={setFormat}
              onExport={handleExport}
            />
          </aside>
        </main>
      ) : (
        <main className="grid flex-1 place-items-center p-6">
          <UploadDropzone pending={pending} error={uploadError} onBrowse={openPicker} />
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

      <div className="pointer-events-none fixed inset-x-0 bottom-6 flex flex-col items-center px-6">
        <div role="status">
          {toast?.tone === "success" && (
            <p key={toast.id} className="rounded-lg bg-neutral-100 px-4 py-2 text-sm text-neutral-900 shadow-lg">
              {toast.message}
            </p>
          )}
        </div>
        <div role="alert">
          {toast?.tone === "error" && (
            <p key={toast.id} className="rounded-lg bg-red-500 px-4 py-2 text-sm text-white shadow-lg">
              {toast.message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
