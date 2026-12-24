import Database from "better-sqlite3";
import { expect, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Festgeschriebene, überfällige Rechnung: offener Betrag und Fälligkeit zuerst, Erinnerung erstellen, Zahlung aus der
 * Liste über denselben Dialog wie in der Rechnung, und ein Abo aus einer vorhandenen Rechnung.
 */
test("Festgeschriebene Rechnung: erinnern, Teilzahlung aus der Liste, Abo daraus anlegen und löschen", async ({ page }) => {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  const at = "2026-11-01T12:00:00.000+00:00";
  db.exec(`INSERT INTO Customer (id, customerNumber, companyName, createdAt, updatedAt) VALUES ('e2e-ansicht-k', 'K-ANSICHT', 'Ansicht Kunde GmbH', '${at}', '${at}')`);
  for (const [id, due] of [["e2e-ansicht-alt", "2026-11-15"], ["e2e-ansicht-neu", "2099-01-15"]]) {
    db.exec(`INSERT INTO Document (id, type, status, number, issueDate, dueDate, customerId, buyerName, netTotal, taxTotal, grossTotal, createdAt, updatedAt)
      VALUES ('${id}', 'INVOICE', 'OPEN', '${id.toUpperCase()}', '${at}', '${due}T12:00:00.000+00:00', 'e2e-ansicht-k', 'Ansicht Kunde GmbH', 100, 19, 119, '${at}', '${at}')`);
    db.exec(`INSERT INTO DocumentItem (id, documentId, position, title, quantity, unitCode, unitPrice, taxRate, lineNet) VALUES ('${id}-1', '${id}', 1, 'Wartung', 1, 'C62', 100, 19, 100)`);
    db.exec(`UPDATE Document SET finalizedAt = '${at}' WHERE id = '${id}'`);
  }
  db.close();

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  const main = page.locator("main");

  // ── Überfällig: Betrag und Frist oben, kein Statusmenü, Erinnerung mit PDF und Text ──
  await page.goto("/rechnungen/e2e-ansicht-alt");
  await expect(main.getByText(/Fällig am 15\.11\.2026, seit \d+ Tagen/)).toBeVisible();
  await expect(main.getByRole("button", { name: "Status", exact: true })).toHaveCount(0);
  await main.getByRole("button", { name: "Zahlungserinnerung erstellen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Erstellen" }).click();
  await expect(main.getByRole("link", { name: "PDF Erinnerung herunterladen" })).toBeVisible();
  await expect(main.getByText("Zahlungserinnerung erstellt")).toBeVisible();

  // ── Als versendet markieren, im Dialog zurücknehmen ──
  await main.getByRole("button", { name: "Als versendet markieren" }).click();
  await expect(main.getByText("Noch nicht als versendet markiert.")).toHaveCount(0);
  await expect(main.getByText("Versendet", { exact: true })).toBeVisible();
  await main.getByRole("button", { name: "Versenden", exact: true }).click();
  const send = page.getByRole("dialog", { name: "Per E-Mail versenden" });
  await send.getByRole("button", { name: "Zurücknehmen" }).click();
  await send.getByLabel("Versendet am").fill("2026-11-02");
  await send.getByRole("button", { name: "Als versendet markieren" }).click();
  await expect(send).toBeHidden();
  await expect(main.getByText("Noch nicht als versendet markiert.")).toHaveCount(0);

  // ── Liste: „Zahlung erfassen“ fragt erst nach Betrag und Datum ──
  await page.goto("/rechnungen?suche=E2E-ANSICHT-NEU");
  await main.getByRole("button", { name: "Zahlung erfassen" }).click();
  const pay = page.getByRole("dialog", { name: "Zahlung erfassen" });
  await pay.getByLabel("Zahlungsbetrag").fill("19");
  await pay.getByRole("button", { name: "Zahlung buchen" }).click();
  await expect(pay).toBeHidden();
  await page.goto("/rechnungen/e2e-ansicht-neu");
  await expect(main.getByText(/19,00\s€ von 119,00\s€ bezahlt/)).toBeVisible();
  await expect(main.getByRole("button", { name: "Zahlung entfernen" })).toBeVisible();

  // ── Abo aus einer vorhandenen Rechnung ──
  await page.goto("/rechnungen/abos");
  await main.getByRole("button", { name: "Neues Abo" }).click();
  await page.getByLabel("Rechnung suchen").fill("e2e-ansicht-neu");
  await page.getByRole("dialog").getByRole("link", { name: /Ansicht Kunde GmbH/ }).click();
  const abo = page.getByRole("dialog", { name: "Als Abo speichern" });
  await abo.getByLabel("Name", { exact: true }).fill("Abo Ansicht");
  await abo.getByRole("button", { name: "Abo anlegen" }).click();
  await expect(abo).toBeHidden();
  await expect(page).toHaveURL(/\/rechnungen\/e2e-ansicht-neu$/);

  // Zurück zur Liste ohne Neuladen: Der Auswahldialog ist zu, und dieselbe Rechnung öffnet „Als Abo speichern“ erneut
  await page.getByRole("button", { name: "Ansehen" }).click();
  await expect(page).toHaveURL(/\/rechnungen\/abos$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await main.getByRole("button", { name: "Neues Abo" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /E2E-ANSICHT-NEU/ }).click();
  await expect(abo).toBeVisible();
  await abo.getByRole("button", { name: "Abbrechen" }).click();
  await expect(abo).toBeHidden();

  // ── Löschen fragt nach ──
  await page.goto("/rechnungen/abos");
  await main.getByRole("button", { name: "Aktionen für Abo Ansicht" }).click();
  await page.getByRole("menuitem", { name: /Abo löschen/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Löschen" }).click();
  await expect(main.getByText("Abo Ansicht")).toHaveCount(0);
});
