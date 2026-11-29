import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { STORAGE_PATHS } from "../server/storage-root";
import { IntegrityError, readArchiveFile, sha256, writeArchiveFile } from "../server/document-archive";

/**
 * GoBD-Archiv: festgeschriebene Rechnungen werden nie überschrieben, und jede Veränderung fällt beim Abruf auf.
 * Läuft im Test-Speicherordner (storage/test-files), nie im echten Archiv. Jahr 2032 gehört nur diesen Tests.
 */
const YEAR = 2032;
afterAll(() => rmSync(path.join(STORAGE_PATHS.archive, String(YEAR)), { recursive: true, force: true }));
const enc = (s: string) => new TextEncoder().encode(s);
const abs = (rel: string) => path.join(STORAGE_PATHS.archive, rel);

describe("Revisionssicheres Archiv", () => {
  it("schreibt eine Datei und liefert Pfad und SHA-256 zurück", async () => {
    const data = enc("%PDF Rechnung R-1 über 119,00 €");
    const w = await writeArchiveFile(YEAR, "ABC-R-20321201-0001", "pdf", data);
    expect(w.rel).toBe(`${YEAR}/ABC-R-20321201-0001.pdf`);
    expect(w.sha256).toBe(sha256(data));
    expect(Buffer.from(await readArchiveFile(w.rel, w.sha256)).equals(Buffer.from(data))).toBe(true);
  });

  it("derselbe Inhalt zweimal ergibt dieselbe Datei", async () => {
    const data = enc("identisch");
    const a = await writeArchiveFile(YEAR, "gleich", "xml", data);
    const b = await writeArchiveFile(YEAR, "gleich", "xml", data);
    expect(b).toEqual(a);
  });

  it("überschreibt nie: abweichender Inhalt unter demselben Namen landet in einer eigenen Datei", async () => {
    const first = await writeArchiveFile(YEAR, "kollision", "pdf", enc("Fassung 1"));
    const second = await writeArchiveFile(YEAR, "kollision", "pdf", enc("Fassung 2"));
    expect(second.rel).not.toBe(first.rel);
    expect(readFileSync(abs(first.rel), "utf8")).toBe("Fassung 1"); // das Original ist unberührt
    expect(readFileSync(abs(second.rel), "utf8")).toBe("Fassung 2");
  });

  it("eine nachträglich veränderte Datei fällt beim Abruf auf", async () => {
    const w = await writeArchiveFile(YEAR, "manipuliert", "pdf", enc("Betrag 100,00 €"));
    writeFileSync(abs(w.rel), "Betrag 1000,00 €"); // jemand ändert die Datei auf der Platte
    const err = await readArchiveFile(w.rel, w.sha256).catch((e) => e);
    expect(err).toBeInstanceOf(IntegrityError);
    expect(err).toMatchObject({ file: w.rel, expected: w.sha256, actual: sha256("Betrag 1000,00 €") });
  });

  it("auch ein einzelnes verändertes Byte wird erkannt", async () => {
    const data = new Uint8Array(2048).map((_, i) => i % 251);
    const w = await writeArchiveFile(YEAR, "einbyte", "pdf", data);
    const bytes = readFileSync(abs(w.rel));
    bytes[1000] ^= 0x01;
    writeFileSync(abs(w.rel), bytes);
    await expect(readArchiveFile(w.rel, w.sha256)).rejects.toBeInstanceOf(IntegrityError);
  });

  it("Pfade außerhalb des Archivs werden abgelehnt", async () => {
    await expect(readArchiveFile("../database.db", "x")).rejects.toThrow("Ungültiger Archivpfad");
    await expect(readArchiveFile("../../etc/passwd", "x")).rejects.toThrow("Ungültiger Archivpfad");
  });

  it("Sonderzeichen im Namen werden unschädlich gemacht", async () => {
    mkdirSync(STORAGE_PATHS.archive, { recursive: true });
    const w = await writeArchiveFile(YEAR, "../böse/Name mit Leerzeichen", "pdf", enc("x"));
    expect(w.rel).toMatch(new RegExp(`^${YEAR}/[\\w.-]+\\.pdf$`));
    // Der Schrägstrich ist ersetzt: die Datei liegt direkt im Jahresordner, nicht in einem fremden Verzeichnis
    expect(w.rel.split("/")).toHaveLength(2);
    expect(path.resolve(abs(w.rel)).startsWith(path.join(STORAGE_PATHS.archive, String(YEAR)) + path.sep)).toBe(true);
  });
});
