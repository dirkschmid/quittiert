import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

const SHOTS = process.env.SHOTS;

async function look(page: Page, name: string) {
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} scrollt seitlich`).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect.soft(violations.map((v) => `${name} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

/** Alte Rechnung und altes Angebot übernehmen: Kunde gleich dort anlegen, Positionen in normalen Feldern, Fehler am Feld */
for (const width of [390, 1440])
  test(`Altbeleg übernehmen bei ${width} px`, async ({ page }) => {
    const quote = width === 1440;
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/login");
    await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Anmelden" }).click();
    await expect(page).not.toHaveURL(/login/);
    await page.goto(`/altbeleg?art=${quote ? "angebot" : "rechnung"}`);
    const main = page.locator("main");
    const save = main.getByRole("button", { name: quote ? "Angebot übernehmen" : "Rechnung übernehmen" });
    await expect(main.getByRole("link", { name: quote ? "Zurück zu den Angeboten" : "Zurück zu den Rechnungen" })).toBeVisible();

    // Leer absenden: Hinweise stehen am Feld, der Fokus springt zum ersten
    await save.click();
    for (const hint of ["PDF fehlt", "Nummer fehlt", "Datum fehlt"]) await expect(main.getByText(hint, { exact: true })).toBeVisible();
    await expect(main.getByText("Einzelpreis muss größer als 0 sein")).toBeVisible();
    await expect(main.getByRole("button", { name: /PDF/ }).first()).toBeFocused();
    await look(page, `j1-fehler-${width}`);

    await main.getByLabel("Original-PDF").setInputFiles({ name: "Altes Original.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 Test") });
    await expect(main.getByText("PDF fehlt")).toHaveCount(0);
    await expect(main.getByText("Altes Original.pdf")).toBeVisible();

    await main.getByRole("button", { name: "Kunde anlegen" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/^Firmenname/).first().fill(`Altkunde ${width} GmbH`);
    await dialog.getByRole("button", { name: "Kunde anlegen" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(main.getByRole("combobox", { name: `Kunde: Altkunde ${width} GmbH` })).toBeVisible();

    await main.getByLabel(quote ? "Angebotsnummer" : "Rechnungsnummer").fill(`ALT-${width}`);
    await main.getByLabel(quote ? "Angebotsdatum" : "Rechnungsdatum").fill("2025-03-03");
    await main.getByLabel(quote ? "Gültig bis" : "Fällig am").fill("2025-03-17");
    if (!quote) {
      await main.getByRole("radio", { name: "Bezahlt" }).click();
      await main.getByLabel("Bezahlt am").fill("2025-03-10");
    } else await main.getByRole("radio", { name: "Angenommen" }).click();

    const first = main.getByRole("group", { name: "Position 1", exact: true });
    await first.getByLabel("Bezeichnung").fill("Konzeption");
    await first.getByLabel("Menge", { exact: true }).fill("2,5");
    await first.getByRole("combobox", { name: "Einheit" }).click();
    await page.getByRole("option", { name: "Stunde" }).click();
    await first.getByLabel("Einzelpreis in €").fill("100");
    await main.getByRole("button", { name: "Position", exact: true }).click();
    const second = main.getByRole("group", { name: "Position 2", exact: true });
    await expect(second.getByLabel("Bezeichnung")).toBeFocused();
    await second.getByLabel("Bezeichnung").fill("Nachtrag");
    await second.getByLabel("Einzelpreis in €").fill("40");
    if (quote) await second.getByRole("switch", { name: /Unverbindlich/ }).click();
    await expect(main.getByText(quote ? "250,00 €" : "290,00 €", { exact: true })).toBeVisible();
    if (!quote) expect((await save.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await look(page, `j2-ausgefuellt-${width}`);

    await save.click();
    await expect(page).toHaveURL(quote ? /\/angebote\/(?!neu)./ : /\/rechnungen\/(?!neu)./);
    await expect(page.getByText(`ALT-${width}`).filter({ visible: true }).first()).toBeVisible();
    await expect(page.locator("main").getByText(quote ? "250,00 €" : "290,00 €").filter({ visible: true }).first()).toBeVisible();
  });
