import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Navigation sieht anders aus als Filter: Belege, Fahrten, Homeoffice und Anlagen, Rechnungen und Abos sowie die Berichte wechselt man über unterstrichene
 * Bereichsreiter, die Einstellungen haben ein Seitenmenü (Handy: Auswahl „Bereich“). Der Menüpunkt darüber bleibt markiert.
 */
async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
}

const activeMenu = (page: Page) => page.locator("[data-sidebar=menu-button][data-active=true]");

test("Belege, Fahrten, Homeoffice und Anlagen: Bereichsreiter, Belege bleibt im Menü und in den Brotkrumen", async ({ page }) => {
  await login(page);
  await page.goto("/belege");
  const tabs = page.getByRole("navigation", { name: "Belege, Fahrten, Homeoffice und Anlagen" });
  await expect(tabs.locator("a[aria-current=page]")).toHaveText("Belege");
  await tabs.getByRole("link", { name: "Fahrten" }).click();
  await expect(page).toHaveURL(/\/fahrten$/);
  await expect(page.getByRole("heading", { level: 1, name: "Fahrten" })).toBeVisible();
  await expect(tabs.locator("a[aria-current=page]")).toHaveText("Fahrten");
  await expect(activeMenu(page)).toHaveText(/Belege/);
  await expect(page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", { name: "Belege" })).toBeVisible();
  // Anlagen sind ein Reiter (Entscheidung E3), Belege bleibt im Menü markiert
  await tabs.getByRole("link", { name: "Anlagen" }).click();
  await expect(page).toHaveURL(/\/anlagen$/);
  await expect(tabs.locator("a[aria-current=page]")).toHaveText("Anlagen");
  await expect(activeMenu(page)).toHaveText(/Belege/);
});

test("Rechnungen und Abos: Bereichsreiter, Rechnungen bleibt im Menü", async ({ page }) => {
  await login(page);
  await page.goto("/rechnungen");
  const tabs = page.getByRole("navigation", { name: "Rechnungen und Abos" });
  await tabs.getByRole("link", { name: "Abos" }).click();
  await expect(page).toHaveURL(/\/rechnungen\/abos$/);
  await expect(page.getByRole("heading", { level: 1, name: "Abos" })).toBeVisible();
  await expect(tabs.locator("a[aria-current=page]")).toHaveText("Abos");
  await expect(activeMenu(page)).toHaveText(/Rechnungen/);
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

test("Einstellungen: Seitenmenü mit Layouts, Einstellungen bleibt markiert", async ({ page }) => {
  await login(page);
  await page.goto("/einstellungen");
  const side = page.getByRole("navigation", { name: "Bereiche der Einstellungen" });
  await side.getByRole("link", { name: "Layouts" }).click();
  await expect(page).toHaveURL(/\/vorlagen$/);
  await expect(page.getByRole("navigation", { name: "Bereiche der Einstellungen" }).locator("a[aria-current=page]")).toHaveText("Layouts");
  await expect(activeMenu(page)).toHaveText(/Einstellungen/);
});

test("Einstellungen auf dem Handy: Auswahl „Bereich“ wechselt die Seite", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await login(page);
  await page.goto("/einstellungen");
  const select = page.getByLabel("Bereich der Einstellungen", { exact: true });
  await expect(select).toHaveValue("/einstellungen");
  await select.selectOption("/einstellungen/system");
  await expect(page).toHaveURL(/\/einstellungen\/system$/);
  await expect(page.getByLabel("Bereich der Einstellungen", { exact: true })).toHaveValue("/einstellungen/system");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await context.close();
});

test("Einstellungen: Wechsel mit offenen Änderungen fragt nach, jede Seite speichert für sich", async ({ page }) => {
  await login(page);
  await page.goto("/einstellungen/dokumente");
  const side = page.getByRole("navigation", { name: "Bereiche der Einstellungen" });
  const term = page.getByLabel("Zahlungsziel (Tage)");
  const before = await term.inputValue();
  // „form:visible“: Verlassene Seiten bleiben ausgeblendet im Dokument, ihre Speicherleiste zählt nicht
  await term.fill("19");
  await side.getByRole("link", { name: "Steuern" }).click();
  const ask = page.getByRole("alertdialog");
  await ask.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(term).toHaveValue("19");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText("Einstellungen gespeichert")).toBeVisible();
  await side.getByRole("link", { name: "Steuern" }).click();
  await expect(page).toHaveURL(/\/einstellungen\/steuern$/);
  await page.goto("/einstellungen/dokumente");
  await expect(term).toHaveValue("19");
  await term.fill(before);
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText("Einstellungen gespeichert")).toBeVisible();
  await expect(page.locator("form:visible .opacity-0").getByText("Noch nicht gespeichert")).toBeAttached();

  // Verwerfen beim Wechsel verwirft wirklich, auch wenn die Seite im Speicher bleibt
  await expect(term).toHaveValue(before);
  await term.fill("77");
  await side.getByRole("link", { name: "Steuern" }).click();
  await ask.getByRole("button", { name: "Nicht speichern" }).click();
  await expect(page).toHaveURL(/\/einstellungen\/steuern$/);
  await side.getByRole("link", { name: "Dokumente & Nummern" }).click();
  await expect(term).toHaveValue(before);

  // „Verwerfen“ führt zum gespeicherten Stand, nicht zu dem beim Öffnen der Seite
  const sw = page.getByRole("switch", { name: "Neue Angebote gegliedert beginnen" });
  const saved = page.getByRole("button", { name: "Speichern", exact: true });
  const start = await sw.getAttribute("aria-checked");
  const flipped = start === "true" ? "false" : "true";
  await sw.click();
  await saved.click();
  await expect(page.locator("form:visible .opacity-0").getByText("Noch nicht gespeichert")).toBeAttached();
  await term.fill("88");
  await page.getByRole("button", { name: "Verwerfen", exact: true }).click();
  await expect(term).toHaveValue(before);
  await expect(sw).toHaveAttribute("aria-checked", flipped);
  await sw.click();
  await saved.click();
  await expect(page.locator("form:visible .opacity-0").getByText("Noch nicht gespeichert")).toBeAttached();
});
