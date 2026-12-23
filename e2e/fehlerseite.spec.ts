import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

/** Seite lädt nicht → quittiert versucht es einmal selbst, danach deutsche Fehlerseite; ist der Grund behoben, hilft „Erneut versuchen“. */
function sql(statement: string) {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  db.exec(statement);
  db.close();
}

test("Fehlerseite: einmal von selbst neu laden, dann erneut versuchen", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  // Unbekannter Status: Die Datenbankabfrage der Seite scheitert auf dem Server
  sql(`INSERT INTO Receipt (id, status, supplierName, receiptDate, skr03Account, fileName, filePath, mimeType, fileSize, fileSha256, createdAt, updatedAt)
    VALUES ('e2e-defekt', 'KAPUTT', 'Defekt', '2026-12-01T12:00:00.000+00:00', '4930', 'x.pdf', '', 'application/pdf', 1, 'e2e-defekt', '2026-12-01T12:00:00.000+00:00', '2026-12-01T12:00:00.000+00:00')`);
  try {
    let loads = 0;
    page.on("request", (r) => {
      if (r.isNavigationRequest() && r.url().endsWith("/belege/e2e-defekt")) loads++;
    });
    await page.goto("/belege/e2e-defekt");
    await expect(page.getByRole("heading", { name: "Die Seite konnte nicht geladen werden" })).toBeVisible({ timeout: 20_000 });
    expect(loads).toBe(2);
    // Das Menü bleibt bedienbar
    await expect(page.getByRole("link", { name: "Zum Dashboard" })).toBeVisible();
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/err-${width}.png` });
    }
    sql("UPDATE Receipt SET status = 'INBOX' WHERE id = 'e2e-defekt'");
    await page.getByRole("button", { name: "Erneut versuchen" }).click();
    await expect(page.getByLabel("Lieferant")).toHaveValue("Defekt");
  } finally {
    sql("DELETE FROM Receipt WHERE id = 'e2e-defekt'");
  }
});
