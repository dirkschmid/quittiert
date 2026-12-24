import { expect, test } from "@playwright/test";
import { extractPdfTextFromBuffer } from "../src/lib/pdf-text-core";
import { QUOTE_YAML_EXAMPLE } from "../src/lib/quote-yaml-example";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Claude-Chat-Workflow: mehrteiliges Angebot als YAML importieren → prüfen → abschließen → PDF mit Teilen,
 * Richtwerten und „Nicht enthalten“ → Teilrechnung nur für B1 und C1.
 * Mit SCREENSHOT_DIR=… werden Editor, Angebot und Rechnung zusätzlich als Bilder abgelegt.
 */
/** Erweiterte Funktionen in den Einstellungen ein- oder ausschalten */
async function setAdvanced(page: import("@playwright/test").Page, on: boolean) {
  await page.goto("/einstellungen/arbeitsweise");
  const sw = page.getByRole("switch", { name: "Erweiterte Funktionen einblenden" });
  if ((await sw.getAttribute("aria-checked")) !== String(on)) {
    await sw.click();
    await page.getByRole("button", { name: "Speichern", exact: true }).click();
    await expect(page.getByText(/gespeichert/i).first()).toBeVisible();
  }
}

test("YAML-Angebot: Import → Abschluss → PDF → Teilrechnung B1 + C1", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`Seitenfehler: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 500) problems.push(`Server ${r.status()}: ${r.url()}`);
  });
  const shot = async (name: string) => {
    if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/${name}.png`, fullPage: true });
  };
  // Eigener Kunde je Lauf, damit der Import ihn sicher neu anlegt
  const code = `Y${Date.now().toString().slice(-4)}`.slice(0, 5);
  const yaml = QUOTE_YAML_EXAMPLE.replace("kuerzel: VMU", `kuerzel: ${code}`).replace("Verein Muster e. V.", `Verein ${code} e. V.`);

  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  // YAML-Import gehört zu den erweiterten Funktionen (standardmäßig aus)
  await setAdvanced(page, true);

  // ── Import ──
  await page.goto("/angebote/neu");
  await page.getByRole("button", { name: "Aus YAML importieren" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("YAML").fill(yaml);
  await dialog.getByRole("button", { name: "Prüfen" }).click();
  await expect(dialog.getByText("wird neu angelegt")).toBeVisible();
  await expect(dialog.getByText(/11 Positionen, davon 2 unverbindliche Richtwerte/)).toBeVisible();
  await dialog.getByRole("button", { name: "Angebotsentwurf anlegen" }).click();
  await expect(page).toHaveURL(/\/angebote\/[a-z0-9]+$/);
  await expect(page.getByRole("heading", { name: "Angebotsentwurf" })).toBeVisible();
  await expect(page.getByText("Gegliedert in Teile und Abschnitte.")).toBeVisible();
  for (const key of ["A1", "A2", "B1", "B2", "C1"]) await expect(page.getByRole("textbox", { name: `Titel von Abschnitt ${key}` })).toBeVisible();
  await shot("yaml-editor");

  // ── Festschreiben ──
  await page.getByRole("button", { name: /Festschreiben & senden/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Festschreiben" }).click();
  await expect(page.getByRole("heading", { name: /Angebot ETG-A-\d{8}-\d{4}/ })).toBeVisible();
  await shot("yaml-angebot");

  // ── PDF: Teile, Abschnittssummen, Richtwerte, Listen ──
  const quoteId = page.url().split("/").pop()!;
  const pdf = await page.request.get(`/api/dokumente/${quoteId}/pdf`);
  expect(pdf.status()).toBe(200);
  const { text } = await extractPdfTextFromBuffer(new Uint8Array(await pdf.body()), 10);
  // Leistungsangebot wie aus dem Chat: Übersicht, Abschnitte mit Fußzeilen, Kostenübersicht, Anmerkungen, Seitenzahlen
  for (const expected of ["Liebe Anna,", "ÜBERSICHT", "VORBEREITUNG", "13 h à 80 €", "Tagessatz · 800 €", "Pauschale (ca. 5 h)", "Richtwert 7 bis 10 h à 100 €", "Ergebnis:", "KOSTENÜBERSICHT", "ANMERKUNGEN ZUM ANGEBOT", "ZAHLUNG", "NICHT ENTHALTEN", "Seite 1 von"]) {
    expect(text, `PDF enthält „${expected}“`).toContain(expected);
  }

  // ── Teilrechnung ──
  await page.getByRole("button", { name: "Abrechnen", exact: true }).click();
  const convert = page.getByRole("dialog");
  // Vorauswahl: alle Abschnitte → A1, A2 und B2 abwählen, B1 und C1 als Pauschale abrechnen
  for (const key of ["A1", "A2", "B2"]) await convert.locator("label", { hasText: key }).getByRole("checkbox").click();
  await convert.getByRole("button", { name: /Rechnungsentwurf erstellen \(2\)/ }).click();
  await expect(page).toHaveURL(/\/rechnungen\/[a-z0-9]+$/);
  await expect(page.getByText("1.300,00 €").first()).toBeVisible(); // Pauschalen B1 500 € + C1 800 €
  await expect(page.locator("input[aria-label='Bezeichnung Position 1']:visible")).toHaveValue("B1 Klärung und Konzept – Pauschale");
  await shot("yaml-teilrechnung");

  // Zurück zum Angebot: B1 und C1 gelten als abgerechnet
  await page.goto(`/angebote/${quoteId}`);
  await page.getByRole("button", { name: "Abrechnen", exact: true }).click();
  await expect(page.getByRole("dialog").getByText(/abgerechnet in/).first()).toBeVisible();

  expect(problems).toEqual([]);
});
