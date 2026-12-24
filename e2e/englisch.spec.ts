import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Englisch durchgehend: Ohne den Schalter „Dokumente auch auf Englisch“ gibt es keine englischen Felder. Mit ihm hat die
 * Leistung einen Umschalter DE | EN, ein englisches Angebot setzt die englische Fassung ein, und der Sprachwechsel
 * tauscht die Position mit.
 */
async function setEnglish(page: Page, on: boolean) {
  await page.goto("/einstellungen/dokumente");
  const sw = page.getByRole("switch", { name: "Dokumente auch auf Englisch" });
  if ((await sw.getAttribute("aria-checked")) !== String(on)) {
    await sw.click();
    await page.getByRole("button", { name: "Speichern", exact: true }).click();
    await expect(page.getByText(/gespeichert/i).first()).toBeVisible();
  }
}

test("Englisch: Schalter, Leistung mit englischer Fassung, englisches Angebot", async ({ page }) => {
  const name = `Logo-Workshop ${Date.now()}`;
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  await setEnglish(page, false);

  // Ohne Englisch: kein Umschalter im Dialog
  await page.goto("/einstellungen/leistungen");
  await page.getByRole("button", { name: "Leistung anlegen", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("group", { name: "Sprache der Texte" })).toHaveCount(0);
  await dialog.getByPlaceholder("z. B. Konzeption").fill(name);
  await dialog.getByPlaceholder("0,00").fill("480");
  await dialog.getByRole("button", { name: "Leistung anlegen" }).click();
  await expect(dialog).toBeHidden();

  try {
    await setEnglish(page, true);

    // Mit Englisch: Hinweis in der Liste, englische Fassung über den Umschalter
    await page.goto("/einstellungen/leistungen");
    const row = page.getByRole("listitem").filter({ hasText: name });
    await expect(row.getByText("EN fehlt")).toBeVisible();
    if (process.env.SHOT_DIR) await page.locator("main").screenshot({ path: `${process.env.SHOT_DIR}/leistungen-liste.png` });
    await row.getByText(name).click();
    await dialog.getByRole("radio", { name: /^EN/ }).click();
    await expect(dialog.getByText(name)).toBeVisible();
    await dialog.getByLabel("Bezeichnung (englisch)").fill("Logo workshop");
    if (process.env.SHOT_DIR) await dialog.screenshot({ path: `${process.env.SHOT_DIR}/leistung-en.png` });
    await dialog.getByRole("button", { name: "Speichern" }).click();
    await expect(dialog).toBeHidden();
    await expect(row.getByText("EN fehlt")).toHaveCount(0);

    // Englisches Angebot: die Leistung kommt auf Englisch, der Sprachwechsel tauscht sie
    await page.goto("/angebote/neu");
    await page.getByRole("button", { name: /Weitere Angaben/ }).click();
    await page.getByRole("radio", { name: "Englisch" }).click();
    await page.getByRole("button", { name: "Aus Leistungskatalog" }).click();
    await page.getByPlaceholder("Leistung suchen …").fill("Logo workshop");
    await page.getByRole("option", { name: /Logo workshop/ }).click();
    const title = page.locator("input[aria-label='Bezeichnung Position 1']:visible");
    await expect(title).toHaveValue("Logo workshop");
    await page.getByRole("radio", { name: "Deutsch" }).click();
    await expect(title).toHaveValue(name);
  } finally {
    await setEnglish(page, false);
  }
});
