import { expect, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Einfaches Angebot für alle: Konditionen als Liste (Platzhalter schon ausgefüllt, eigener Punkt, entfernen),
 * in Teile gliedern und die Gliederung wieder auflösen.
 */
/** Bisherige Ansicht: bleibt über das Menü erreichbar */
test("Angebot: Konditionen als Liste, gliedern und auflösen", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/angebote/neu");
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("menuitem", { name: "Zur bisherigen Ansicht" }).click();
  await expect(page.getByRole("button", { name: "Zur neuen Ansicht" })).toBeVisible();
  // Festschreiben ohne Angaben: keine Rückfrage, sondern zum ersten offenen Feld
  await page.getByRole("button", { name: "Festschreiben" }).click();
  await expect(page.locator("[data-sonner-toast]").first()).toContainText("Wer bekommt das Angebot?");
  await expect(page.locator("[data-field=buyer]").getByRole("combobox").first()).toBeFocused();
  const conditions = page.locator('[data-field="extra-conditions"]');
  // Standard-Bausteine als Punkte, Platzhalter ausgefüllt statt {zahlungsziel}
  await expect(conditions.getByText("Zahlbar innerhalb von 14 Tagen nach Rechnungsdatum ohne Abzug.")).toBeVisible();
  await expect(conditions.getByText("{zahlungsziel}")).toHaveCount(0);
  await expect(conditions.getByText("**")).toHaveCount(0);

  // Eigener Punkt
  await conditions.getByRole("button", { name: "Eigener Punkt" }).click();
  await conditions.getByRole("textbox", { name: /^Titel von/ }).fill("Reisekosten");
  await conditions.getByRole("textbox", { name: /^Text von/ }).fill("Fahrten außerhalb Berlins nach Aufwand.");
  await conditions.getByRole("button", { name: "Fertig" }).click();
  await expect(conditions.getByText("Fahrten außerhalb Berlins nach Aufwand.")).toBeVisible();
  // Mitwirkung entfernen
  await conditions.getByRole("button", { name: "Mitwirkung entfernen" }).click();
  await expect(conditions.getByText(/Inhalte, Zugänge und Freigaben/)).toHaveCount(0);
  // Die Vorschau zeigt den neuen Punkt
  await expect(page.locator("[data-preview-page]").getByText("Fahrten außerhalb Berlins nach Aufwand.").first()).toBeVisible();
  if (process.env.SHOT_DIR) await conditions.screenshot({ path: `${process.env.SHOT_DIR}/konditionen.png` });

  // Einfaches Angebot: „Nicht enthalten“ eingeklappt; gliedern öffnet es
  await expect(page.getByLabel("Nicht enthalten")).toBeHidden();
  await page.locator("input[aria-label='Bezeichnung Position 1']:visible").fill("Workshop");
  await page.getByRole("button", { name: "In Teile gliedern" }).click();
  await expect(page.getByRole("textbox", { name: "Titel von Abschnitt A1" })).toBeVisible();
  await expect(page.getByLabel("Nicht enthalten")).toBeVisible();

  // Gliederung auflösen: wieder einfache Liste, Position bleibt
  await page.getByRole("button", { name: "Gliederung auflösen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Gliederung auflösen" }).click();
  await expect(page.getByRole("textbox", { name: "Titel von Abschnitt A1" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "In Teile gliedern" })).toBeVisible();
  await expect(page.locator("input[aria-label='Bezeichnung Position 1']:visible")).toHaveValue("Workshop");
  await expect(conditions.getByText("Fahrten außerhalb Berlins nach Aufwand.")).toBeVisible();
});
