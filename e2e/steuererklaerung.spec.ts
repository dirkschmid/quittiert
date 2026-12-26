import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
const exec = (sql: string) => {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  db.exec(sql);
  db.close();
};
const clean = () => exec("DELETE FROM Receipt WHERE id LIKE 'e2e-sf-%'");
const AT = "2026-02-10T12:00:00.000+00:00";
const receipt = (id: string, account: string, net: number, tax: number, rc: string | null = null) =>
  exec(`INSERT INTO Receipt (id, status, supplierName, receiptNumber, receiptDate, paidAt, netAmount, taxAmount, taxRate, grossAmount, skr03Account, reverseCharge, fileName, filePath, mimeType, fileSize, fileSha256, bookedAt, createdAt, updatedAt)
    VALUES ('e2e-sf-${id}', 'BOOKED', 'Probe ${id}', 'SF-${id}', '${AT}', '${AT}', ${net}, ${tax}, ${tax ? 19 : 0}, ${net + tax}, '${account}', ${rc ? `'${rc}'` : "NULL"}, 'x.pdf', '', 'application/pdf', 0, 'e2e-sf-${id}', '${AT}', '${AT}', '${AT}')`);

test.afterAll(clean);

/** Vom Jahresabschluss zur Ausfüllhilfe, Buchungen ansehen, Betrag kopieren. */
test("Ausfüllhilfe für die Steuererklärung", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  clean();
  receipt("miete", "4210", 1234.5, 234.56);
  receipt("essen", "4650", 100, 19);
  receipt("software", "4964", 60, 0, "EU");

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/berichte/jahresabschluss?jahr=2026");
  await page.getByRole("link", { name: "Ausfüllhilfe 2026 öffnen" }).click();
  await expect(page.getByRole("heading", { name: "Steuererklärung 2026", level: 1 })).toBeVisible();
  const main = page.locator("main").filter({ visible: true });
  await axe(page);
  for (const width of process.env.SHOTS ? [390, 1440] : []) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `${process.env.SHOTS}/steuererklaerung-${width}.png`, fullPage: true });
  }

  await main.getByRole("button", { name: /^Miete für Geschäftsräume/ }).click();
  await expect(page.getByRole("dialog").getByText("Probe miete")).toBeVisible();
  await page.keyboard.press("Escape");

  const copy = main.getByRole("button", { name: /^Zeile 40:/ });
  await copy.click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^\d+,\d{2}$/);
  await expect(copy).toHaveAccessibleName(/schon kopiert/);
  await expect(main.getByRole("button", { name: /^Zeile 64, nicht abziehbar/ })).toBeVisible();

  await page.goto("/berichte/steuererklaerung?jahr=2024");
  await expect(page.getByText(/kennt quittiert die Zeilen des Vordrucks nicht/).first()).toBeVisible();
});
