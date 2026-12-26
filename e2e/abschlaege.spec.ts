import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";
import { finalize, writeItem } from "./schreiben";

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);

/** Seite barrierefrei, nichts breiter als der Bildschirm; mit SHOTS=<Ordner> auch Bilder */
async function look(page: Page, name: string) {
  await axe(page);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png`, fullPage: true });
  }
}

/** Angebot ohne Zahlungsplan: freien Abschlag stellen, Zahlung erfassen, Schlussrechnung zieht ihn ab. */
test("Abschlag ohne Zahlungsplan bis zur Schlussrechnung", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  const customer = `Abschlag Probe ${Date.now().toString().slice(-5)} GmbH`;
  await page.goto("/kunden?neu");
  const sheet = page.getByRole("dialog");
  await sheet.locator("input[name=companyName]").fill(customer);
  await sheet.locator("input[name=street]").fill("Teststraße 1");
  await sheet.locator("input[name=zip]").fill("10115");
  await sheet.locator("input[name=city]").fill("Berlin");
  await sheet.getByRole("button", { name: /anlegen|speichern/i }).last().click();
  await expect(page.getByText(/Kunde K-\d+ angelegt/)).toBeVisible();

  await page.goto("/angebote/neu");
  await page.getByRole("button", { name: /^Kunde wählen/ }).click();
  await page.getByRole("complementary", { name: "Kunde" }).getByRole("combobox").first().click();
  await page.getByPlaceholder("Name, Nummer oder Ort suchen …").fill(customer);
  await page.getByRole("option", { name: new RegExp(customer) }).click();
  await page.keyboard.press("Escape");
  await writeItem(page, "Neue Website", "5000", "1");
  await finalize(page);
  await expect(page.getByRole("heading", { name: /^Angebot / })).toBeVisible();
  // Beim Festschreiben wechselt die Adresse erst nach der Überschrift von /neu zum Angebot
  await expect(page).toHaveURL(/\/angebote\/(?!neu)[a-z0-9]+$/);
  const quoteUrl = page.url();
  const card = page.locator("#abschlaege:visible");
  await look(page, "abschlag-1-leer");

  // Leeres Feld wird erklärt, nicht gesperrt
  await card.getByRole("button", { name: "Abschlag stellen" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Entwurf erstellen" }).click();
  await expect(dialog.getByText("Trag einen Anteil über 0 ein.")).toBeVisible();
  await dialog.getByLabel("Anteil in %").fill("30");
  await dialog.getByLabel("Anlass (optional)").fill("bei Auftrag");
  await expect(dialog.getByText("3.500,00 €")).toBeVisible();
  await look(page, "abschlag-2-dialog");
  await dialog.getByRole("button", { name: "Entwurf erstellen" }).click();
  await expect(page).toHaveURL(/\/rechnungen\/[a-z0-9]+$/);
  await expect(page.locator("[data-item]:visible").first()).toContainText("1. Abschlag bei Auftrag");
  await finalize(page);
  await expect(page.getByRole("heading", { name: /^Rechnung / })).toBeVisible();
  await page.locator("[data-primary]:visible", { hasText: "Zahlung erfassen" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Zahlung buchen" }).click();
  await expect(page.getByText("Bezahlt").filter({ visible: true }).first()).toBeVisible();

  // Zweiter Abschlag als Betrag, bleibt offen
  await page.goto(quoteUrl);
  await expect(card.getByText("Bezahlt", { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Weiterer Abschlag" }).click();
  await dialog.getByLabel("Art").click();
  await page.getByRole("option", { name: "Betrag" }).click();
  // Erst wenn die Liste zu ist und ihr Feld den Fokus zurückhat, sonst öffnet die Eingabetaste sie wieder
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(dialog.getByLabel("Art")).toBeFocused();
  await dialog.getByLabel("Betrag netto").fill("1000");
  await dialog.getByLabel("Betrag netto").press("Enter");
  await expect(page).toHaveURL(/\/rechnungen\/[a-z0-9]+$/);
  await finalize(page);
  await expect(page.getByRole("heading", { name: /^Rechnung / })).toBeVisible();
  await page.goto(quoteUrl);
  await expect(card.getByText("2 Abschläge gestellt")).toBeVisible();
  await expect(card.getByText(/Noch\s1\.190,00\s€\sbrutto offen/)).toBeVisible();
  await look(page, "abschlag-3-stand");

  // Zweiten Abschlag stornieren und korrigieren: Die Korrektur bleibt am Angebot und nennt die stornierte Rechnung
  await card.getByRole("link", { name: /-R-/ }).last().click();
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("menuitem", { name: /Stornorechnung erstellen/ }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await look(page, "storno-dialog");
  await page.getByRole("alertdialog").getByRole("button", { name: /Stornorechnung erstellen|Stornieren/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Korrigierte Rechnung/ }).click();
  await expect(page.getByText(/Korrektur zu/).filter({ visible: true }).first()).toBeVisible();
  await look(page, "korrektur-1-entwurf");
  await finalize(page);
  await expect(page.getByRole("heading", { name: /^Rechnung / })).toBeVisible();
  await expect(page.getByText("Korrektur zu Rechnung").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Aus Angebot").filter({ visible: true })).toBeVisible();
  await look(page, "korrektur-2-fertig");
  await page.goto(quoteUrl);
  await expect(card.getByText("2 Abschläge gestellt")).toBeVisible();
  await expect(page.getByText("(storniert)").filter({ visible: true })).toBeVisible();

  await card.getByRole("button", { name: "Schlussrechnung stellen" }).click();
  await expect(page).toHaveURL(/\/rechnungen\/[a-z0-9]+$/);
  await expect(page.locator("[data-item]:visible")).toHaveCount(3);
  await expect(page.locator("[data-item]:visible").nth(1)).toContainText("Abzüglich 1. Abschlagsrechnung");
});
