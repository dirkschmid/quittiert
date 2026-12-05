import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Das Logo liegt mehrfach im Repo (App, Webseite, README auf GitHub). Nach dem Farbwechsel auf Limette stand in der
 * README noch das alte Indigo-Logo: Alle Kopien müssen gleich sein, alte Farben dürfen nicht zurückkommen.
 */
const read = (p: string) => readFileSync(path.join(process.cwd(), p), "utf8");
const COPIES = ["public/logo.svg", "site/assets/logo.svg", "docs/assets/logo.svg"];

describe("Logo", () => {
  it("alle Kopien sind gleich", () => {
    const [first, ...rest] = COPIES.map(read);
    for (const svg of rest) expect(svg).toBe(first);
  });

  it("keine alten Indigo-Farben", () => {
    for (const p of COPIES) expect(read(p).toLowerCase()).not.toMatch(/4f46e5|6366f1|4338ca/);
  });
});
