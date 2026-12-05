import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Navigation sieht anders aus als Filter: Belege und Fahrten sowie die Berichte wechselt man über unterstrichene
 * Bereichsreiter, die Einstellungen haben ein Seitenmenü (Handy: Auswahl „Bereich“). Der Menüpunkt darüber bleibt markiert.
 */
async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
}

const activeMenu = (page: Page) => page.locator("[data-sidebar=menu-button][data-active=true]");

test("Belege und Fahrten: Bereichsreiter, Belege bleibt im Menü und in den Brotkrumen", async ({ page }) => {
  await login(page);
  await page.goto("/belege");
  const tabs = page.getByRole("navigation", { name: "Belege und Fahrten" });
  await expect(tabs.locator("a[aria-current=page]")).toHaveText("Belege");
  await tabs.getByRole("link", { name: "Fahrten" }).click();
  await expect(page).toHaveURL(/\/fahrten$/);
  await expect(page.getByRole("heading", { level: 1, name: "Fahrten" })).toBeVisible();
  await expect(tabs.locator("a[aria-current=page]")).toHaveText("Fahrten");
  await expect(activeMenu(page)).toHaveText(/Belege/);
  await expect(page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", { name: "Belege" })).toBeVisible();
});

test("Berichte: Reiter behalten den Zeitraum, Jahresabschluss ist einer davon", async ({ page }) => {
  await login(page);
  const year = new Date().getFullYear();
  await page.goto(`/berichte?bericht=euer&jahr=${year}&zeitraum=J`);
  const tabs = page.getByRole("navigation", { name: "Berichte" });
  await expect(tabs.locator("a[aria-current=page]")).toHaveText("EÜR");
  await tabs.getByRole("link", { name: "Auswertungen" }).click();
  await expect(page).toHaveURL(new RegExp(`bericht=auswertungen&jahr=${year}&zeitraum=J`));
  await tabs.getByRole("link", { name: "Jahresabschluss" }).click();
  await expect(page).toHaveURL(new RegExp(`/berichte/jahresabschluss\\?jahr=${year}`));
  await expect(page.getByRole("navigation", { name: "Berichte" }).locator("a[aria-current=page]")).toHaveText("Jahresabschluss");
});

test("Einstellungen: Seitenmenü mit Vorlagen, Einstellungen bleibt markiert", async ({ page }) => {
  await login(page);
  await page.goto("/einstellungen");
  const side = page.getByRole("navigation", { name: "Bereiche der Einstellungen" });
  await side.getByRole("link", { name: "Vorlagen" }).click();
  await expect(page).toHaveURL(/\/vorlagen$/);
  await expect(page.getByRole("navigation", { name: "Bereiche der Einstellungen" }).locator("a[aria-current=page]")).toHaveText("Vorlagen");
  await expect(activeMenu(page)).toHaveText(/Einstellungen/);
});

test("Einstellungen auf dem Handy: Auswahl „Bereich“ wechselt die Seite", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await login(page);
  await page.goto("/einstellungen");
  const select = page.getByLabel("Bereich", { exact: true });
  await expect(select).toHaveValue("/einstellungen");
  await select.selectOption("/einstellungen/system");
  await expect(page).toHaveURL(/\/einstellungen\/system$/);
  await expect(page.getByLabel("Bereich", { exact: true })).toHaveValue("/einstellungen/system");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await context.close();
});
