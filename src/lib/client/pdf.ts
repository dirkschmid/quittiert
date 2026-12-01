"use client";

import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";
import { type Box, findPaper, flattenLight, ocrSize, type Paper, scaleBox, toGray, whitenOutside } from "@/lib/receipt-image";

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

/** Foto: wo liegt der Zettel? Gesucht wird auf einem Vorschaubild mit höchstens 400 px Kantenlänge. */
function locatePaper(bitmap: ImageBitmap): { crop: Box; paper: Paper | null; factor: number } {
  const factor = Math.max(bitmap.width, bitmap.height) / 400;
  const w = Math.max(1, Math.round(bitmap.width / factor));
  const h = Math.max(1, Math.round(bitmap.height / factor));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  const paper = findPaper(toGray(ctx.getImageData(0, 0, w, h).data, w, h), w, h);
  const real = bitmap.width / w;
  const crop = paper ? scaleBox(paper.box, real, bitmap.width, bitmap.height) : { x: 0, y: 0, w: bitmap.width, h: bitmap.height };
  return { crop, paper, factor: real };
}

/**
 * Foto eines Belegs für die Texterkennung: Zettel ausschneiden, Tisch daneben weiß, Schatten ausgleichen und auf eine
 * gut lesbare Breite bringen (siehe receipt-image.ts). Das Original bleibt unverändert gespeichert.
 */
async function photoForOcr(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { crop, paper, factor } = locatePaper(bitmap);
    const size = ocrSize(crop.w, crop.h);
    const canvas = document.createElement("canvas");
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size.w, size.h);
    ctx.drawImage(bitmap, crop.x, crop.y, crop.w, crop.h, 0, 0, size.w, size.h);
    const img = ctx.getImageData(0, 0, size.w, size.h);
    const gray = flattenLight(toGray(img.data, size.w, size.h), size.w, size.h);
    if (paper) whitenOutside(gray, size.w, size.h, crop, factor, paper);
    for (let i = 0, j = 0; i < gray.length; i++, j += 4) img.data[j] = img.data[j + 1] = img.data[j + 2] = gray[i];
    ctx.putImageData(img, 0, 0);
    return canvas;
  } finally {
    bitmap.close();
  }
}

/** Vorschaubild eines Fotos: nur der Zettel, ohne Tisch drumherum */
async function photoThumbnail(file: File, targetWidth: number) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { crop } = locatePaper(bitmap);
    const scale = Math.min(1, targetWidth / crop.w);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(crop.w * scale));
    canvas.height = Math.max(1, Math.round(crop.h * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bitmap.close();
  }
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas leer"))), type, quality));

/** Vorschaubild (JPEG, 240 px breit) für die Belegliste. */
export async function makeThumbnail(file: File): Promise<string | null> {
  try {
    const canvas = file.type === "application/pdf" ? await pdfPageToCanvas(file, 240) : await photoThumbnail(file, 240);
    return canvas.toDataURL("image/jpeg", 0.72);
  } catch {
    return null;
  }
}

/**
 * Bild für die serverseitige OCR: PDFs (Seite 1, ~2000 px breit) und Fotos (JPEG, PNG, WebP), aufbereitet.
 * Digitale PDFs nutzen auf dem Server ohnehin die Textebene. Klappt die Aufbereitung nicht, erkennt der Server das Original.
 */
export async function makeOcrImage(file: File): Promise<Blob | null> {
  try {
    if (file.type === "application/pdf") return toBlob(await pdfPageToCanvas(file, 2000), "image/png");
    if (file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp") return toBlob(await photoForOcr(file), "image/png");
    return null;
  } catch {
    return null;
  }
}
