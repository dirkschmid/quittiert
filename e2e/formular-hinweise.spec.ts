import { expect, type Page, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

const newCustomer = async (page: Page, name: string) => {
  await page.goto("/kunden?neu=1");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Firmenname").fill(name);
  await dialog.getByRole("button", { name: /anlegen|speichern/i }).last().click();
  await expect(dialog).toHaveCount(0);
};

/** Fehlerhinweise gehen mit der Korrektur, und niemand rät den Kunden eines neuen Projekts. */
test("Neues Projekt: kein geratener Kunde, Hinweise verschwinden mit der Korrektur", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  await newCustomer(page, "Hinweis Eins GmbH");
  await newCustomer(page, "Hinweis Zwei GmbH");

  await page.goto("/projekte");
  await page.getByRole("button", { name: "Neues Projekt" }).filter({ visible: true }).first().click();
  const dialog = page.getByRole("dialog");
  const customer = dialog.getByRole("combobox", { name: "Kunde" });
  await expect(customer).toHaveText("Kunde auswählen …");
  await dialog.getByRole("button", { name: "Projekt anlegen" }).click();

  const missing = page.locator("[data-sonner-toast]").filter({ hasText: "Da fehlt noch etwas" });
  await expect(missing).toHaveCount(1);
  await expect(dialog.getByText("Name erforderlich")).toBeVisible();
  await expect(dialog.getByText("Kunde auswählen", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Projektname")).toBeFocused();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/projekt-fehlt.png` });

  await dialog.getByLabel("Projektname").fill("Hinweisprojekt");
  await expect(dialog.getByText("Name erforderlich")).toHaveCount(0);
  await expect(dialog.getByText("Kunde auswählen", { exact: true })).toBeVisible();
  await customer.click();
  await page.getByRole("option", { name: "Hinweis Zwei GmbH" }).click();
  await expect(dialog.getByText("Kunde auswählen", { exact: true })).toHaveCount(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/projekt-korrigiert.png` });
  await dialog.getByRole("button", { name: "Projekt anlegen" }).click();
  await expect(page.getByText("Projekt angelegt")).toBeVisible();
  await expect(missing).toHaveCount(0);
});
