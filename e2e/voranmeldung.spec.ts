import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

const open = () => new Database(E2E_DB_URL.replace(/^file:/, ""));
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);

// Die Abgabe selbst bleibt stehen: VatFiling ist per GoBD-Trigger unlöschbar. Deshalb ein Monat, den kein anderer Test nutzt
test.afterAll(() => {
  const db = open();
  db.exec("DELETE FROM VatPayment WHERE periodKey LIKE '2025-0%'; DELETE FROM Receipt WHERE id = 'e2e-ust-r'");
  db.close();
});

/** Abgeben, festhalten, zahlen steht in einer Karte; der Jahresabschluss führt zu jedem fehlenden Monat. */
test("Voranmeldung abgeben und Jahresabschluss", async ({ page }) => {
  // Ein Wiederholungslauf nimmt den nächsten Monat, weil die erste Abgabe stehen bleibt
  const m = 2 + test.info().retry;
  const [short, long, next] = [["Feb.", "Februar", "März"], ["März", "März", "April"], ["Apr.", "April", "Mai"]][m - 2];
  const at = `2025-0${m}-10T12:00:00.000+00:00`;
  const db = open();
  db.exec(`INSERT INTO Receipt (id, status, supplierName, receiptNumber, receiptDate, paidAt, netAmount, taxAmount, taxRate, grossAmount, skr03Account, fileName, filePath, mimeType, fileSize, fileSha256, bookedAt, createdAt, updatedAt)
    VALUES ('e2e-ust-r', 'BOOKED', 'Ust-Probe', 'UST-1', '${at}', '${at}', 100, 19, 19, 119, '4930', 'x.pdf', '', 'application/pdf', 0, 'e2e-ust-r', '${at}', '${at}', '${at}')`);
  db.close();

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  const main = page.locator("main");

  // Jahresabschluss: jeder fehlende Monat einzeln, der Knopf sagt, was fehlt, statt gesperrt zu sein
  await page.goto("/berichte/jahresabschluss?jahr=2025");
  await main.getByRole("button", { name: "2025 abschließen" }).click();
  await expect(page.getByText(/Punkte offen/).first()).toBeVisible();
  await expect(main.getByRole("checkbox", { name: /Alle Belege aus 2025 da/ })).toBeFocused();
  await axe(page);
  await main.getByRole("link", { name: `Voranmeldung ${short} ansehen` }).click();

  // Betrag steht als Summe unter den Zeilen, daneben der Ablauf in drei Schritten
  await expect(main.getByText(`Umsatzsteuer-Voranmeldung · ${long} 2025`)).toBeVisible();
  await expect(main.getByRole("button", { name: /Das bekommst du zurück.*19,00/ })).toBeVisible();
  await expect(main.getByRole("button", { name: /Finanzamt erfassen/ })).toHaveCount(0);
  await axe(page);
  await main.getByRole("button", { name: "Als abgegeben markieren" }).click();
  await expect(main.getByText("Abgabe festgehalten")).toBeVisible();
  await main.getByRole("button", { name: "Erstattung vom Finanzamt erfassen" }).click();
  await main.getByLabel("Erstattet am").fill("2025-03-20");
  await main.getByRole("button", { name: "Erstattung erfassen", exact: true }).click();
  await expect(main.getByText(/erstattet 19,00/)).toBeVisible();

  // Löschen fragt nach und nennt die Folge
  const remove = main.getByRole("button", { name: "Eintrag vom 20.03.2025 löschen" });
  await remove.click();
  await expect(page.getByRole("alertdialog")).toContainText("zählt danach nicht mehr in der EÜR");
  await page.getByRole("alertdialog").getByRole("button", { name: "Abbrechen" }).click();
  await expect(remove).toBeFocused();
  await remove.click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Zahlung löschen" }).click();
  await expect(main.getByText(/erstattet 19,00/)).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Erstattung vom Finanzamt erfassen" })).toBeFocused();

  // Ein Monat weiter, wie in der Zeiterfassung
  await main.getByRole("button", { name: "Nächster Monat" }).click();
  await expect(main.getByText(`Umsatzsteuer-Voranmeldung · ${next} 2025`)).toBeVisible();

  // Fremder Zeitraum (Quartal bei Monatsabgabe): kein ELSTER-Ablauf, eine frühere Abgabe bleibt aber nachtragbar
  await page.goto("/berichte?bericht=ustva&jahr=2025&zeitraum=Q1");
  await expect(main.getByText("Du gibst monatlich ab.", { exact: false })).toBeVisible();
  await expect(main.getByRole("link", { name: "Datei für Mein ELSTER" }).filter({ visible: true })).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Als abgegeben markieren" }).filter({ visible: true })).toBeVisible();
  await main.getByRole("button", { name: "Nächstes Quartal" }).click();
  await expect(page).toHaveURL(/zeitraum=Q2/);

  // Der Stichtag folgt dem gewählten Jahr
  await page.goto("/berichte/jahresabschluss?jahr=2025");
  await expect(main.getByLabel("Liste mit Stichtag")).toHaveValue("2025-12-31");
  await main.getByRole("combobox", { name: "Jahr" }).click();
  await page.getByRole("option", { name: "2024" }).click();
  await expect(main.getByLabel("Liste mit Stichtag").filter({ visible: true })).toHaveValue("2024-12-31");
});
