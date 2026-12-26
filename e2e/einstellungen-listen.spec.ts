import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);

test.afterAll(() => {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  db.exec("DELETE FROM ServiceItem WHERE title = 'Listenprobe Leistung'; DELETE FROM ConditionBlock WHERE title = 'Listenprobe Baustein'");
  db.close();
});

/** Endgültiges Löschen fragt nach; Regeln und Begriffe lassen sich durchsuchen. */
test("Leistungen, Textbausteine und Hilfe", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  const main = page.locator("main");
  const dialog = page.getByRole("dialog");
  const ask = page.getByRole("alertdialog");

  await page.goto("/einstellungen/leistungen");
  await main.getByRole("button", { name: "Leistung anlegen" }).filter({ visible: true }).first().click();
  await dialog.getByLabel("Bezeichnung").fill("Listenprobe Leistung");
  await dialog.locator("#svc-rate").fill("80");
  await page.keyboard.press("Enter");
  const actions = main.getByRole("button", { name: "Aktionen zu Listenprobe Leistung" });
  await actions.click();
  await page.getByRole("menuitem", { name: "Löschen" }).click();
  await ask.getByRole("button", { name: "Abbrechen" }).click();
  await expect(actions).toBeFocused();
  await actions.click();
  await page.getByRole("menuitem", { name: "Löschen" }).click();
  await ask.getByRole("button", { name: "Leistung löschen" }).click();
  await expect(actions).toHaveCount(0);

  await page.goto("/einstellungen/textbausteine");
  await main.getByRole("button", { name: "Baustein anlegen" }).filter({ visible: true }).first().click();
  await dialog.getByLabel("Titel").fill("Listenprobe Baustein");
  await dialog.getByLabel("Text", { exact: true }).fill("Zahlbar in");
  await dialog.getByRole("button", { name: "Zahlungsziel in Tagen" }).click();
  await expect(dialog.getByLabel("Text", { exact: true })).toHaveValue("Zahlbar in {zahlungsziel}");
  await axe(page);
  await dialog.getByRole("button", { name: "Baustein anlegen" }).click();
  await main.getByRole("button", { name: "Listenprobe Baustein: Aktionen" }).click();
  await page.getByRole("menuitem", { name: "Löschen" }).click();
  await expect(ask).toContainText("behalten ihren Text");
  await ask.getByRole("button", { name: "Baustein löschen" }).click();
  await expect(main.getByText("Listenprobe Baustein")).toHaveCount(0);

  await page.goto("/hilfe/wie-die-app-rechnet");
  const rule = main.getByRole("heading", { name: "Festschreiben sperrt das Dokument" });
  await expect(rule).toBeHidden();
  await main.getByRole("button", { name: /^Rechnungen und Steuern/ }).click();
  await expect(rule).toBeVisible();
  await axe(page);
  await main.getByLabel("Regeln durchsuchen").fill("xyzxyz");
  await expect(main.getByText(/Nichts zu „xyzxyz“/)).toBeVisible();
  await main.getByLabel("Regeln durchsuchen").fill("festschreiben sperrt");
  await expect(rule).toBeVisible();

  // Ein Lesezeichen auf einen Abschnitt klappt ihn auf
  await page.goto("/hilfe");
  await page.goto("/hilfe/wie-die-app-rechnet#anzeige");
  await expect(main.locator("#anzeige button")).toHaveAttribute("aria-expanded", "true");

  await page.goto("/hilfe");
  await main.getByLabel("Begriffe durchsuchen").fill("kleinunternehmer");
  await expect(main.getByText(/^\d+ gefunden$/)).toBeAttached();
  await axe(page);
});
