import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
const exec = (sql: string) => {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  db.exec(sql);
  db.close();
};
const clean = () => exec("DELETE FROM TimeEntry WHERE id LIKE 'e2e-ho-%'; DELETE FROM Customer WHERE id = 'e2e-ho'; DELETE FROM HomeOfficeDay WHERE date LIKE '2024-%'; DELETE FROM HomeOfficeYear WHERE year = 2024;");
const AT = "2024-12-03T12:00:00.000+00:00";

test.afterAll(clean);

/** Vorschläge aus der Zeiterfassung übernehmen, einen Tag herausnehmen, Hauptjob angeben, Ausgabe in der EÜR. */
test("Homeoffice-Tage bis in die EÜR", async ({ page }) => {
  clean();
  exec(`INSERT INTO Customer (id, customerNumber, companyName, updatedAt) VALUES ('e2e-ho', 'E2E-HO', 'Homeoffice GmbH', '${AT}');`);
  for (const d of [2, 3, 4]) exec(`INSERT INTO TimeEntry (id, customerId, description, date, durationMinutes, hourlyRate, updatedAt) VALUES ('e2e-ho-${d}', 'e2e-ho', 'Arbeit', '2024-12-0${d}T12:00:00.000+00:00', 60, 100, '${AT}');`);

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/homeoffice?jahr=2024");
  await expect(page.getByRole("heading", { name: "Warst du an diesen 3 Tagen zu Hause?" })).toBeVisible();
  await axe(page);
  for (const width of process.env.SHOTS ? [390, 1440] : []) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `${process.env.SHOTS}/homeoffice-offen-${width}.png`, fullPage: true });
  }

  await page.getByRole("button", { name: "Alle übernehmen" }).click();
  await expect(page.getByText("18,00 €")).toBeVisible();
  const third = page.getByRole("button", { name: /^Dienstag, 3\. Dezember/ });
  await expect(third).toHaveAttribute("aria-pressed", "true");
  await third.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: /^Mittwoch, 4\. Dezember/ })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(page.getByText("12,00 €")).toBeVisible();

  await page.getByRole("button", { name: "Tage angeben" }).click();
  await page.getByLabel("Tage beim Hauptjob").fill("209");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("6,00 €", { exact: true })).toBeVisible();
  await expect(page.getByText(/1 Tag über der Grenze von 1 Tag zählt nicht mit/)).toBeVisible();
  await axe(page);
  for (const width of process.env.SHOTS ? [390, 1440] : []) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({ path: `${process.env.SHOTS}/homeoffice-fertig-${width}.png`, fullPage: true });
  }

  // Handy: ein Monat, mit Pfeilen weiter
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Voriger Monat" }).click();
  await expect(page.getByRole("button", { name: /1\. November$/ }).first()).toBeVisible();
  await expect(third).toBeHidden();

  await page.goto("/berichte?bericht=euer&jahr=2024&zeitraum=J");
  await expect(page.getByText("Homeoffice (Tagespauschale)").filter({ visible: true }).first()).toBeVisible();
});
