#!/usr/bin/env node
/**
 * Screenshots für die Landingpage (site/) mit Demo-Daten, hell und dunkel, als WebP (Dashboard auch als PNG).
 *
 *   npm run build                      # einmal, bzw. nach UI-Änderungen
 *   node scripts/site-screenshots.mjs  # schreibt nach site/assets/screenshots/
 *
 * Läuft komplett abseits deiner Daten: eigene Datenbank und eigener Speicherordner in einem Temp-Verzeichnis,
 * gefüllt mit dem Demo-Seed (fiktive Firma „Muster Digital GmbH“) und dem Beispiel-Kontoauszug aus docs/.
 * Die Demo-Daten liegen relativ zum heutigen Datum, die Bilder sehen also immer aktuell aus.
 */
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "site/assets/screenshots");
const PORT = Number(process.env.SITE_SHOTS_PORT ?? 3199);
const BASE = `http://localhost:${PORT}`;
const PASSWORD = "demo-screenshots-2026";

if (!existsSync(path.join(ROOT, ".next/BUILD_ID"))) {
  console.error("Kein Build gefunden. Bitte zuerst `npm run build` ausführen.");
  process.exit(1);
}

const tmp = mkdtempSync(path.join(tmpdir(), "mb-site-"));
const env = {
  ...process.env,
  DATABASE_URL: `file:${path.join(tmp, "demo.db")}`,
  STORAGE_DIR: path.join(tmp, "storage"),
  BACKUP_ALARM: "off",
  SESSION_SECRET: `site-shots-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  NODE_ENV: "production",
};
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, env, stdio: ["ignore", "ignore", "inherit"] });

console.log("Demo-Datenbank anlegen …");
run("npx", ["prisma", "migrate", "deploy"]);
run("npx", ["tsx", "prisma/seed.ts"]);
const hash = execFileSync("npx", ["tsx", "scripts/passwort.mts", PASSWORD], { cwd: ROOT, env, encoding: "utf8" })
  .split("\n")
  .find((l) => l.startsWith("ADMIN_PASSWORD="))
  ?.slice("ADMIN_PASSWORD=".length);
if (!hash) throw new Error("Passwort-Hash konnte nicht erzeugt werden");

console.log("App starten …");
const server = spawn("npx", ["next", "start", "-p", String(PORT)], { cwd: ROOT, env: { ...env, ADMIN_PASSWORD: hash }, stdio: "ignore", detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
  rmSync(tmp, { recursive: true, force: true });
};
process.on("exit", stop);
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(`${BASE}/login`)).ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome" });

async function session(theme, viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`);
  await page.locator("input[type=password]").fill(PASSWORD);
  await page.keyboard.press("Enter");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return { ctx, page };
}

const settle = async (page) => {
  await page.waitForLoadState("networkidle");
  // Toasts und Tooltips nicht mit aufs Bild
  await page.addStyleTag({ content: "[data-sonner-toaster],[role=tooltip]{display:none!important} *{caret-color:transparent!important}" });
  await page.waitForTimeout(400);
};
// Die Website lädt WebP (etwa ein Fünftel der PNG-Größe). Das Dashboard zusätzlich als PNG: README auf GitHub und
// Vorschaubild für Links (og:image), weil nicht jede Plattform WebP anzeigt.
const PNG_TOO = new Set(["dashboard"]);
const shot = async (page, name, theme) => {
  const png = await page.screenshot({ type: "png" });
  await sharp(png).webp({ quality: 85 }).toFile(path.join(OUT, `${name}-${theme}.webp`));
  if (PNG_TOO.has(name)) await sharp(png).toFile(path.join(OUT, `${name}-${theme}.png`));
};

// Kontoauszug einmal importieren (liegt danach für beide Themes in der Datenbank)
{
  const { ctx, page } = await session("light", { width: 1440, height: 900 });
  const file = path.join(ROOT, "docs/beispielumsaetze/kontoauszug-camt053.xml");
  const res = await page.request.post(`${BASE}/api/bankabgleich/import`, {
    multipart: { file: { name: "kontoauszug-camt053.xml", mimeType: "application/xml", buffer: readFileSync(file) } },
  });
  if (!res.ok()) throw new Error(`Kontoauszug-Import fehlgeschlagen: ${res.status()} ${await res.text()}`);
  console.log(`Kontoauszug: ${(await res.json()).imported} Umsätze importiert`);
  // „Erste Schritte“ gehört zur Einrichtung, nicht zum Alltag, den die Website zeigt
  await page.goto(`${BASE}/`);
  await settle(page);
  const hide = page.getByRole("button", { name: "Ausblenden", exact: true });
  if (await hide.count()) {
    await hide.first().click();
    await hide.first().waitFor({ state: "detached", timeout: 10000 });
  }
  // „Wie arbeitest du?“ fragt einmal nach der Arbeitsweise: mit allen Bereichen bestätigen, damit sie verschwindet
  const title = page.getByText("Wie arbeitest du?", { exact: true });
  if (await title.count()) {
    await page.locator('[data-slot="card"]').filter({ has: title }).getByRole("button", { name: "Speichern" }).click();
    await title.waitFor({ state: "detached", timeout: 10000 });
  }
  await ctx.close();
}

for (const theme of ["light", "dark"]) {
  const { ctx, page } = await session(theme, { width: 1440, height: 900 });

  await page.goto(`${BASE}/`);
  await settle(page);
  await shot(page, "dashboard", theme);

  // Editor mit Live-Vorschau: erster Rechnungsentwurf
  await page.goto(`${BASE}/rechnungen`);
  await settle(page);
  await page.getByRole("link", { name: "Weiterbearbeiten" }).first().click();
  await page.waitForURL(/\/rechnungen\/[^/]+$/);
  await settle(page);
  await shot(page, "editor", theme);

  // Festgeschriebene Rechnung: Verlauf, XRechnung-Check, archiviertes PDF
  await page.goto(`${BASE}/rechnungen`);
  await settle(page);
  const paid = page.locator("main li").filter({ hasText: /\d{8}-\d{4}/ }).filter({ hasNotText: "Entwurf" }).first().locator("a").first();
  await paid.click();
  await page.waitForURL(/\/rechnungen\/[^/]+$/);
  await settle(page);
  await shot(page, "rechnung", theme);

  await page.goto(`${BASE}/bankabgleich`);
  await settle(page);
  await shot(page, "bankabgleich", theme);

  await page.goto(`${BASE}/berichte`);
  await settle(page);
  await shot(page, "berichte", theme);

  await page.goto(`${BASE}/berichte?bericht=auswertungen&zeitraum=J`);
  await settle(page);
  await shot(page, "auswertungen", theme);

  await ctx.close();

  const mobile = await session(theme, { width: 390, height: 844 });
  await mobile.page.goto(`${BASE}/`);
  await settle(mobile.page);
  await shot(mobile.page, "dashboard-mobil", theme);
  await mobile.ctx.close();
}

await browser.close();
console.log(`Fertig: ${OUT}`);
process.exit(0);
