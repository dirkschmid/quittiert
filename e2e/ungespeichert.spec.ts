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
  await expect(h1(page, "Neues Angebot")).toBeVisible();
  const ask = page.getByRole("alertdialog", { name: "Änderungen speichern?" });
  const subject = page.getByLabel("Betreff", { exact: true }).filter({ visible: true });
  const save = page.getByRole("button", { name: /^Speichern/ }).filter({ visible: true });

  // Leer: kein Entwurf auf Vorrat, und Verlassen geht ohne Rückfrage
  await expect(save).toBeDisabled();

  // Festschreiben ohne Angaben: keine Rückfrage, sondern zum ersten offenen Feld
  await page.getByRole("button", { name: "Festschreiben" }).click();
  const toast = page.locator("[data-sonner-toast]").first();
  await expect(toast).toContainText("Wer bekommt das Angebot?");
  await expect(page.locator("[data-field=buyer]").getByRole("combobox").first()).toBeFocused();
  await expect(page).toHaveURL(/\/angebote\/neu$/);
  // Die Meldung liegt über den Leisten: Speichern, Festschreiben und Menü bleiben frei
  await expect
    .poll(async () => {
      const message = (await toast.boundingBox())!;
      const button = (await page.getByRole("button", { name: "Festschreiben" }).boundingBox())!;
      return message.y + message.height <= button.y;
    })
    .toBe(true);
  await shot(page, "festschreiben-fehlt");

  await subject.fill("Probe ungespeichert");
  // Menü
  await nav(page, "Dashboard").click();
  await expect(ask).toBeVisible();
  await shot(page, "rueckfrage");
  await ask.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(subject).toHaveValue("Probe ungespeichert");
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
  await expect(subject).toHaveValue("Probe ungespeichert");
  // Zurück-Knopf der Seite, diesmal speichern
  await page.getByRole("link", { name: "Zurück zur Übersicht" }).click();
  await ask.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(h1(page, "Angebote")).toBeVisible();
  await expect(page.getByText("Entwurf gespeichert")).toBeVisible();

  // Über Zurück kommt derselbe Entwurf wieder: gespeichert, kein zweiter
  await page.goBack();
  await expect(subject).toHaveValue("Probe ungespeichert");
  await expect(save).toBeDisabled();
  await page.goForward();
  await expect(h1(page, "Angebote")).toBeVisible();

  // Neues Angebot beginnt danach leer
  await page.getByRole("link", { name: "Angebot erstellen" }).filter({ visible: true }).first().click();
  await expect(h1(page, "Neues Angebot")).toBeVisible();
  await expect(subject).toHaveValue("");
  await subject.fill("Wird verworfen");
  await page.evaluate(() => window.history.back());
  await ask.getByRole("button", { name: "Nicht speichern" }).click();
  await expect(h1(page, "Angebote")).toBeVisible();
  await page.goForward();
  await expect(h1(page, "Neues Angebot")).toBeVisible();
  await expect(subject).toHaveValue("");
});

test("Suche und Abmelden fragen bei offenen Änderungen nach", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page);
  await page.goto("/rechnungen/neu");
  // Direkt nach dem Laden hört die Seite noch nicht zu: tippen, bis die Änderung angekommen ist
  await expect(async () => {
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
