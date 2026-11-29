import "server-only";
import { copyFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { STORAGE_PATHS } from "./storage-root";
import type { Worker } from "tesseract.js";

/**
 * Texterkennung mit tesseract.js (Deutsch + Englisch) – vollständig offline:
 * Sprachdaten kommen aus @tesseract.js-data/*, nicht vom CDN.
 * Ein Worker wird wiederverwendet (Initialisierung ~0,2 s, Erkennung ~0,5 s pro Beleg).
 */

const LANG_DIR = path.join(/* turbopackIgnore: true */ STORAGE_PATHS.cache, "tesseract");
const globalForOcr = globalThis as unknown as { ocrWorker?: Promise<Worker> };

async function prepareLanguageData() {
  await mkdir(LANG_DIR, { recursive: true });
  for (const lang of ["deu", "eng"]) {
    const target = path.join(/* turbopackIgnore: true */ LANG_DIR, `${lang}.traineddata.gz`);
    const exists = await stat(target).then(() => true, () => false);
    if (!exists) {
      const src = path.join(process.cwd(), "node_modules", "@tesseract.js-data", lang, "4.0.0_best_int", `${lang}.traineddata.gz`);
      await copyFile(src, target);
    }
  }
}

async function getWorker(): Promise<Worker> {
  if (!globalForOcr.ocrWorker) {
    globalForOcr.ocrWorker = (async () => {
      await prepareLanguageData();
      const { createWorker } = await import("tesseract.js");
      return createWorker(["deu", "eng"], 1, { langPath: LANG_DIR, cachePath: LANG_DIR, gzip: true });
    })().catch((e) => {
      globalForOcr.ocrWorker = undefined;
      throw e;
    });
  }
  return globalForOcr.ocrWorker;
}

// Tesseract verarbeitet Aufträge pro Worker nacheinander → einfache Warteschlange
let queue: Promise<unknown> = Promise.resolve();

export function recognizeImage(image: Buffer): Promise<{ text: string; confidence: number }> {
  const job = queue.then(async () => {
    const worker = await getWorker();
    const { data } = await worker.recognize(image);
    return { text: data.text, confidence: data.confidence };
  });
  queue = job.catch(() => {});
  return job;
}
