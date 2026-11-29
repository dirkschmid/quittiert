import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { detectEInvoiceSyntax } from "@/lib/einvoice";
import { STORAGE_PATHS } from "./storage-root";

/**
 * Ablage der Original-Belege (GoBD: unverändert aufbewahren, Integrität per SHA-256 prüfbar).
 * Bewusst NICHT unter /public: Belege sind vertraulich, und Next.js liefert zur Laufzeit
 * hinzugefügte public-Dateien im Produktivbetrieb nicht aus. Auslieferung über /api/belege/[id]/datei bzw. /api/files/receipts/….
 */

export const MAX_RECEIPT_BYTES = 15 * 1024 * 1024;
const ROOT = STORAGE_PATHS.receipts;

export type AllowedMime = "application/pdf" | "image/png" | "image/jpeg" | "image/webp" | "application/xml";
const EXT: Record<AllowedMime, string> = { "application/pdf": ".pdf", "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "application/xml": ".xml" };

/** Dateityp anhand der Magic Bytes – der vom Browser gemeldete MIME-Typ ist nicht vertrauenswürdig. */
export function sniffMime(buf: Uint8Array): AllowedMime | null {
  const b = (i: number) => buf[i];
  if (b(0) === 0x25 && b(1) === 0x50 && b(2) === 0x44 && b(3) === 0x46) return "application/pdf"; // %PDF
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return "image/png";
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return "image/jpeg";
  if (b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 && b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50) return "image/webp";
  // XML nur als E-Rechnung (UBL oder CII) – andere XML-Dateien sind keine Belege
  const head = new TextDecoder("utf-8", { fatal: false }).decode(buf.subarray(0, 2048));
  if (/^\uFEFF?\s*</.test(head) && detectEInvoiceSyntax(head)) return "application/xml";
  return null;
}

export const sha256 = (buf: Uint8Array) => createHash("sha256").update(buf).digest("hex");

export async function storeReceiptFile(buf: Uint8Array, mime: AllowedMime) {
  const now = new Date();
  const rel = path.posix.join(String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, "0"), `${randomUUID()}${EXT[mime]}`);
  const abs = resolveSafe(rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, buf, { flag: "wx" }); // niemals überschreiben
  return rel;
}

export const readReceiptFile = (rel: string) => readFile(resolveSafe(rel));

export async function deleteReceiptFile(rel: string) {
  if (rel) await unlink(resolveSafe(rel)).catch(() => {});
}

/** Verhindert Path Traversal: Ergebnis muss innerhalb von storage/uploads/receipts liegen. */
function resolveSafe(rel: string) {
  const abs = path.resolve(/* turbopackIgnore: true */ ROOT, rel);
  if (!abs.startsWith(ROOT + path.sep)) throw new Error("Ungültiger Dateipfad");
  return abs;
}
