import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { E2E_FRESH_STORAGE_DIR } from "../src/test/test-db";

/**
 * Erste zehn Minuten mit einer wirklich frischen Installation (eigener Server ohne Passwort und ohne Daten, siehe
 * playwright.config.ts): Einrichtung mit Code, Dashboard ohne falsche Annahmen, erste Rechnung vor und nach den
 * Firmendaten, Nummer mit dem Kürzel aus dem Firmennamen, ruhiger E-Rechnung-Check für normale Kunden.
 * Mit SHOT_DIR entstehen Bildschirmfotos jeder Station.
 */
let n = 0;
const shot = async (page: Page, name: string) => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/z${String(++n).padStart(2, "0")}-${name}.png`, fullPage: true });
};

test("Erste zehn Minuten: Einrichtung bis zur ersten Rechnung", async ({ page }) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`Seitenfehler: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 500) problems.push(`Server ${r.status()}: ${r.url()}`);
  });

  // ── Einrichtung: alles führt dorthin, der Code steht im Server-Protokoll (hier aus derselben Datei gelesen) ──
  await page.goto("/rechnungen");
  await expect(page).toHaveURL(/\/einrichtung$/);
  await expect(page.getByRole("heading", { name: "Willkommen" })).toBeVisible();
  await shot(page, "einrichtung");
  const code = readFileSync(path.resolve(E2E_FRESH_STORAGE_DIR, "config", "einrichtungscode.txt"), "utf8").trim();
  await page.getByLabel("Einrichtungs-Code").fill(code);
  await page.getByLabel("Neues Passwort").fill("Frisch-Passwort-2026");
  await page.getByLabel("Passwort wiederholen").fill("Frisch-Passwort-2026");
  await page.getByRole("button", { name: "Passwort festlegen und loslegen" }).click();

  // ── Dashboard ohne Firmendaten: Erste Schritte, keine Voranmeldung, Besteuerung offen, Stoppuhr klein ──
  await expect(page.getByText("Willkommen bei quittiert")).toBeVisible();
  await expect(page.getByText("0 von 5 erledigt")).toBeVisible();
  await expect(page.getByText(/USt-Voranmeldung/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Besteuerung noch festlegen" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Tätigkeit" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Stoppuhr starten" })).toBeVisible();
  await shot(page, "dashboard-leer");

  // ── Rechnung vor den Firmendaten: klarer Hinweis, keine ausgedachte Nummer ──
  await page.goto("/rechnungen/neu");
  await expect(page.getByText("Erst noch deine Firmendaten.")).toBeVisible();
  await expect(page.getByText(/voraussichtlich/)).toHaveCount(0);
  await shot(page, "rechnung-ohne-firmendaten");
  await page.getByRole("link", { name: "Firmendaten eintragen" }).click();
  await expect(page).toHaveURL(/\/einstellungen$/);

  // ── Firmendaten als Kleinunternehmerin (vorausgewählt) ──
  const field = (name: string) => page.locator(`input[name="${name}"]`);
  await field("companyName").fill("Studio Lina Berg");
  // Kürzel folgt dem Namen, solange es niemand selbst setzt
  await expect(field("companyShortCode")).toHaveAttribute("placeholder", "SLB");
  await expect(page.getByText(/SLB-R-\d{8}-0001/)).toBeVisible();
  await field("ownerName").fill("Lina Berg");
  await field("street").fill("Gartenweg 4");
  await field("zip").fill("04109");
  await field("city").fill("Leipzig");
  await field("email").fill("hallo@lina-berg.de");
  await field("taxNumber").fill("231/456/78901");
  await field("iban").fill("DE89 3704 0044 0532 0130 00");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText(/Firmeneinstellungen gespeichert/)).toBeVisible();

  await page.goto("/");
  await expect(page.getByText("3 von 5 erledigt")).toBeVisible();
  await expect(page.getByText(/Kleinunternehmer · ohne/)).toBeVisible();
  await expect(page.getByText(/USt-Voranmeldung/)).toHaveCount(0);
  await shot(page, "dashboard-mit-firmendaten");

  // ── Erste Rechnung: ohne USt, Nummer mit SLB, E-Rechnung-Check ruhig ──
  await page.goto("/rechnungen/neu");
  await expect(page.getByText("Erst noch deine Firmendaten.")).toHaveCount(0);
  await expect(page.getByText(/voraussichtlich SLB-R-/)).toBeVisible();
  await page.locator("button:visible", { hasText: "Oder Empfänger von Hand eintragen" }).click();
  await page.locator("input[placeholder='Firma / Name']:visible").fill("Café Morgenrot");
  await page.locator("input[placeholder='Straße & Hausnummer']:visible").fill("Markt 1");
  await page.locator("input[placeholder='PLZ']:visible").fill("04109");
  await page.locator("input[placeholder='Ort']:visible").fill("Leipzig");
  await page.locator("input[aria-label='Bezeichnung Position 1']:visible").fill("Logo-Entwurf");
  await page.getByLabel(/Einzelpreis/).first().fill("450");
  await page.getByRole("button", { name: "Festschreiben" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Festschreiben", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Rechnung SLB-R-\d{8}-0001/ })).toBeVisible();
  await expect(page.getByText("450,00 € brutto")).toBeVisible();
  // Ohne Leitweg-ID bleibt der E-Rechnung-Check ruhig: kein roter Hinweis
  await expect(page.getByText(/sonst normale PDF|^\d+ Hinweise?$/).first()).toBeVisible();
  await expect(page.getByText(/Punkte? bis zur E-Rechnung/)).toBeHidden();
  await shot(page, "erste-rechnung");

  expect(problems).toEqual([]);
});
