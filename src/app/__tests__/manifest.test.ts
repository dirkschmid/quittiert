import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "../manifest";

describe("Web-App-Manifest", () => {
  const m = manifest();

  it("startet als eigenständige App auf Deutsch", () => {
    expect(m.display).toBe("standalone");
    expect(m.lang).toBe("de");
    expect(m.start_url).toBe("/");
  });

  it("liefert Icons in 192 und 512 px sowie eine maskierbare Variante", () => {
    const sizes = m.icons?.map((i) => i.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect(m.icons?.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("alle Icon-Dateien liegen in public/", () => {
    // ?v=… erzwingt nach einem Logowechsel frisches Laden; die Datei selbst heißt ohne Version
    for (const icon of m.icons ?? []) {
      expect(icon.src).toMatch(/\?v=\d+$/);
      expect(existsSync(path.join(process.cwd(), "public", icon.src.split("?")[0]))).toBe(true);
    }
    expect(existsSync(path.join(process.cwd(), "public", "apple-touch-icon.png"))).toBe(true);
  });
});
