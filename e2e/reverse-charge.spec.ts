import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

const open = () => new Database(E2E_DB_URL.replace(/^file:/, ""));
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
const shots = async (page: Page, name: string) => {
  for (const width of process.env.SHOTS ? [390, 1440] : []) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png` });
  }
};

/** Ein Monat, den kein anderer Test nutzt */
const AT = "2024-05-10T12:00:00.000+00:00";

test.afterAll(() => {
  const db = open();
  db.exec("DELETE FROM Receipt WHERE id LIKE 'e2e-rc-%'");
  db.close();
});

/** Rechnung ohne deutsche Umsatzsteuer: Sitz des Anbieters wählen, dann steht die Steuer in der Voranmeldung. */
test("Reverse Charge vom Beleg in die Voranmeldung", async ({ page }) => {
  const db = open();
  const add = (id: string, status: string, supplier: string, net: string, gross: number, text: string) =>
    db.exec(`INSERT INTO Receipt (id, status, supplierName, receiptDate, netAmount, taxAmount, taxRate, grossAmount, skr03Account, fileName, filePath, mimeType, fileSize, fileSha256, ocrSource, ocrConfidence, ocrText, createdAt, updatedAt)
    VALUES ('${id}', '${status}', '${supplier}', '${AT}', ${net}, ${gross}, '4964', 'x.pdf', '', 'application/pdf', 1, '${id}', 'pdf-text', 100, '${text}', '${AT}', '${AT}')`);
  add("e2e-rc-eu", "INBOX", "Software Ireland Ltd", "NULL, NULL, NULL", 100, "Software Ireland Ltd\nVAT ID IE6364992H\nReverse Charge");
  add("e2e-rc-us", "BOOKED", "Cloud Inc.", "50, 0, 0", 50, "Cloud Inc.\nReverse Charge applies");
  db.close();

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  // Vermerk und USt-IdNr. aus der EU erkannt: 0 % und Sitz sind vorgewählt
  await page.goto("/belege/e2e-rc-eu");
  const origin = page.getByRole("combobox", { name: /^Reverse Charge/ });
  await expect(origin).toContainText("Anbieter in der EU");
  await expect(page.getByText("Kommt in die Voranmeldung")).toBeVisible();
  await axe(page);
  await shots(page, "beleg");
  await page.getByRole("button", { name: /^Verbuchen/ }).filter({ visible: true }).first().click();
  await expect(page.getByText("Beleg verbucht").first()).toBeVisible();

  // Schon verbuchter Beleg ohne Angabe: Der Bericht nennt ihn
  await page.goto("/berichte?bericht=ustva&jahr=2024&zeitraum=M05");
  const missing = page.getByTestId("reverse-charge-open").filter({ visible: true });
  await expect(missing).toContainText("Cloud Inc.");
  await expect(missing).not.toContainText("Software Ireland");
  await axe(page);
  await shots(page, "bericht-offen");
  await missing.getByRole("link", { name: /Cloud Inc/ }).click();
  await origin.filter({ visible: true }).click();
  await page.getByRole("option", { name: /außerhalb der EU/ }).click();
  await page.getByRole("button", { name: /^Speichern/ }).filter({ visible: true }).first().click();
  await expect(page.getByText("Beleg gespeichert").first()).toBeVisible();

  await page.goto("/berichte?bericht=ustva&jahr=2024&zeitraum=M05");
  const main = page.locator("main");
  await expect(main.getByText("Einkäufe mit Reverse Charge, Anbieter in der EU").filter({ visible: true })).toBeVisible();
  await expect(main.getByRole("button", { name: /Kz 47/ }).filter({ hasText: "19,00" })).toBeVisible();
  await expect(main.getByRole("button", { name: /Kz 85/ }).filter({ hasText: "9,50" })).toBeVisible();
  await expect(main.getByRole("button", { name: /Kz 67/ }).filter({ hasText: "28,50" })).toBeVisible();
  await expect(main.getByRole("button", { name: /Kz 83/ }).first()).toContainText("0,00");
  await expect(missing).toHaveCount(0);
  await axe(page);
  await shots(page, "bericht");
});
