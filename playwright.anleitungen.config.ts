import { defineConfig, devices } from "@playwright/test";

/**
 * Bilder für die Anleitungen „So geht’s“ (npm run anleitungen): eigener Server mit frischen Beispieldaten
 * (prisma/seed.ts, dieselben wie in der Demo), getrennt von den E2E-Tests. Bewusst kein Demo-Modus: Die Bilder sollen
 * aussehen wie die eigene Installation, mit Sicherung nach Zeitplan und KI-Assistenten, ohne Demo-Hinweis.
 * Anmeldung mit dem E2E-Passwort. Schreibt nach public/anleitungen/. Scheitert ein Schritt, ist die Anleitung veraltet.
 */
import { E2E_PASSWORD_HASH } from "./e2e/anleitungen/passwort";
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
    // Doppelte Auflösung wie die Bilder der Startseite: scharf auf Retina-Bildschirmen
    deviceScaleFactor: 2,
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    reducedMotion: "reduce",
    colorScheme: "light",
  },
  webServer: {
    // ANLEITUNGEN_OHNE_BUILD=1 nimmt den vorhandenen Build (schneller beim Anpassen der Anleitungen)
    command: `node e2e/anleitungen/prepare.mjs && ${process.env.ANLEITUNGEN_OHNE_BUILD ? "" : "next build && "}node scripts/safe-migrate.js && tsx prisma/seed.ts && node scripts/serve-standalone.mjs ${PORT}`,
    url: `http://localhost:${PORT}/manifest.webmanifest`,
    env: {
      STORAGE_DIR: "storage/anleitungen-demo",
      DATABASE_URL: "file:./storage/anleitungen-demo/db/database.db",
      ADMIN_PASSWORD: E2E_PASSWORD_HASH,
      SESSION_SECRET: "anleitungen-session-secret-nur-lokal-0123456789",
      SESSION_INSECURE: "1",
      UPDATE_CHECK: "off",
      BACKUP_ALARM: "off",
    },
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "pipe",
    stderr: "pipe",
  },
});
