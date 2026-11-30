import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Sicherung nach Zeitplan: einschalten, Ordner prüfen, mit Passwort speichern, sofort sichern. Die Datei liegt
 * danach verschlüsselt im Ordner. Am Ende wieder ausschalten, damit der Zeitplan im Testserver ruht.
 */
test("Sicherung nach Zeitplan: einrichten und sofort sichern", async ({ page }) => {
  const folder = mkdtempSync(path.join(tmpdir(), "quittiert-e2e-ziel-"));
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  try {
    await page.goto("/einstellungen/system");
    const enabled = page.getByRole("switch", { name: "Automatisch sichern" });
    if ((await enabled.getAttribute("aria-checked")) !== "true") await enabled.click();

    // Relativer Pfad wird abgelehnt
    await page.getByLabel("Ordner").fill("sicherungen");
    await page.getByRole("button", { name: "Verbindung prüfen" }).click();
    await expect(page.getByText(/vollständigen Pfad/).first()).toBeVisible();

    await page.getByLabel("Ordner").fill(folder);
    await page.getByRole("button", { name: "Verbindung prüfen" }).click();
    await expect(page.getByText(/Ordner erreichbar und beschreibbar/).first()).toBeVisible();

    await page.getByLabel(/^(Neues )?Passwort$/).fill("E2E-Sicherung-2026");
    await page.getByLabel("Passwort wiederholen").fill("E2E-Sicherung-2026");
    if (process.env.SHOT_DIR) await page.locator("main").screenshot({ path: `${process.env.SHOT_DIR}/sicherung-zeitplan.png` });
    await page.getByRole("button", { name: "Speichern", exact: true }).click();
    await expect(page.getByText(/Die Sicherung läuft nach Zeitplan/).first()).toBeVisible();

    await page.getByRole("button", { name: "Jetzt sichern" }).click();
    await expect(page.getByText(/^Gesichert: quittiert-backup-.*\.zip\.enc/).first()).toBeVisible({ timeout: 30_000 });
    expect(readdirSync(folder).filter((f) => /^quittiert-backup-.*\.zip\.enc$/.test(f))).toHaveLength(1);
    await expect(page.getByText(/Zuletzt gesichert am/)).toBeVisible();
  } finally {
    await page.goto("/einstellungen/system");
    const enabled = page.getByRole("switch", { name: "Automatisch sichern" });
    if ((await enabled.getAttribute("aria-checked")) === "true") {
      await enabled.click();
      await page.getByRole("button", { name: "Speichern", exact: true }).click();
      await expect(page.getByText(/Sicherung nach Zeitplan ist aus/).first()).toBeVisible();
    }
    rmSync(folder, { recursive: true, force: true });
  }
});
