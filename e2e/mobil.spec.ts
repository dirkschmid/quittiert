import { expect, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Unterwegs auf dem Smartphone (390 × 844): Menü als Drawer, keine Seite scrollt seitlich, Beleg-Upload bietet die
 * Kamera an, Angebots-Entwürfe lassen sich aus der Übersicht löschen (mit Rückfrage), versendete Angebote nicht.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("Smartphone: Drawer, Layout, Kamera-Upload, Entwurf löschen", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`Seitenfehler: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 500) problems.push(`Server ${r.status()}: ${r.url()}`);
  });

  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  // ── Kein seitliches Scrollen auf den Hauptseiten ──
  for (const path of ["/", "/angebote", "/rechnungen", "/belege", "/belege/neu", "/bankabgleich", "/zeiterfassung", "/kunden", "/berichte", "/einstellungen", "/vorlagen"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(sw, `${path} scrollt seitlich`).toBeLessThanOrEqual(cw + 1);
  }

  // ── Weitere Bereiche über „Mehr“ in der Leiste unten ──
  await page.goto("/belege");
  await page.getByRole("navigation", { name: "Hauptnavigation" }).getByRole("button", { name: "Mehr" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("link", { name: "Angebote" })).toBeVisible();
  await drawer.getByRole("link", { name: "Angebote" }).click();
  await expect(page).toHaveURL(/\/angebote$/);
  await expect(page.getByRole("dialog")).toBeHidden();

  // ── Beleg-Upload: Kamera (Rückkamera) und Bilder aller Art ──
  await page.goto("/belege/neu");
  await expect(page.getByRole("button", { name: "Beleg fotografieren" })).toBeVisible();
  await expect(page.locator('input[type=file][capture="environment"]')).toHaveAttribute("accept", "image/*");
  await expect(page.locator("input[type=file]:not([capture])")).toHaveAttribute("accept", /image\/\*,application\/pdf/);

  // ── Angebots-Entwurf anlegen und aus der Übersicht löschen ──
  await page.goto("/angebote/neu");
  // Next hält die vorige Seite versteckt im DOM – daher nur sichtbare Felder
  await page.locator("button:visible", { hasText: "Oder Empfänger von Hand eintragen" }).click();
  await page.locator("input[placeholder='Firma / Name']:visible").fill("Mobil-Test GmbH");
  await page.locator("input[aria-label='Bezeichnung Position 1']:visible").fill("Beratung");
  await page.locator("button:visible", { hasText: "Speichern" }).first().click();
  await expect(page).toHaveURL(/\/angebote\/(?!neu)[a-z0-9]+$/);
  await page.goto("/angebote");
  // Auf dem Smartphone ist die Liste eine Kartenliste, keine Tabelle
  const row = page.getByRole("listitem").filter({ hasText: "Mobil-Test GmbH" });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: /Aktionen für/ }).click();
  await page.getByRole("menuitem", { name: "Entwurf löschen" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByText("Angebots-Entwurf wirklich löschen?")).toBeVisible();
  await confirm.getByRole("button", { name: "Löschen" }).click();
  await expect(page.getByText("Angebots-Entwurf gelöscht")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Mobil-Test GmbH" })).toHaveCount(0);

  expect(problems).toEqual([]);
});
