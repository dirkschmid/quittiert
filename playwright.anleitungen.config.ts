import { defineConfig, devices } from "@playwright/test";

/**
 * Bilder für die Anleitungen „So geht's“ (npm run anleitungen): eigener Demo-Server mit frischen Beispieldaten,
 * getrennt von den E2E-Tests. Schreibt nach public/anleitungen/. Scheitert ein Schritt, ist die Anleitung veraltet.
 */
const PORT = 3213;
export default defineConfig({
  testDir: "e2e/anleitungen",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    ...(process.env.CI ? {} : { channel: "chrome" }),
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    reducedMotion: "reduce",
    colorScheme: "light",
  },
  webServer: {
    // ANLEITUNGEN_OHNE_BUILD=1 nimmt den vorhandenen Build (schneller beim Anpassen der Anleitungen)
    command: `node e2e/anleitungen/prepare.mjs && ${process.env.ANLEITUNGEN_OHNE_BUILD ? "" : "next build && "}node scripts/safe-migrate.js && node scripts/serve-standalone.mjs ${PORT}`,
    url: `http://localhost:${PORT}/manifest.webmanifest`,
    env: { DEMO: "1", STORAGE_DIR: "storage/anleitungen-demo", DATABASE_URL: "file:./storage/anleitungen-demo/db/database.db", UPDATE_CHECK: "off", BACKUP_ALARM: "off" },
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "pipe",
    stderr: "pipe",
  },
});
