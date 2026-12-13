import { defineConfig, devices } from "@playwright/test";
import { E2E_DB_URL, E2E_FRESH_DB_URL, E2E_FRESH_STORAGE_DIR, E2E_STORAGE_DIR } from "./src/test/test-db";

/**
 * E2E-Tests gegen einen echten Produktions-Build auf einer eigenen Testdatenbank
 * (storage/db/test-e2e.db, vor dem Lauf frisch migriert, danach gelöscht).
 * Die echte storage/db/database.db wird nie berührt.
 */
const PORT = 3210;
/** Zweiter Server: frische Installation ohne Passwort und ohne Daten (erste-zehn-minuten.spec.ts) */
export const FRESH_PORT = 3211;
export const E2E_PASSWORD = "e2e-Passwort-2026";
export const E2E_BACKUP_TOKEN = "e2e-backup-token-0123456789abcdef0123456789";
const env = {
  DATABASE_URL: E2E_DB_URL,
  STORAGE_DIR: E2E_STORAGE_DIR,
  // Hash von E2E_PASSWORD (npm run passwort)
  ADMIN_PASSWORD: "scrypt:32768:8:1:wcXjFtFkLjiOnNwTDmDe-w:AVMNRq0K5L8qawqm7FtMwos0J8n1IuTmsPERa9m0XfM",
  SESSION_SECRET: "e2e-session-secret-nur-fuer-tests-0123456789",
  SESSION_INSECURE: "1",
  BACKUP_TOKEN: E2E_BACKUP_TOKEN,
  // Der Sicherungs-Alarm gehört in den Produktivbetrieb, nicht in die Testläufe
  BACKUP_ALARM: "off",
};

export default defineConfig({
  testDir: "e2e",
  globalTeardown: "./e2e/teardown.ts",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  // Die meisten Tests teilen sich eine Datenbank und laufen nacheinander. Dateien, die nur lesen, erlauben selbst
  // parallele Läufe (barrierefreiheit.spec.ts); die CI gibt ihnen mit E2E_WORKERS=4 mehrere Worker. Lokal bleibt es
  // bei einem, weil mit Chrome mehrere Worker beim Beenden hängen.
  workers: Number(process.env.E2E_WORKERS) || 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    acceptDownloads: true,
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    // Tests ohne Animationen: stabile Screenshots, axe misst keine halb eingeblendeten Seiten
    reducedMotion: "reduce",
  },
  projects: [
    {
      name: "chromium",
      // Die Anleitungsbilder haben ihren eigenen Lauf (npm run anleitungen, playwright.anleitungen.config.ts)
      testIgnore: [/erste-zehn-minuten/, /anleitungen\//],
      // Lokal das installierte Chrome, in CI das von Playwright geladene Chromium
      use: { ...devices["Desktop Chrome"], ...(process.env.CI ? {} : { channel: "chrome" }), viewport: { width: 1440, height: 900 } },
    },
    {
      name: "frisch",
      testMatch: /erste-zehn-minuten/,
      use: { ...devices["Desktop Chrome"], ...(process.env.CI ? {} : { channel: "chrome" }), viewport: { width: 1440, height: 900 }, baseURL: `http://localhost:${FRESH_PORT}` },
    },
  ],
  // Nacheinander gestartet: der zweite Server nutzt den Build des ersten
  webServer: [
    {
      command: `tsx e2e/prepare.mts && next build && node scripts/serve-standalone.mjs ${PORT}`,
      url: `http://localhost:${PORT}/login`,
      env,
      timeout: 240_000,
      reuseExistingServer: false,
      stdout: "pipe",
      stderr: "pipe",
    },
    {
      command: `tsx e2e/prepare-frisch.mts && node scripts/serve-standalone.mjs ${FRESH_PORT}`,
      url: `http://localhost:${FRESH_PORT}/login`,
      env: { DATABASE_URL: E2E_FRESH_DB_URL, STORAGE_DIR: E2E_FRESH_STORAGE_DIR, SESSION_INSECURE: "1", BACKUP_ALARM: "off" },
      timeout: 120_000,
      reuseExistingServer: false,
      stdout: "pipe",
      stderr: "pipe",
    },
  ],
});
