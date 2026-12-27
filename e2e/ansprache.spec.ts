import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

const open = () => new Database(E2E_DB_URL.replace(/^file:/, ""));
const clean = () => {
  const db = open();
  db.exec("DELETE FROM Document WHERE customerId = 'e2e-ans-k'; DELETE FROM Customer WHERE id = 'e2e-ans-k'");
  db.close();
};
test.afterEach(clean);

async function check(page: Page, name: string) {
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} scrollt seitlich`).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).exclude("[data-document-preview]").analyze()).violations.map((v) => v.id)).toEqual([]);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/ansprache-${name}.png` });
}

/** Beim Kunden per Du und eigene Anrede einstellen, in der neuen Rechnung wiederfinden und dort ändern */
for (const [name, viewport] of [["1440", { width: 1440, height: 900 }], ["390", { width: 390, height: 844 }]] as const)
  test(`Ansprache per Du vom Kunden bis in die Rechnung · ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    clean();
    const at = "2026-11-01T12:00:00.000+00:00";
    const db = open();
    db.exec(`INSERT INTO Customer (id, customerNumber, companyName, contactName, createdAt, updatedAt) VALUES ('e2e-ans-k', 'K-ANS', 'Ansprache GmbH', 'Erika Muster', '${at}', '${at}')`);
    db.close();

    await page.goto("/login");
    await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Anmelden" }).click();
    await expect(page).not.toHaveURL(/login/);

    await page.goto("/kunden/e2e-ans-k");
    await page.getByRole("button", { name: "Bearbeiten" }).filter({ visible: true }).first().click();
    const dialog = page.getByRole("dialog");
    const own = dialog.getByLabel("Eigene Anrede (optional)");
    await expect(own).toHaveAttribute("placeholder", "Guten Tag Erika Muster,");
    await dialog.getByRole("radio", { name: "Per Du" }).click();
    await expect(own).toHaveAttribute("placeholder", "Hallo Erika,");
    await own.scrollIntoViewIfNeeded();
    await check(page, `kunde-${name}`);
    await own.fill("Liebe Erika,");
    await dialog.getByRole("button", { name: /Speichern/ }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator("main")).toContainText("Per Du · „Liebe Erika,“");

    // Neue Rechnung: Anrede und Standardtexte per Du
    await page.goto("/rechnungen/neu?kunde=e2e-ans-k");
    await page.getByRole("button", { name: /Betreff ergänzen|Betreff/ }).filter({ visible: true }).first().click();
    const salutation = page.getByLabel("Anrede", { exact: true }).filter({ visible: true });
    const intro = page.getByLabel("Einleitung", { exact: true }).filter({ visible: true });
    await expect(salutation).toHaveValue("Liebe Erika,");
    await expect(intro).toHaveAttribute("placeholder", /deinen Auftrag/);
    await check(page, `rechnung-${name}`);
    // Im einzelnen Dokument zurück auf Sie: Die eigene Anrede bleibt, der Standardtext wechselt
    await page.getByRole("radio", { name: "Per Sie" }).filter({ visible: true }).click();
    await expect(intro).toHaveAttribute("placeholder", /Ihren Auftrag/);
    await expect(salutation).toHaveValue("Liebe Erika,");
  });
