import { expect, type Page, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

const login = async (page: Page) => {
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
};
const h1 = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
const nav = (page: Page, name: string) => page.getByRole("navigation", { name: "Hauptnavigation" }).getByRole("link", { name });
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};

test("Entwurf am Handy: jeder Weg hinaus fragt nach, nichts geht still verloren", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await nav(page, "Angebote").click();
  await expect(h1(page, "Angebote")).toBeVisible();
  await page.getByRole("link", { name: "Angebot erstellen" }).filter({ visible: true }).first().click();
  await expect(h1(page, "Angebot")).toBeVisible();
  const ask = page.getByRole("alertdialog", { name: "Änderungen speichern?" });
  // Am Handy steht jede Angabe auf einer eigenen Seite, die Zeile zeigt den Stand
  const subject = (text: string) => page.getByRole("button", { name: new RegExp(`^${text}`) }).filter({ visible: true });
  const write = async (text: string) => {
    await subject("Betreff und Einleitung").click();
    await page.getByRole("dialog").getByLabel("Betreff", { exact: true }).fill(text);
    await page.getByRole("dialog").getByRole("button", { name: "Fertig" }).click();
  };
  const save = page.getByRole("button", { name: /^Speichern/ }).filter({ visible: true });

  // Leer: kein Entwurf auf Vorrat, und Verlassen geht ohne Rückfrage
  await expect(save).toBeDisabled();

  // Eine Meldung (hier: Position entfernt) liegt über der Leiste, „Prüfen“ bleibt frei
  await page.getByRole("button", { name: "Position hinzufügen" }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByLabel("Bezeichnung", { exact: true }).fill("Kommt wieder weg");
  await page.getByRole("dialog").getByRole("button", { name: /entfernen/i }).click();
  const toast = page.locator("[data-sonner-toast]").first();
  await expect(toast).toContainText("Position entfernt");
  await expect
    .poll(async () => {
      const message = (await toast.boundingBox())!;
      const button = (await page.getByRole("button", { name: "Prüfen", exact: true }).filter({ visible: true }).boundingBox())!;
      return message.y + message.height <= button.y;
    })
    .toBe(true);
  await shot(page, "meldung-frei");

  await write("Probe ungespeichert");
  // Menü
  await nav(page, "Dashboard").click();
  await expect(ask).toBeVisible();
  await shot(page, "rueckfrage");
  await ask.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(subject("Probe ungespeichert")).toBeVisible();
  // Menü hinter „Mehr“ und Neu-Knopf
  await page.getByRole("button", { name: "Neu erstellen" }).click();
  await page.getByRole("menuitem", { name: /Fahrt|Kunde/ }).first().click();
  await expect(ask).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await ask.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(ask).toHaveCount(0);
  // Zurück-Taste
  await page.evaluate(() => window.history.back());
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(subject("Probe ungespeichert")).toBeVisible();
  // Zurück-Knopf der Seite, diesmal speichern
  await page.getByRole("link", { name: "Zurück zur Übersicht" }).click();
  await ask.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(h1(page, "Angebote")).toBeVisible();
  await expect(page.getByText("Entwurf gespeichert")).toBeVisible();

  // Über Zurück kommt derselbe Entwurf wieder: gespeichert, kein zweiter
  await page.goBack();
  await expect(subject("Probe ungespeichert")).toBeVisible();
  await expect(save).toBeDisabled();
  await page.goForward();
  await expect(h1(page, "Angebote")).toBeVisible();

  // Neues Angebot beginnt danach leer
  await page.getByRole("link", { name: "Angebot erstellen" }).filter({ visible: true }).first().click();
  await expect(h1(page, "Angebot")).toBeVisible();
  await expect(subject("Betreff und Einleitung")).toBeVisible();
  await write("Wird verworfen");
  await page.evaluate(() => window.history.back());
  await ask.getByRole("button", { name: "Nicht speichern" }).click();
  await expect(h1(page, "Angebote")).toBeVisible();
  await page.goForward();
  await expect(h1(page, "Angebot")).toBeVisible();
  await expect(subject("Betreff und Einleitung")).toBeVisible();
});

test("Suche und Abmelden fragen bei offenen Änderungen nach", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page);
  await page.goto("/rechnungen/neu");
  // Direkt nach dem Laden hört die Seite noch nicht zu: tippen, bis die Änderung angekommen ist
  await expect(async () => {
    if (!(await page.getByLabel("Betreff", { exact: true }).isVisible())) await page.getByRole("button", { name: /Betreff ergänzen/ }).click({ timeout: 1000 });
    await page.getByLabel("Betreff", { exact: true }).fill("");
    await page.getByLabel("Betreff", { exact: true }).fill("Probe Suche");
    await expect(page.getByText("Noch nicht gespeichert")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("option", { name: /Neues Angebot/ }).first().click();
  const ask = page.getByRole("alertdialog", { name: "Änderungen speichern?" });
  await expect(ask).toBeVisible();
  await shot(page, "rueckfrage-desktop");
  await ask.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(page).toHaveURL(/\/rechnungen\/neu$/);
  await page.getByRole("link", { name: "Angebote", exact: true }).first().click();
  await ask.getByRole("button", { name: "Nicht speichern" }).click();
  await expect(page).toHaveURL(/\/angebote$/);
});
