import Database from "better-sqlite3";
import { expect, test, type Page } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Erkannter Beleg → sofort „Verbuchen“, ohne etwas zu ändern. Die Texterkennung findet oft nur das Brutto oder ein Netto
 * ohne Versandkosten; Kleinunternehmer sehen Netto und Vorsteuer nicht und dürfen daran nicht scheitern.
 */
function sql(statement: string) {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  db.exec(statement);
  db.close();
}

function receipt(id: string, gross: number, net: number | null, tax: number | null, rate: number | null) {
  const detected = JSON.stringify({ grossAmount: gross.toFixed(2).replace(".", ","), ...(rate === null ? {} : { taxRate: String(rate) }) });
  sql(`INSERT INTO Receipt (id, status, supplierName, receiptDate, grossAmount, netAmount, taxAmount, taxRate, skr03Account, fileName, filePath, mimeType, fileSize, fileSha256, ocrSource, ocrText, ocrDetected, createdAt, updatedAt)
    VALUES ('${id}', 'INBOX', 'Laden ${id}', '2026-12-01T12:00:00.000+00:00', ${gross}, ${net}, ${tax}, ${rate}, '4930', 'x.pdf', '', 'application/pdf', 1, '${id}', 'ocr', 'Beleg', '${detected}', '2026-12-01T12:00:00.000+00:00', '2026-12-01T12:00:00.000+00:00')`);
}

async function book(page: Page) {
  await page.getByRole("button", { name: /^Verbuchen/ }).filter({ visible: true }).first().click();
  await expect(page.getByText("Beleg verbucht").first()).toBeVisible();
}

test("Erkannten Beleg ohne Änderung verbuchen", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  // Mit Umsatzsteuer, nur Brutto erkannt: 19 % angenommen, mit Hinweis
  receipt("e2e-brutto", 14.24, null, null, null);
  await page.goto("/belege/e2e-brutto");
  await expect(page.getByText(/Steuersatz nicht erkannt, 19 % angenommen/)).toBeVisible();
  await expect(page.getByText("Netto 11,97 € + Vorsteuer 2,27 €")).toBeVisible();
  await book(page);

  // US-Dollar: Betrag bleibt leer, der Hinweis nennt ihn und verschwindet mit dem Euro-Betrag
  sql(`INSERT INTO Receipt (id, status, supplierName, receiptDate, taxRate, skr03Account, fileName, filePath, mimeType, fileSize, fileSha256, ocrSource, ocrConfidence, ocrText, ocrDetected, createdAt, updatedAt)
    VALUES ('e2e-usd', 'INBOX', 'Shop LLC', '2026-12-01T12:00:00.000+00:00', 19, '4964', 'x.pdf', '', 'application/pdf', 1, 'e2e-usd', 'pdf-text', 100, 'Shop LLC\nTotal $17.85\nAmount due $17.85 USD', '{"taxRate":"19"}', '2026-12-01T12:00:00.000+00:00', '2026-12-01T12:00:00.000+00:00')`.replace(/\\n/g, "\n"));
  await page.goto("/belege/e2e-usd");
  const currencyHint = page.getByText("Betrag nicht in Euro: 17,85 USD");
  await expect(currencyHint).toBeVisible();
  for (const width of process.env.SHOTS ? [390, 1440] : []) {
    await page.setViewportSize({ width, height: 900 });
    await currencyHint.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `${process.env.SHOTS}/usd-${width}.png` });
  }
  await page.getByRole("button", { name: /^Verbuchen/ }).filter({ visible: true }).first().click();
  await expect(page.getByText("Bruttobetrag erforderlich").first()).toBeVisible();
  await page.getByLabel("Bruttobetrag", { exact: true }).fill("15,40");
  await expect(currencyHint).toHaveCount(0);
  await book(page);

  // Kleinunternehmer: Netto ohne Versandkosten und nur Brutto
  sql("UPDATE CompanySettings SET isSmallBusiness = 1");
  try {
    receipt("e2e-versand", 51.89, 42.05, 3.39, 7);
    receipt("e2e-ku-brutto", 14.24, null, null, null);
    for (const id of ["e2e-versand", "e2e-ku-brutto"]) {
      await page.goto(`/belege/${id}`);
      await expect(page.getByLabel("Betrag", { exact: true })).toBeVisible();
      await expect(page.getByText(/Steuersatz nicht erkannt/)).toHaveCount(0);
      await book(page);
    }
  } finally {
    sql("UPDATE CompanySettings SET isSmallBusiness = 0");
  }
});
