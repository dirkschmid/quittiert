import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Sicherung zurückspielen über die Oberfläche: herunterladen, danach etwas anlegen, zurückspielen, vergleichen,
 * rückgängig machen. Am Ende ist der Bestand wieder wie vorher, damit andere Tests nichts merken.
 */
const shot = async (page: Page, name: string) => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/zurueck-${name}.png` });
};
const main = (page: Page) => page.getByRole("main").filter({ visible: true });

test("Sicherung zurückspielen und rückgängig machen", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  const backup = { name: "buchhaltung-backup.zip", mimeType: "application/zip", buffer: await (await page.request.get("/api/system/backup")).body() };
  const name = `Nach der Sicherung ${Date.now()} GmbH`;
  await page.goto("/kunden");
  await main(page).getByRole("button", { name: /Kunden? anlegen/ }).first().click();
  const customer = page.getByRole("dialog");
  await customer.locator('input[name="companyName"]').fill(name);
  await customer.locator('input[name="street"]').fill("Weg 1");
  await customer.locator('input[name="zip"]').fill("10115");
  await customer.locator('input[name="city"]').fill("Berlin");
  await customer.getByRole("button", { name: "Kunde anlegen" }).click();
  await expect(main(page).getByText(name).first()).toBeVisible();

  await page.goto("/einstellungen/system");
  await main(page).getByRole("button", { name: "Sicherung zurückspielen" }).click();
  const dialog = page.getByRole("dialog", { name: "Sicherung zurückspielen" });
  await shot(page, "1-waehlen");

  // Falsche Datei: Hinweis am Feld, die richtige geht danach trotzdem
  await dialog.locator('input[type="file"]').setInputFiles({ name: "urlaub.zip", mimeType: "application/zip", buffer: Buffer.from("kein ZIP, nur Text") });
  await expect(dialog.getByText(/keine Sicherung von quittiert/)).toBeVisible();
  await dialog.locator('input[type="file"]').setInputFiles(backup);
  await expect(dialog.getByRole("columnheader", { name: /^Sicherung vom/ })).toBeVisible({ timeout: 30_000 });
  await shot(page, "2-vergleich");
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    const { violations } = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    await shot(page, `3-vergleich-${viewport.width}`);
  }
  await dialog.getByRole("button", { name: "Zurückspielen", exact: true }).click();

  await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
  await page.goto("/kunden");
  await expect(page.getByRole("heading", { level: 1, name: "Kunden" }).filter({ visible: true })).toBeVisible();
  await expect(main(page).getByText(name)).toHaveCount(0);

  await page.goto("/einstellungen/system");
  await expect(main(page).getByText("Vor dem Zurückspielen aufgehoben")).toBeVisible();
  await shot(page, "4-danach");
  await main(page).getByRole("button", { name: "Zurückholen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stand zurückholen" }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
  await page.goto("/kunden");
  await expect(main(page).getByText(name).first()).toBeVisible();

  // Aufräumen: Der aufgehobene Stand geht nur nach Rückfrage
  await page.goto("/einstellungen/system");
  await main(page).getByRole("button", { name: "Löschen", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stand löschen" }).click();
  await expect(main(page).getByText("Vor dem Zurückspielen aufgehoben")).toHaveCount(0);
});

test("Ohne Anmeldung nimmt der Server keine Sicherung an", async ({ playwright, baseURL }) => {
  const anonymous = await playwright.request.newContext({ baseURL });
  const res = await anonymous.post("/api/system/restore?id=test-ohne-anmeldung&offset=0&total=4", { data: Buffer.from("abcd"), headers: { "Content-Type": "application/octet-stream" } });
  expect(res.status()).toBe(401);
  await anonymous.dispose();
});
