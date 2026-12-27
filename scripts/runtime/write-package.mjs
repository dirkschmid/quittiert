// Schreibt runtime/package.json mit exakt den Versionen aus node_modules (Prisma-CLI, better-sqlite3, dotenv).
// Aufruf: node scripts/runtime/write-package.mjs <zielordner>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const target = process.argv[2];
if (!target) throw new Error("Zielordner fehlt");
const v = (name) => JSON.parse(readFileSync(path.join("node_modules", name, "package.json"), "utf8")).version;
// Dieselben Korrekturen für Pakete der Prisma-CLI wie in der App (npm audit)
const { overrides } = JSON.parse(readFileSync("package.json", "utf8"));
mkdirSync(target, { recursive: true });
writeFileSync(
  path.join(target, "package.json"),
  JSON.stringify(
    {
      name: "quittiert-runtime",
      private: true,
      description: "Prisma-CLI und better-sqlite3 für Migration und Betrieb auf dem Server",
      dependencies: { prisma: v("prisma"), "better-sqlite3": v("better-sqlite3"), dotenv: v("dotenv") },
      overrides,
    },
    null,
    2,
  ) + "\n",
);
