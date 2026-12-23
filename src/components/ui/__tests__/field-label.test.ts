import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Ein <FieldLabel> ohne htmlFor sieht richtig aus, ist aber mit keinem Feld verbunden: Screenreader lesen das Feld ohne
 * Namen vor. axe merkt das nicht immer, weil es auch einen Platzhalter als Namen gelten lässt.
 */
const files = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".tsx") && !f.endsWith(join("ui", "field.tsx")))
  .map((f) => join("src", f));

describe("Feldnamen", () => {
  it("jedes FieldLabel nennt sein Feld (sonst FieldTitle nehmen)", () => {
    const missing = files.flatMap((file) => {
      const text = readFileSync(file, "utf8");
      return [...text.matchAll(/<FieldLabel(?=[\s>])[^>]*>/g)].filter((m) => !m[0].includes("htmlFor")).map((m) => `${file}:${text.slice(0, m.index).split("\n").length}`);
    });
    expect(missing).toEqual([]);
  });
});
