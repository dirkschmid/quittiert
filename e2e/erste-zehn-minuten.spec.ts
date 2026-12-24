import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { E2E_FRESH_STORAGE_DIR } from "../src/test/test-db";

/**
 * Erste zehn Minuten mit einer wirklich frischen Installation (eigener Server ohne Passwort und ohne Daten, siehe
 * playwright.config.ts): Einrichtung mit Code, Einrichtungsassistent in vier Schritten, Bereiche nach Arbeitsweise,
 * Nummer mit dem Kürzel aus dem Firmennamen, ruhiger E-Rechnung-Check für normale Kunden.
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

  // ── Einrichtungsassistent (E5): alles führt dorthin, bis Firmendaten da sind ──
  await expect(page).toHaveURL(/\/einrichten$/);
  await expect(page.getByRole("heading", { level: 1, name: "Einrichten" })).toBeVisible();
  await page.goto("/rechnungen/neu");
  await expect(page).toHaveURL(/\/einrichten$/);
  await shot(page, "einrichten-firma");
  const field = (name: string) => page.locator(`input[name="${name}"]`);
  // Pflichtfelder fehlen: Fehler am Feld, kein Weiter
  await page.getByRole("button", { name: "Weiter" }).click();
  await expect(page.getByText(/Firmenname/).first()).toBeVisible();
  await expect(page.getByText("Schritt 1 von 4")).toBeVisible();
  await field("companyName").fill("Studio Lina Berg");
  await field("street").fill("Gartenweg 4");
  await field("zip").fill("04109");
  await field("city").fill("Leipzig");
  await field("email").fill("hallo@lina-berg.de");
  await field("taxNumber").fill("231/456/78901");
  await page.getByRole("button", { name: "Weiter" }).click();
  // Steuern: Kleinunternehmer ist vorausgewählt
  await expect(page.getByText("Schritt 2 von 4")).toBeVisible();
  await shot(page, "einrichten-steuern");
  await page.getByRole("button", { name: "Weiter" }).click();
  // Bank: ausfüllen (ließe sich mit „Später“ überspringen)
  await expect(page.getByText("Schritt 3 von 4")).toBeVisible();
  await field("iban").fill("DE89 3704 0044 0532 0130 00");
  await page.getByRole("button", { name: "Weiter" }).click();
  // Arbeitsweise: kein Auto, keine Abos
  await expect(page.getByText("Schritt 4 von 4")).toBeVisible();
  await page.getByRole("switch", { name: "Ich fahre mit dem eigenen Auto zu Kunden" }).click();
  await page.getByRole("switch", { name: "Ich stelle regelmäßig gleiche Rechnungen" }).click();
  await shot(page, "einrichten-arbeitsweise");
  await page.getByRole("button", { name: "Fertig" }).click();

  // ── Dashboard: eingerichtet, Kleinunternehmer, keine Voranmeldung; Fahrten und Abos ausgeblendet ──
  await expect(page).toHaveURL(/\/(\?willkommen=1)?$/);
  await expect(page.getByText(/Kleinunternehmer · ohne/)).toBeVisible();
  await expect(page.getByText(/USt-Voranmeldung/)).toHaveCount(0);
  await expect(page.getByText("3 von 5 erledigt")).toBeVisible();
  // Nur die offenen Schritte, vor der ersten Rechnung ganz oben
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /^Layout/ })).toBeVisible();
  await expect(main.getByRole("link", { name: /^Firmendaten/ })).toHaveCount(0);
  const top = async (text: string) => (await main.getByText(text, { exact: true }).first().boundingBox())!.y;
  expect(await top("3 von 5 erledigt")).toBeLessThan(await top("Handlungsbedarf"));
  await shot(page, "dashboard-eingerichtet");
  await page.goto("/belege");
  await expect(page.getByRole("navigation", { name: "Belege, Fahrten und Anlagen" }).getByRole("link", { name: "Fahrten" })).toHaveCount(0);
  await page.goto("/rechnungen");
  // Nur noch ein Reiter übrig: die Reiterzeile entfällt
  await expect(page.getByRole("navigation", { name: "Rechnungen und Abos" })).toHaveCount(0);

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
  await expect(page.getByText("Noch offen").locator("..")).toContainText("450,00 €");
  // Ohne Leitweg-ID bleibt der E-Rechnung-Check ruhig: kein roter Hinweis
  await expect(page.getByText(/sonst normale PDF|^\d+ Hinweise?$/).first()).toBeVisible();
  await expect(page.getByText(/Punkte? bis zur E-Rechnung/)).toBeHidden();
  await shot(page, "erste-rechnung");

  // ── Nach der ersten Rechnung rücken die Schritte hinter Kennzahlen und Handlungsbedarf ──
  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(main.getByText("3 von 5 erledigt")).toBeVisible();
  expect(await top("3 von 5 erledigt")).toBeGreaterThan(await top("Handlungsbedarf"));

  expect(problems).toEqual([]);
});
