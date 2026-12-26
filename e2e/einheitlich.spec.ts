import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/** Gleiches sitzt überall gleich (DESIGN_PRINCIPLES §1a, §7a): Hauptaktion, Titel, Rückweg und „nicht gefunden“ */
async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
}
const h1 = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true }).filter({ visible: true });

test("Hauptaktion steht am großen Bildschirm im Seitenkopf, genau einmal", async ({ page }) => {
  await login(page);
  for (const [href, title, action] of [
    ["/kunden", "Kunden", "Kunde anlegen"],
    ["/projekte", "Projekte", "Neues Projekt"],
    ["/fahrten", "Fahrten", "Fahrt erfassen"],
    ["/einstellungen/leistungen", "Leistungskatalog", "Leistung anlegen"],
  ] as const) {
    await page.goto(href);
    await expect(h1(page, title)).toBeVisible();
    const button = page.locator("[data-header-slot]").getByRole("button", { name: action });
    await expect(button).toBeVisible();
    await expect(page.getByRole("main").getByRole("button", { name: action, exact: true }).filter({ visible: true })).toHaveCount(1);
    await button.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  }
  // Im gemeinsamen Rahmen bleibt kein Knopf des vorigen Bereichs stehen, auch nicht nach „Zurück“
  const slot = page.locator("[data-header-slot]").filter({ visible: true }).getByRole("button");
  await page.getByRole("navigation", { name: "Bereiche der Einstellungen" }).getByRole("link", { name: "Textbausteine" }).click();
  await expect(h1(page, "Textbausteine")).toBeVisible();
  await expect(slot).toHaveText(["Baustein anlegen"]);
  await page.goBack();
  await expect(h1(page, "Leistungskatalog")).toBeVisible();
  await expect(slot).toHaveText(["Leistung anlegen"]);
});

test("Handy: Hauptaktion auf der Kundenseite liegt unten, der Name bricht um", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await login(page);
  await page.goto("/kunden");
  await page.getByRole("main").locator('li a[href^="/kunden/"]').first().click();
  const write = page.getByRole("link", { name: "Rechnung schreiben" }).filter({ visible: true });
  await expect(write).toBeVisible();
  const box = (await write.boundingBox())!;
  expect(box.y).toBeGreaterThan(600);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.height).toBeGreaterThanOrEqual(36);
  await expect(page.getByRole("link", { name: "Zurück zu den Kunden" })).toBeVisible();
  await context.close();
});

test("Unbekannte Adresse und gelöschter Eintrag: deutscher Hinweis mit Weg zurück", async ({ page }) => {
  await login(page);
  for (const url of ["/gibt-es-nicht", "/kunden/gibt-es-nicht"]) {
    await page.goto(url);
    await expect(h1(page, "Diese Seite gibt es nicht")).toBeVisible();
    await page.getByRole("link", { name: "Zum Dashboard" }).click();
    await expect(h1(page, "Dashboard")).toBeVisible();
  }
});
