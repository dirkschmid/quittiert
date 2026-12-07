import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Der Docker-Build installiert die Pakete in einer eigenen Stufe (deps), in der nur package.json, prisma/,
 * prisma.config.ts und scripts/ liegen. Dort läuft `prisma generate`, das prisma.config.ts lädt. Ein Import aus src/
 * ließe den Build scheitern (0.97.1 ist daran zuerst gescheitert), ohne dass die normale CI es merkt.
 */
const root = path.resolve(__dirname, "../../../..");

describe("Docker-Stufe deps", () => {
  it("prisma.config.ts importiert nur Pakete und Node-Module, nichts aus dem Projekt", () => {
    const source = readFileSync(path.join(root, "prisma.config.ts"), "utf8");
    const imports = [...source.matchAll(/(?:import|require)\s*(?:[^"'()]*from\s*)?\(?\s*["']([^"']+)["']/g)].map((m) => m[1]);
    expect(imports.length).toBeGreaterThan(0);
    expect(imports.filter((i) => i.startsWith(".") || i.startsWith("@/"))).toEqual([]);
  });

  it("das Dockerfile kopiert für deps genau diese Dateien", () => {
    const dockerfile = readFileSync(path.join(root, "Dockerfile"), "utf8");
    const deps = dockerfile.slice(dockerfile.indexOf("AS deps"), dockerfile.indexOf("AS build"));
    expect(deps).toContain("COPY prisma.config.ts");
    expect(deps).not.toMatch(/COPY src/);
  });
});
