import Database from "better-sqlite3";
import { expect, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

/** Dashboard: Handlungsbedarf gleich nach den Kennzahlen, Frage nach der Arbeitsweise als eine Zeile. */
test("Dashboard: Handlungsbedarf oben, Arbeitsweise in einer Zeile", async ({ page }) => {
  // Andere Tests speichern die Einstellungen und beantworten damit die Frage nach der Arbeitsweise: wieder offen setzen
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  db.exec("UPDATE CompanySettings SET workProfileAt = NULL");
  db.close();

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  await page.goto("/");

  const main = page.getByRole("main");
  const todos = main.getByText("Handlungsbedarf", { exact: true });
  const chart = main.getByText("Einnahmen und Ausgaben", { exact: true });
  await expect(todos).toBeVisible();
  // Das Diagramm wird wirklich gezeichnet (braucht eine feste Höhe)
  const surface = main.locator("svg.recharts-surface").first();
  await expect(surface).toBeVisible();
  expect((await surface.boundingBox())!.height).toBeGreaterThan(200);
  // Desktop: rechts neben der linken Spalte; Handy: über dem Diagramm
  expect((await todos.boundingBox())!.x).toBeGreaterThan((await chart.boundingBox())!.x);
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await todos.boundingBox())!.y).toBeLessThan((await chart.boundingBox())!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  await page.getByRole("button", { name: "Auswählen", exact: true }).click();
  await expect(page.getByRole("switch", { name: "Ich rechne nach Stunden ab" })).toBeFocused();
  await page.reload();
  await page.getByRole("button", { name: "Alles behalten" }).click();
  await expect(page.getByText(/Brauchst du alle Bereiche/)).toHaveCount(0);
  await page.reload();
  await expect(todos).toBeVisible();
  await expect(page.getByText(/Brauchst du alle Bereiche/)).toHaveCount(0);
});
