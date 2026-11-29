import { expect, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Anlagen: Gerät aus Privatbesitz einlegen (Live-Berechnung des Einlagewerts), im Verzeichnis mit AfA je Jahr,
 * in der EÜR als Abschreibung, wieder entfernen.
 */
test("Anlagen: Einlage, AfA in der EÜR, entfernen", async ({ page }) => {
  const year = new Date().getFullYear();
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/anlagen");
  await expect(page.getByText("Noch keine Anlagen.")).toBeVisible();
  await page.getByRole("button", { name: "Gerät aus Privatbesitz einlegen" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Bezeichnung").fill("Schreibtisch E2E");
  await dialog.getByLabel("Privat gekauft am").fill(`${year - 1}-01-15`);
  await dialog.getByLabel("Kaufpreis (brutto)").fill("1560");
  await dialog.getByLabel("Beruflich genutzt ab").fill(`${year}-01-15`);
  await dialog.getByRole("combobox", { name: "Art des Geräts" }).click();
  await page.getByRole("option", { name: /Büromöbel/ }).click();
  // 12 von 156 Monaten privat genutzt: 1.440 € über die restlichen 144 Monate
  await expect(dialog.getByRole("status")).toContainText("Einlagewert 1.440,00 €");
  await expect(dialog.getByRole("status")).toContainText("144 Monate");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/anlagen-einlage.png` });
  await dialog.getByRole("button", { name: "Einlegen" }).click();
  await expect(page.getByText(/Schreibtisch E2E eingelegt/)).toBeVisible();

  const row = page.locator("li", { hasText: "Schreibtisch E2E" }).first();
  await expect(row).toContainText("120,00 €");
  await row.getByRole("button", { expanded: false }).click();
  await expect(row.getByRole("cell", { name: String(year + 1) })).toBeVisible();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/anlagen-liste.png`, fullPage: true });

  // EÜR: Abschreibungen mit genau diesem Betrag
  await page.goto(`/berichte?bericht=euer&jahr=${year}&zeitraum=J`);
  await expect(page.getByRole("button", { name: /Abschreibungen \(AfA\)/ })).toContainText("120,00");

  // Abgang: ausgemustert, Restbuchwert als Vorschau; dann zurücknehmen
  await page.goto("/anlagen");
  await page.locator("li", { hasText: "Schreibtisch E2E" }).first().getByRole("button", { expanded: false }).click();
  await page.getByRole("button", { name: "Verkauft, entnommen oder ausgemustert" }).click();
  const d2 = page.getByRole("dialog");
  await d2.getByRole("radio", { name: /Defekt oder entsorgt/ }).click();
  await d2.getByLabel("Datum").fill(`${year}-06-30`);
  await expect(d2.getByRole("status")).toContainText("1.380,00 €");
  await d2.getByRole("button", { name: "Abgang erfassen" }).click();
  await expect(page.getByText(/Abgang erfasst: Restbuchwert 1\.380,00/)).toBeVisible();
  await expect(page.locator("li", { hasText: "Schreibtisch E2E" }).first()).toContainText("ausgemustert");
  await page.getByRole("button", { name: "Abgang zurücknehmen" }).click();
  await expect(page.getByText("Abgang zurückgenommen.")).toBeVisible();

  // Entfernen
  await page.getByRole("button", { name: "Anlage entfernen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Entfernen" }).click();
  await expect(page.getByText("Noch keine Anlagen.")).toBeVisible();
});
