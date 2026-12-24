import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);

/** Handy: Bearbeiten und Vorschau je über die volle Höhe; ungespeicherte Änderungen gehen nicht still verloren. */
test("Layout am Handy bearbeiten", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  const main = page.locator("main");
  await page.goto("/vorlagen");
  await main.locator('a[href^="/vorlagen/"]').first().click();

  await expect(main.getByText("Gespeichert", { exact: true })).toBeVisible();
  await expect(main.getByRole("button", { name: "Speichern" })).toHaveCount(0);
  await expect(main.getByText(/DIN A4/)).toBeHidden();
  for (const tab of ["Design", "Layout", "Tabelle", "Fußzeile"]) {
    await main.getByRole("tab", { name: tab }).click();
    await axe(page);
  }
  await main.getByRole("button", { name: "Als Freitext bearbeiten" }).click();
  await expect(main.getByLabel(/^Spalte 1/)).toBeVisible();
  await axe(page);

  await main.getByRole("radio", { name: "Vorschau" }).click();
  await expect(main.getByText(/DIN A4 · 1 Seite/)).toBeVisible();
  await expect(main.getByRole("tab", { name: "Design" })).toBeHidden();
  await axe(page);

  const name = main.getByLabel("Name des Layouts");
  const before = await name.inputValue();
  await name.fill("Probe");
  const save = main.getByRole("button", { name: "Speichern" });
  await expect(save).toBeInViewport({ ratio: 1 });
  await main.getByRole("button", { name: "Verwerfen" }).click();
  await expect(name).toHaveValue(before);
  await expect(main.getByRole("button", { name: "Weitere Aktionen" })).toBeFocused();

  // Speichern hält und führt den Fokus weiter; danach den alten Namen wiederherstellen
  for (const value of ["Probe gespeichert", before]) {
    await name.fill(value);
    await save.click();
    await expect(main.getByText("Gespeichert", { exact: true })).toBeVisible();
    await expect(main.getByRole("button", { name: "Weitere Aktionen" })).toBeFocused();
  }
  await name.fill("Probe");
  await expect(main.getByRole("button", { name: "Weitere Aktionen" })).toBeInViewport({ ratio: 1 });
  await main.getByRole("button", { name: "Zurück zur Übersicht" }).click();
  await page.getByRole("button", { name: "Hier bleiben" }).click();
  await expect(name).toHaveValue("Probe");
  await main.getByRole("button", { name: "Zurück zur Übersicht" }).click();
  await page.getByRole("button", { name: "Verwerfen und verlassen" }).click();
  await expect(page).toHaveURL(/\/vorlagen$/);
  await expect(main.getByText(before, { exact: true }).filter({ visible: true }).first()).toBeVisible();
});
