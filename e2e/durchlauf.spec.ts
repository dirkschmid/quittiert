import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { validateXRechnungXml } from "../src/lib/xrechnung-validator";
import { parseEInvoice } from "../src/lib/einvoice";
import { E2E_BACKUP_TOKEN, E2E_PASSWORD } from "../playwright.config";

/**
 * Kompletter Durchlauf auf der isolierten Testdatenbank:
 * Login → Kunde anlegen → Angebot schreiben → in Rechnung umwandeln → XRechnung herunterladen
 * → Rechnung stornieren → EÜR aufrufen → Backup herunterladen. Dabei dürfen weder Konsolen- noch Serverfehler auftreten.
 */
test.describe.configure({ mode: "serial" });

function watchErrors(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`Seitenfehler: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`Konsole: ${m.text()}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 500) problems.push(`Server ${r.status()}: ${r.url()}`);
  });
  return problems;
}

test("Durchlauf: Kunde → Angebot → Rechnung → XRechnung → Storno → EÜR", async ({ page }) => {
  const problems = watchErrors(page);
  const kunde = `E2E Testkunde ${Date.now().toString().slice(-5)} GmbH`;

  // ── Login (ungeschützte Seite leitet um) ──
  await page.goto("/kunden");
  await expect(page).toHaveURL(/\/login\?weiter=%2Fkunden/);
  for (const url of ["/api/search?q=test", "/api/system/backup", "/api/files/receipts/2026/11/beleg.png", "/api/files/logos/logo.jpg", "/api/berichte/steuerpaket"]) {
    const res = await page.request.get(url, { maxRedirects: 0 });
    expect(res.status(), `${url} ohne Anmeldung gesperrt`).toBe(401);
  }
  expect((await page.request.get("/pdf.worker.min.mjs")).status(), "statische Dateien bleiben erreichbar").toBe(200);
  // Backup-Schlüssel (nächtlicher Abruf durch das NAS): öffnet nur das Backup, sonst nichts
  const bearer = (t: string) => ({ headers: { Authorization: `Bearer ${t}` }, maxRedirects: 0 });
  expect((await page.request.get("/api/system/backup", bearer("falsch-" + E2E_BACKUP_TOKEN))).status()).toBe(401);
  expect((await page.request.get("/api/search?q=x", bearer(E2E_BACKUP_TOKEN))).status(), "Schlüssel öffnet keine anderen Endpunkte").toBe(401);
  const tokenBackup = await page.request.get("/api/system/backup", bearer(E2E_BACKUP_TOKEN));
  expect(tokenBackup.status()).toBe(200);
  expect((await tokenBackup.body()).subarray(0, 2).toString()).toBe("PK");
  await page.getByLabel("Passwort").fill("falsch-falsch");
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByText("Das Passwort stimmt nicht.")).toBeVisible();
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).toHaveURL(/\/kunden$/);

  // ── Kunde anlegen ──
  await page.goto("/kunden?neu");
  const sheet = page.getByRole("dialog");
  await sheet.locator("input[name=companyName]").fill(kunde);
  await sheet.locator("input[name=email]").fill("einkauf@e2e-test.de");
  await sheet.locator("input[name=street]").fill("Teststraße 1");
  await sheet.locator("input[name=zip]").fill("10115");
  await sheet.locator("input[name=city]").fill("Berlin");
  // XRechnung braucht eine Käuferreferenz (BT-10); bei Firmen z. B. die Bestellnummer
  await sheet.getByRole("button", { name: /Steuer & E-Rechnung/ }).click();
  await sheet.locator("input[name=buyerReference]").fill("PO-E2E-1");
  await sheet.getByRole("button", { name: /anlegen|speichern/i }).last().click();
  await expect(page.getByText(/Kunde K-\d+ angelegt/)).toBeVisible();

  // ── Angebot schreiben und abschließen ──
  await page.goto("/angebote/neu");
  await page.getByRole("combobox").filter({ hasText: "Kunde auswählen" }).click();
  await page.getByPlaceholder("Name, Nummer oder Ort suchen …").fill(kunde.slice(0, 18));
  await page.getByRole("option", { name: new RegExp(kunde.slice(0, 18)) }).click();
  await page.getByLabel("Bezeichnung Position 1").first().fill("Konzeption Website");
  await page.getByLabel("Menge").first().fill("8");
  await page.getByLabel("Einzelpreis netto").first().fill("120");
  await page.getByRole("button", { name: /Abschließen & senden/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Abschließen" }).click();
  await expect(page.getByRole("heading", { name: /Angebot ETG-A-\d{8}-\d{4}/ })).toBeVisible();

  // ── In Rechnung umwandeln und festschreiben ──
  await page.getByRole("button", { name: /In Rechnung umwandeln/ }).click();
  await expect(page).toHaveURL(/\/rechnungen\/[a-z0-9]+$/);
  await expect(page.getByLabel("Bezeichnung Position 1").first()).toHaveValue("Konzeption Website");
  await page.getByRole("button", { name: "Festschreiben" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Festschreiben", exact: true }).click();
  const heading = page.getByRole("heading", { name: /Rechnung ETG-R-\d{8}-\d{4}/ });
  await expect(heading).toBeVisible();
  const invoiceNumber = (await heading.innerText()).match(/ETG-R-\d{8}-\d{4}/)![0];

  // ── XRechnung herunterladen und prüfen ──
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: /XRechnung herunterladen/ }).click()]);
  expect(download.suggestedFilename()).toBe(`${invoiceNumber}.xml`);
  const xml = readFileSync((await download.path())!, "utf8");
  const parsed = parseEInvoice(xml);
  expect(parsed.number).toBe(invoiceNumber);
  expect(parsed.totals.net).toBe(960);
  const report = validateXRechnungXml(xml, { smallBusiness: parsed.taxes.every((t) => t.category === "E") });
  expect(report.issues.filter((i) => i.level === "error"), "XRechnung ohne Strukturfehler").toEqual([]);

  // ── Stornieren ──
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("menuitem", { name: /Stornorechnung erstellen/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /stornieren|Stornorechnung/i }).click();
  // Danach fragt die App, ob du zur Stornorechnung oder zu einer korrigierten Rechnung willst
  await page.getByRole("alertdialog", { name: /Storno ETG-S-\d{8}-\d{4} erstellt/ }).getByRole("button", { name: "Zur Stornorechnung" }).click();
  await expect(page.getByRole("heading", { name: /Stornorechnung ETG-S-\d{8}-\d{4}/ })).toBeVisible();

  // ── EÜR ──
  await page.goto(`/berichte?bericht=euer&jahr=${new Date().getFullYear()}&zeitraum=J`);
  await expect(page.getByText(/Vorläufiger (Gewinn|Verlust)/)).toBeVisible();
  await expect(page.getByText("Betriebseinnahmen").first()).toBeVisible();

  // ── Datensicherung & System ──
  await page.goto("/einstellungen/system");
  await expect(page.getByText("Systemzustand")).toBeVisible();
  await expect(page.getByText("Alles bereit.")).toBeVisible();
  const [backup] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Backup herunterladen" }).click()]);
  expect(backup.suggestedFilename()).toMatch(/^buchhaltung-backup-\d{4}-\d{2}-\d{2}\.zip$/);
  const zip = readFileSync((await backup.path())!);
  expect(zip.subarray(0, 4).toString("hex")).toBe("504b0304");
  expect(zip.includes(Buffer.from("storage/db/database.db"))).toBe(true);
  expect(zip.includes(Buffer.from(`storage/archive/`))).toBe(true);

  // ── Abmelden ──
  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(page).toHaveURL(/\/login/);

  expect(problems, "keine Konsolen- oder Serverfehler").toEqual([]);
});
