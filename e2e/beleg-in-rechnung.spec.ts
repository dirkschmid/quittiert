import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

const SHOTS = process.env.SHOTS;
/** Ansicht bei beiden Breiten; `area` begrenzt die WCAG-Prüfung auf den neuen Teil (die ganze Seite prüft barrierefreiheit.spec) */
async function look(page: Page, name: string, area = "main", before?: () => Promise<void>) {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await before?.();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).include(area).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${width}.png` });
  }
}

/** Zwei verbuchte Belege: einer vom Beleg aus in eine neue Rechnung, der andere im Entwurf dazu. */
test("Beleg in eine Rechnung übernehmen", async ({ page }) => {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  const add = (id: string, name: string, net: number, gross: number) =>
    db.exec(`INSERT INTO Receipt (id, status, supplierName, receiptNumber, receiptDate, grossAmount, netAmount, taxAmount, taxRate, skr03Account, fileName, filePath, mimeType, fileSize, fileSha256, bookedAt, createdAt, updatedAt)
      VALUES ('${id}', 'BOOKED', '${name}', 'N-${id}', '2026-12-01T12:00:00.000+00:00', ${gross}, ${net}, ${gross - net}, 7, '4673', 'x.pdf', '', 'application/pdf', 1, '${id}', '2026-12-01T12:00:00.000+00:00', '2026-12-01T12:00:00.000+00:00', '2026-12-01T12:00:00.000+00:00')`);
  add("e2e-bahn-hin", "Bahn Hinfahrt", 100, 107);
  add("e2e-bahn-rueck", "Bahn Rückfahrt", 50, 53.5);
  db.close();

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/belege/e2e-bahn-hin");
  const take = page.getByRole("link", { name: "In Rechnung übernehmen" });
  await take.scrollIntoViewIfNeeded();
  await look(page, "beleg-frei");
  await take.click();
  await expect(page).toHaveURL(/rechnungen\/neu\?beleg=/);
  await expect(page.locator("[data-item]:visible").first()).toContainText("Fahrtkosten");

  const picker = page.getByRole("button", { name: "Beleg übernehmen" });
  const search = page.getByPlaceholder("Lieferant, Nummer oder Betrag …");
  await look(page, "beleg-auswahl", "[role=dialog]", async () => {
    if (await search.isVisible()) await page.keyboard.press("Escape");
    await expect(search).toBeHidden();
    await picker.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await picker.click();
    await expect(search).toBeVisible();
    await page.waitForTimeout(250); // Einblenden abwarten, sonst misst axe halbe Deckkraft
  });
  await expect(page.getByRole("option", { name: /Bahn Hinfahrt/ })).toHaveCount(0);
  await search.fill("Rückfahrt");
  await page.getByRole("option", { name: /Bahn Rückfahrt/ }).click();
  await expect(page.locator("[data-item]:visible").nth(1)).toContainText("Fahrtkosten");
  await look(page, "beleg-rechnung", "main", () => page.getByRole("button", { name: /Fahrtkosten/ }).filter({ visible: true }).last().evaluate((el) => el.scrollIntoView({ block: "center" })));

  await page.getByRole("button", { name: /speichern/i }).first().click();
  await expect(page).toHaveURL(/rechnungen\/(?!neu)[^/]+$/);
  await page.goto("/belege/e2e-bahn-hin");
  const open = page.getByRole("link", { name: "Rechnung öffnen" });
  await open.scrollIntoViewIfNeeded();
  await look(page, "beleg-weiterberechnet");
  await open.click();
  await expect(page.locator("[data-item]:visible").nth(1)).toContainText("Fahrtkosten");
});
