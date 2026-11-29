import path from "node:path";
import { defineConfig } from "vitest/config";
import { VITEST_DB_URL, VITEST_STORAGE_DIR } from "./src/test/test-db";

/** Unit- und Integrationstests (Rechen-, Steuer-, XML-Logik). E2E-Tests laufen separat mit Playwright (e2e/). */

const resolve = {
  alias: {
    "@": path.resolve(import.meta.dirname, "src"),
    // Server-Module dürfen in Tests geladen werden; der Guard ist nur für Client-Bundles gedacht
    "server-only": path.resolve(import.meta.dirname, "src/test/server-only-stub.ts"),
  },
};

const common = {
  environment: "node" as const,
  env: { DATABASE_URL: VITEST_DB_URL, STORAGE_DIR: VITEST_STORAGE_DIR },
  testTimeout: 20_000,
};

export default defineConfig({
  resolve,
  test: {
    // Eigene, frisch migrierte Testdatenbank – die echte storage/db/database.db wird nie berührt. Steht nur hier,
    // nicht in den Projekten, damit sie genau einmal entsteht.
    globalSetup: ["./src/test/global-setup.ts"],
    reporters: process.env.CI ? ["default", "github-actions"] : ["default"],
    projects: [
      // Reine Logik: parallel
      { resolve, test: { ...common, name: "unit", include: ["src/**/*.test.ts"], exclude: ["src/**/*.db.test.ts"] } },
      // Tests gegen die gemeinsame SQLite-Testdatenbank (*.db.test.ts) nacheinander: SQLite kennt nur einen Schreiber,
      // parallele Transaktionen aus mehreren Prozessen brechen sonst gelegentlich ab. Ein Prozess für alle
      // Datenbank-Dateien (singleFork) heißt: eine nach der anderen.
      { resolve, test: { ...common, name: "db", include: ["src/**/*.db.test.ts"], poolOptions: { forks: { singleFork: true } } } },
    ],
  },
});
