import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { checksumEntry } from "../checksums";

describe("Prüfsummen im Steuer-Paket", () => {
  it("eine Zeile je Datei im Format von shasum -a 256, nach Pfad sortiert", () => {
    const enc = new TextEncoder();
    const e = checksumEntry([
      { name: "02_Ausgaben/b.pdf", data: enc.encode("Beleg") },
      { name: "01_Einnahmen/a.pdf", data: enc.encode("Rechnung") },
    ]);
    expect(e.name).toBe("PRUEFSUMMEN.sha256");
    const sha = (s: string) => createHash("sha256").update(s).digest("hex");
    expect(new TextDecoder().decode(e.data)).toBe(`${sha("Rechnung")}  01_Einnahmen/a.pdf\n${sha("Beleg")}  02_Ausgaben/b.pdf\n`);
  });
});
