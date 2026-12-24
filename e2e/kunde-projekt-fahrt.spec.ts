import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

const open = () => new Database(E2E_DB_URL.replace(/^file:/, ""));
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);

// Alle Browser-Tests teilen sich eine Datenbank: nichts hinterlassen
test.afterAll(() => {
  const db = open();
  db.exec("DELETE FROM MileageTrip WHERE id = 'e2e-kpf-f' OR endLocation = 'Kpf-Ziel'; DELETE FROM Document WHERE customerId = 'e2e-kpf-k'; DELETE FROM Project WHERE id = 'e2e-kpf-p'; DELETE FROM Customer WHERE id = 'e2e-kpf-k'");
  db.close();
});

/** Vom Kunden aus schreiben, am Projekt Zeit erfassen, Fahrten wiederholen; Unwiderrufliches fragt nach. */
test("Kunde, Projekt und Fahrt: von dort aus weiterarbeiten", async ({ page }) => {
  const at = "2026-11-01T12:00:00.000+00:00";
  const db = open();
  db.exec(`INSERT INTO Customer (id, customerNumber, companyName, city, paymentTermDays, createdAt, updatedAt) VALUES ('e2e-kpf-k', 'K-KPF', 'Weiterarbeiten GmbH', 'Bremen', 30, '${at}', '${at}')`);
  db.exec(`INSERT INTO Project (id, customerId, name, createdAt, updatedAt) VALUES ('e2e-kpf-p', 'e2e-kpf-k', 'Kpf-Projekt', '${at}', '${at}')`);
  db.exec(`INSERT INTO MileageTrip (id, date, purpose, startLocation, endLocation, kilometers, ratePerKm, totalAmount, createdAt, updatedAt) VALUES ('e2e-kpf-f', '${at}', 'Workshop', 'Büro', 'Kpf-Ziel', 40, 0.3, 12, '${at}', '${at}')`);
  db.close();

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  const main = page.locator("main");

  // ── Kunde: Rechnung und Angebot mit eingetragenem Kunden ──
  await page.goto("/kunden/e2e-kpf-k");
  await axe(page);
  await main.getByRole("link", { name: "Rechnung schreiben" }).click();
  await expect(page).toHaveURL(/rechnungen\/neu\?kunde=/);
  await expect(main.getByText("Weiterarbeiten GmbH").filter({ visible: true }).first()).toBeVisible();
  // Speichern, zurück zum Kunden, noch eine Rechnung: leer und nicht der eben gespeicherte Entwurf (sonst entsteht ein Doppel)
  await main.getByRole("button", { name: /Betreff ergänzen/ }).filter({ visible: true }).click();
  await main.getByLabel("Betreff", { exact: true }).filter({ visible: true }).fill("Erster Entwurf");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page).toHaveURL(/rechnungen\/(?!neu)/);
  await page.getByRole("link", { name: "Kunden", exact: true }).filter({ visible: true }).first().click();
  await main.getByRole("link", { name: "Weiterarbeiten GmbH" }).filter({ visible: true }).click();
  await main.getByRole("link", { name: "Rechnung schreiben" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/rechnungen\/neu\?kunde=/);
  await expect(main.getByRole("button", { name: /Betreff ergänzen/ }).filter({ visible: true })).toBeVisible();

  await page.goto("/kunden/e2e-kpf-k");
  await main.getByRole("link", { name: "Angebot erstellen" }).click();
  await expect(page).toHaveURL(/angebote\/neu\?kunde=/);
  await expect(main.getByText("Weiterarbeiten GmbH").filter({ visible: true }).first()).toBeVisible();

  // ── Projekt: Zeit erfassen oben, Kunde als Link ──
  await page.goto("/projekte/e2e-kpf-p");
  await axe(page);
  await expect(main.getByRole("link", { name: "Weiterarbeiten GmbH" })).toHaveAttribute("href", "/kunden/e2e-kpf-k");
  await main.getByRole("button", { name: "Zeit erfassen" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();

  // ── Fahrt: wiederholen, Eigenbeleg und Löschen fragen nach ──
  await page.goto("/fahrten");
  const trip = main.getByRole("listitem").filter({ hasText: "Büro → Kpf-Ziel" });
  await trip.getByRole("button", { name: "Eigenbeleg" }).click();
  await expect(page.getByRole("alertdialog", { name: "Eigenbeleg erstellen?" })).toContainText("nichts mehr ändern");
  await page.getByRole("alertdialog").getByRole("button", { name: "Abbrechen" }).click();
  await expect(trip.getByRole("button", { name: "Eigenbeleg" })).toBeFocused();
  await trip.getByRole("button", { name: /Aktionen zur Fahrt/ }).click();
  await page.getByRole("menuitem", { name: "Nochmal erfassen" }).click();
  const form = page.getByRole("dialog", { name: "Fahrt erfassen" });
  await expect(form.getByLabel("Ziel")).toHaveValue("Kpf-Ziel");
  await form.getByRole("button", { name: "Fahrt erfassen" }).click();
  await expect(trip).toHaveCount(2);
  await trip.first().getByRole("button", { name: /Aktionen zur Fahrt/ }).click();
  await page.getByRole("menuitem", { name: "Löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Abbrechen" }).click();
  await expect(trip.first().getByRole("button", { name: /Aktionen zur Fahrt/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Löschen" }).click();
  await page.getByRole("alertdialog", { name: "Fahrt löschen?" }).getByRole("button", { name: "Fahrt löschen" }).click();
  await expect(trip).toHaveCount(1);
});
