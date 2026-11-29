import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import pkg from "../../../package.json" with { type: "json" };

describe("Versionsnummer", () => {
  it("package.json entspricht dem neuesten Eintrag im CHANGELOG", () => {
    const changelog = readFileSync(new URL("../../../CHANGELOG.md", import.meta.url), "utf8");
    const latest = changelog.match(/^## (\d+\.\d+\.\d+)/m)?.[1];
    expect(pkg.version).toBe(latest);
  });
});
