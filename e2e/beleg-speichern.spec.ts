import Database from "better-sqlite3";
import { expect, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

/** Verbuchter Beleg: ⌘S speichert und lässt ihn offen, „Speichern“ führt zurück zur Übersicht mit demselben Filter. */
test("Verbuchten Beleg speichern: zurück zur Übersicht, Filter bleibt", async ({ page }) => {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  db.exec(`INSERT INTO Receipt (id, status, supplierName, receiptDate, grossAmount, netAmount, taxAmount, taxRate, skr03Account, fileName, filePath, mimeType, fileSize, fileSha256, bookedAt, createdAt, updatedAt)
    VALUES ('e2e-speichern', 'BOOKED', 'Laden Speichern', '2026-12-01T12:00:00.000+00:00', 119, 100, 19, 19, '4930', 'x.pdf', '', 'application/pdf', 1, 'e2e-speichern', '2026-12-01T12:00:00.000+00:00', '2026-12-01T12:00:00.000+00:00', '2026-12-01T12:00:00.000+00:00')`);
  db.close();

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/belege");
  const filter = page.getByRole("tab", { name: /^Offen/ });
  await filter.click();
  await page.getByRole("link", { name: /Laden Speichern/ }).first().click();
  await expect(page).toHaveURL(/\/belege\/e2e-speichern$/);

  const number = page.getByLabel("Belegnummer");
  const save = page.getByRole("button", { name: "Speichern", exact: true });
  await number.fill("A-1");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Beleg gespeichert").first()).toBeVisible();
  await expect(save).toBeDisabled();
  await expect(page).toHaveURL(/\/belege\/e2e-speichern$/);

  await number.fill("A-2");
  await save.click();
  await expect(page).toHaveURL(/\/belege$/);
  await expect(filter).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: /Laden Speichern/ }).first()).toBeVisible();
});
