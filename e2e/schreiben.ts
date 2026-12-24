import { expect, type Page } from "@playwright/test";

/** Handgriffe in der Schreibansicht am großen Bildschirm (editor/desktop) */
export const item = (page: Page, title: string | RegExp) => page.locator("[data-item]:visible").filter({ hasText: title });

export async function writeItem(page: Page, title: string, price: string, quantity?: string) {
  await page.getByRole("button", { name: /^(Erste Position|Position hinzufügen|Position ohne Abschnitt)/ }).filter({ visible: true }).first().click();
  await page.getByLabel("Bezeichnung", { exact: true }).fill(title);
  if (quantity) await page.getByLabel("Menge", { exact: true }).fill(quantity);
  await page.getByLabel(/^Einzelpreis/).fill(price);
  await page.keyboard.press("Escape");
}

/** Prüfen, dann festschreiben und bestätigen */
export async function finalize(page: Page) {
  await page.getByRole("button", { name: "Prüfen", exact: true }).click();
  await page.getByRole("button", { name: "Festschreiben", exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(/bekommt die Nummer/);
  await confirm.getByRole("button", { name: "Festschreiben", exact: true }).click();
}
