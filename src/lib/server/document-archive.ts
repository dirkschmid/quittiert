import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { STORAGE_PATHS } from "./storage-root";

/**
 * Revisionssichere Ablage versendeter Dokumente (GoBD Rz. 100 ff.: Unveränderbarkeit, Lesbarmachung).
 * Dateien werden nie überschrieben; die Integrität wird beim Abruf per SHA-256 geprüft.
 */
const ROOT = STORAGE_PATHS.archive;

export const sha256 = (buf: Uint8Array | string) => createHash("sha256").update(buf).digest("hex");

export async function writeArchiveFile(year: number, baseName: string, ext: "pdf" | "xml", data: Uint8Array | string) {
  const safe = baseName.replace(/[^\w.-]+/g, "_");
  const hash = sha256(data);
  let rel = path.posix.join(String(year), `${safe}.${ext}`);
  await mkdir(path.dirname(resolveSafe(rel)), { recursive: true });
  const exists = await stat(resolveSafe(rel)).then(() => true, () => false);
  if (exists) {
    // Identischer Inhalt → wiederverwenden; abweichender Inhalt → nie überschreiben, eigene Datei
    if (sha256(await readFile(resolveSafe(rel))) === hash) return { rel, sha256: hash };
    rel = path.posix.join(String(year), `${safe}-${hash.slice(0, 12)}.${ext}`);
  }
  await writeFile(resolveSafe(rel), data, { flag: "wx" });
  return { rel, sha256: hash };
}

/** Liest eine archivierte Datei und prüft ihre Integrität. */
export async function readArchiveFile(rel: string, expectedSha256: string) {
  const data = await readFile(resolveSafe(rel));
  const actual = sha256(data);
  if (actual !== expectedSha256) throw new IntegrityError(rel, expectedSha256, actual);
  return data;
}

export class IntegrityError extends Error {
  constructor(public file: string, public expected: string, public actual: string) {
    super(`Integritätsprüfung fehlgeschlagen für ${file}`);
  }
}

function resolveSafe(rel: string) {
  const abs = path.resolve(/* turbopackIgnore: true */ ROOT, rel);
  if (!abs.startsWith(ROOT + path.sep)) throw new Error("Ungültiger Archivpfad");
  return abs;
}
