import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createInflateRaw } from "node:zlib";
import { crc32Finish, crc32Update } from "@/lib/zip";

/**
 * ZIP-Leser für Dateien auf der Platte, Block für Block statt komplett im Speicher. Liest, was quittiert selbst schreibt
 * („stored“), und was entsteht, wenn jemand die Sicherung auf dem Mac oder unter Windows neu packt („deflate“).
 */
export type ZipFileEntry = { name: string; method: number; crc: number; packed: number; size: number; offset: number; date: Date };

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
const damaged = () => new Error("Die ZIP-Datei ist beschädigt oder unvollständig.");

async function readAt(file: string, start: number, length: number): Promise<Buffer> {
  const h = await open(file, "r");
  try {
    const buf = Buffer.alloc(length);
    const { bytesRead } = await h.read(buf, 0, length, start);
    if (bytesRead !== length) throw damaged();
    return buf;
  } finally {
    await h.close();
  }
}

/** Inhaltsverzeichnis lesen. Ordner fehlen in der Liste. */
export async function listZip(file: string, fileSize: number): Promise<ZipFileEntry[]> {
  if (fileSize < 22) throw damaged();
  const tailSize = Math.min(fileSize, 22 + 0xffff);
  const tail = await readAt(file, fileSize - tailSize, tailSize);
  let end = tail.length - 22;
  while (end >= 0 && tail.readUInt32LE(end) !== EOCD) end--;
  if (end < 0) throw damaged();
  const count = tail.readUInt16LE(end + 10);
  const size = tail.readUInt32LE(end + 12);
  const start = tail.readUInt32LE(end + 16);
  if (start + size > fileSize) throw damaged();
  const dir = await readAt(file, start, size);

  const out: ZipFileEntry[] = [];
  let p = 0;
  for (let n = 0; n < count; n++) {
    if (p + 46 > dir.length || dir.readUInt32LE(p) !== CENTRAL) throw damaged();
    const [nameLength, extra, comment] = [dir.readUInt16LE(p + 28), dir.readUInt16LE(p + 30), dir.readUInt16LE(p + 32)];
    const name = dir.toString("utf8", p + 46, p + 46 + nameLength);
    if (dir.readUInt16LE(p + 8) & 1) throw new Error("Die ZIP-Datei ist mit einem ZIP-Passwort geschützt. Entpacke sie zuerst und packe sie ohne Passwort neu.");
    const method = dir.readUInt16LE(p + 10);
    if (method !== 0 && method !== 8) throw new Error("Dieses ZIP-Format kennt quittiert nicht. Nimm die Datei so, wie quittiert sie erstellt hat.");
    const [time, day] = [dir.readUInt16LE(p + 12), dir.readUInt16LE(p + 14)];
    if (!name.endsWith("/"))
      out.push({
        name,
        method,
        crc: dir.readUInt32LE(p + 16),
        packed: dir.readUInt32LE(p + 20),
        size: dir.readUInt32LE(p + 24),
        offset: dir.readUInt32LE(p + 42),
        date: new Date((day >> 9) + 1980, ((day >> 5) & 15) - 1, day & 31, time >> 11, (time >> 5) & 63, (time & 31) * 2),
      });
    p += 46 + nameLength + extra + comment;
  }
  return out;
}

/** Einen Eintrag entpacken. Größe und Prüfsumme müssen stimmen, sonst Fehler. */
export async function extractZipEntry(file: string, e: ZipFileEntry, target: string): Promise<void> {
  const head = await readAt(file, e.offset, 30);
  if (head.readUInt32LE(0) !== LOCAL) throw damaged();
  const start = e.offset + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
  await mkdir(path.dirname(target), { recursive: true });
  let crc = 0xffffffff;
  let size = 0;
  const check = new Transform({
    transform(chunk: Buffer, _enc, done) {
      size += chunk.length;
      if (size > e.size) return done(damaged());
      crc = crc32Update(crc, chunk);
      done(null, chunk);
    },
  });
  const source = e.packed ? createReadStream(/* turbopackIgnore: true */ file, { start, end: start + e.packed - 1 }) : Readable.from([]);
  const out = createWriteStream(/* turbopackIgnore: true */ target, { flags: "wx" });
  try {
    if (e.method === 8) await pipeline(source, createInflateRaw(), check, out);
    else await pipeline(source, check, out);
  } catch (err) {
    // Fehler des Entpackers sind englisch und technisch, Platzmangel behandelt der Aufrufer
    if ((err as NodeJS.ErrnoException).code?.startsWith("Z_")) throw damaged();
    throw err;
  }
  if (size !== e.size || crc32Finish(crc) !== e.crc) throw damaged();
}
