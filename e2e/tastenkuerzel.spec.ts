import { expect, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Kopfzeile und Tastenkürzel: Die Suche ist ein kleiner Knopf (kein Eingabefeld), `?` öffnet die Liste aller Kürzel,
 * auch über die Befehlspalette und die Hilfe erreichbar; beim Tippen in einem Feld zählt `?` als Zeichen.
 */
test("Tastenkürzel: ? öffnet die Liste, Suche ist ein schmaler Knopf", async ({ page }) => {
  await page.setViewportSize({ width: 1470, height: 900 });
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/hilfe");
  const search = page.getByRole("button", { name: "Suchen", exact: true });
  const box = await search.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(40);

  // ? öffnet die Liste, Escape schließt sie
  await page.keyboard.press("Shift+?");
  const list = page.getByRole("dialog", { name: "Tastenkürzel" });
  await expect(list).toBeVisible();
  await expect(list.getByText("Seitenleiste ein- und ausblenden")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();

  // Über die Befehlspalette
  await search.click();
  await page.getByPlaceholder(/Nummer, Kunde/).fill("kürzel");
  await page.getByRole("option", { name: /Tastenkürzel anzeigen/ }).click();
  await expect(list).toBeVisible();
  await page.keyboard.press("Escape");

  // Über die Hilfe
  await page.getByRole("button", { name: /Tastenkürzel/ }).click();
  await expect(list).toBeVisible();
  await page.keyboard.press("Escape");

  // In einem Feld bleibt ? ein Zeichen
  await search.click();
  await page.getByPlaceholder(/Nummer, Kunde/).fill("?");
  await expect(list).toBeHidden();
});
