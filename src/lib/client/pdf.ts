"use client";

import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";

/** pdf.js im Browser – lazy geladen, Worker als statische Datei aus /public. */
let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

export function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((m) => {
      m.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return m;
    });
  }
  return pdfjsPromise;
}

export async function openPdf(source: string | ArrayBuffer): Promise<PDFDocumentProxy> {
  const pdfjs = await loadPdfjs();
  return pdfjs.getDocument(typeof source === "string" ? { url: source } : { data: new Uint8Array(source) }).promise;
}

/**
 * Startet das Rendern einer Seite und gibt den RenderTask SOFORT zurück,
 * damit der Aufrufer ihn abbrechen kann, bevor ein neuer Auftrag dasselbe Canvas nutzt.
 */
export function startPageRender(page: PDFPageProxy, canvas: HTMLCanvasElement, scale: number, rotation = 0): RenderTask {
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const viewport = page.getViewport({ scale: scale * dpr, rotation: (page.rotate + rotation) % 360 });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
  canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
  return page.render({ canvas, viewport });
}

async function pdfPageToCanvas(file: File, targetWidth: number) {
  const pdf = await openPdf(await file.arrayBuffer());
  const page = await pdf.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: targetWidth / base.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, viewport }).promise;
  await pdf.loadingTask.destroy();
  return canvas;
}

async function imageToCanvas(file: File, targetWidth: number) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, targetWidth / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas leer"))), type, quality));

/** Vorschaubild (JPEG, 240 px breit) für die Belegliste. */
export async function makeThumbnail(file: File): Promise<string | null> {
  try {
    const canvas = file.type === "application/pdf" ? await pdfPageToCanvas(file, 240) : await imageToCanvas(file, 240);
    return canvas.toDataURL("image/jpeg", 0.72);
  } catch {
    return null;
  }
}

/**
 * Bild für die serverseitige OCR: PDFs (Seite 1, ~2000 px breit) und WebP.
 * PNG/JPEG werden direkt auf dem Server erkannt; digitale PDFs nutzen ohnehin die Textebene.
 */
export async function makeOcrImage(file: File): Promise<Blob | null> {
  try {
    if (file.type === "application/pdf") return toBlob(await pdfPageToCanvas(file, 2000), "image/png");
    if (file.type === "image/webp") return toBlob(await imageToCanvas(file, 2400), "image/png");
    return null;
  } catch {
    return null;
  }
}
