import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { streamToBytes, unzip } from "@/test/unzip";
import { createZip, crc32, crc32Finish, crc32Update, toReadableStream, zipChunks, type ZipStreamEntry } from "../zip";

async function collect(entries: ZipStreamEntry[]) {
  return streamToBytes(toReadableStream(zipChunks(entries)));
}

const enc = new TextEncoder();

async function* blocks(...parts: Uint8Array[]) {
  for (const p of parts) yield p;
}

describe("ZIP als Strom", () => {
  it("CRC-32 blockweise ergibt dasselbe wie am Stück (Prüfwert aus der Norm)", () => {
    const all = enc.encode("123456789");
    expect(crc32(all)).toBe(0xcbf43926);
    const s = crc32Update(crc32Update(0xffffffff, all.subarray(0, 4)), all.subarray(4));
    expect(crc32Finish(s)).toBe(0xcbf43926);
  });

  it("liefert Dateien aus Bytes und aus Blöcken byte-genau zurück, mit Umlauten im Namen", async () => {
    const big = new Uint8Array(200_000).map((_, i) => (i * 31) % 251);
    const zip = await collect([
      { name: "a/Größe-äöü.txt", data: enc.encode("Hallo €") },
      { name: "b/blockweise.bin", data: () => blocks(big.subarray(0, 70_000), big.subarray(70_000, 150_000), big.subarray(150_000)) },
      { name: "leer.txt", data: () => blocks() },
    ]);
    const files = unzip(zip);
    expect([...files.keys()]).toEqual(["a/Größe-äöü.txt", "b/blockweise.bin", "leer.txt"]);
    expect(Buffer.from(files.get("a/Größe-äöü.txt")!).toString("utf8")).toBe("Hallo €");
    expect(Buffer.from(files.get("b/blockweise.bin")!).equals(Buffer.from(big))).toBe(true);
    expect(files.get("leer.txt")!.length).toBe(0);
  });

  it("ein ZIP ohne Einträge ist gültig", async () => {
    expect(unzip(await collect([])).size).toBe(0);
  });

  it("ein Standard-Entpacker (Python zipfile) akzeptiert den Strom und findet keine Fehler", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mb-zip-"));
    try {
      const big = new Uint8Array(150_000).map((_, i) => i % 256);
      const zip = await collect([
        { name: "storage/db/database.db", data: () => blocks(big) },
        { name: "storage/uploads/Müller.pdf", data: enc.encode("%PDF Beispiel") },
      ]);
      const file = path.join(dir, "t.zip");
      writeFileSync(file, zip);
      const py = spawnSync(
        "python3",
        ["-I", "-c", "import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip()); print(len(z.namelist()))", file],
        { encoding: "utf8" },
      );
      if (py.error) return; // kein Python vorhanden: Test überspringen
      expect(py.status).toBe(0);
      expect(py.stdout.trim().split("\n")).toEqual(["None", "2"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("hält immer nur einen Block im Speicher: der Strom fordert die nächste Datei erst an, wenn gelesen wird", async () => {
    let opened = 0;
    const entry = (n: string): ZipStreamEntry => ({
      name: n,
      data: () => {
        opened++;
        return blocks(enc.encode(n));
      },
    });
    const stream = toReadableStream(zipChunks([entry("1"), entry("2"), entry("3")]));
    const reader = stream.getReader();
    await reader.read(); // Kopf der ersten Datei
    expect(opened).toBe(0);
    await reader.cancel();
    expect(opened).toBe(0);
  });

  it("Abbruch durch den Empfänger räumt auf (finally läuft)", async () => {
    let cleaned = false;
    async function* gen() {
      try {
        yield* zipChunks([{ name: "x", data: () => blocks(enc.encode("a"), enc.encode("b")) }]);
      } finally {
        cleaned = true;
      }
    }
    const reader = toReadableStream(gen()).getReader();
    await reader.read();
    await reader.cancel();
    expect(cleaned).toBe(true);
  });

  it("ein Lesefehler bricht den Strom ab statt ein unvollständiges ZIP als vollständig auszuliefern", async () => {
    async function* broken() {
      yield enc.encode("Anfang");
      throw new Error("Platte weg");
    }
    await expect(collect([{ name: "kaputt", data: () => broken() }])).rejects.toThrow("Platte weg");
  });

  it("liefert dieselben Inhalte wie der Sammel-Schreiber createZip", async () => {
    const entries = [
      { name: "x.txt", data: enc.encode("eins") },
      { name: "y/z.txt", data: enc.encode("zwei äöü") },
    ];
    const a = unzip(createZip(entries));
    const b = unzip(await collect(entries));
    expect([...b.keys()]).toEqual([...a.keys()]);
    for (const [k, v] of a) expect(Buffer.from(b.get(k)!).equals(Buffer.from(v))).toBe(true);
  });
});
