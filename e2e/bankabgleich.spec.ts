import Database from "better-sqlite3";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

// Alle Browser-Tests teilen sich eine Datenbank: nichts Offenes für die folgenden hinterlassen
test.afterAll(() => {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  db.exec("DELETE FROM VatPayment WHERE bankTransactionId LIKE 'e2e-tx-%'; DELETE FROM BankTransaction WHERE id LIKE 'e2e-tx-%'; DELETE FROM Receipt WHERE id LIKE 'e2e-bank-%'");
  db.close();
});

/** Zahlung am Beleg fragt nach dem Tag; im Bankabgleich steht je Umsatz eine Bestätigung, der Rest im Fuß. */
test("Beleg bezahlen und Bankumsätze zuordnen", async ({ page }) => {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  const at = "2026-11-01T12:00:00.000+00:00";
  for (const [id, name, gross] of [["e2e-bank-a", "Bankprobe Hosting", 23.8], ["e2e-bank-b", "Bankprobe Papier", 47.6]] as const)
    db.exec(`INSERT INTO Receipt (id, status, supplierName, receiptNumber, receiptDate, netAmount, taxAmount, taxRate, grossAmount, skr03Account, fileName, filePath, mimeType, fileSize, fileSha256, createdAt, updatedAt)
      VALUES ('${id}', 'BOOKED', '${name}', '${id.toUpperCase()}', '${at}', ${gross / 1.19}, ${gross - gross / 1.19}, 19, ${gross}, '4930', 'x.pdf', '', 'application/pdf', 0, '${id}', '${at}', '${at}')`);
  for (const [id, name, amount, purpose] of [
    ["e2e-tx-1", "Bankprobe Papier", -47.6, "Rechnung E2E-BANK-B"],
    ["e2e-tx-2", "Finanzamt Musterstadt", -812.4, "Umsatzsteuer Voranmeldung"],
    ["e2e-tx-3", "Privat Eingang", 5.01, "Erstattung Kino"],
  ] as const)
    db.exec(`INSERT INTO BankTransaction (id, hash, date, amount, currency, counterpartyName, purpose, status, createdAt, updatedAt) VALUES ('${id}', '${id}', '2026-11-05T12:00:00.000+00:00', ${amount}, 'EUR', '${name}', '${purpose}', 'UNMATCHED', '${at}', '${at}')`);
  db.close();

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  const main = page.locator("main");

  await page.goto("/belege");
  const row = main.getByRole("listitem").filter({ hasText: "Bankprobe Hosting" });
  await row.getByRole("button", { name: "Zahlung erfassen" }).click();
  const pay = page.getByRole("dialog", { name: "Zahlung erfassen" });
  await pay.getByLabel("Bezahlt am").fill("2026-11-03");
  await pay.getByRole("button", { name: "Zahlung buchen" }).click();
  await expect(pay).toBeHidden();
  const check = new Database(E2E_DB_URL.replace(/^file:/, ""), { readonly: true });
  expect(String((check.prepare("SELECT paidAt FROM Receipt WHERE id = 'e2e-bank-a'").get() as { paidAt: string }).paidAt)).toContain("2026-11-03");
  check.close();

  await page.goto("/bankabgleich");
  const card = (name: string) => main.getByRole("group", { name: new RegExp(name) });
  await expect(card("Bankprobe Papier").getByRole("button", { name: "Ignorieren" })).toBeVisible();
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await card("Finanzamt").getByRole("button", { name: "Als USt-Zahlung buchen" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Zahlung buchen" }).click();
  await expect(card("Finanzamt")).toHaveCount(0);
  await card("Privat Eingang").getByRole("button", { name: "Ignorieren" }).click();
  await expect(card("Privat Eingang")).toHaveCount(0);
  await card("Bankprobe Papier").getByRole("button", { name: "Zuordnen", exact: true }).click();
  await expect(card("Bankprobe Papier")).toHaveCount(0);
});
