import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

test.setTimeout(150_000);
const SHOTS = process.env.SHOTS;
test.use({ viewport: { width: 390, height: 844 } });

async function look(page: Page, name: string) {
  await page.waitForTimeout(250); // Einblenden abwarten, sonst misst axe halbe Deckkraft
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} scrollt seitlich`).toBeLessThanOrEqual(0);
  for (const dark of [true, false]) {
    await page.evaluate((d) => document.documentElement.classList.toggle("dark", d), dark);
    await page.waitForTimeout(250); // Farbübergänge der Knöpfe
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).exclude("[data-document-preview]").analyze();
    expect.soft(violations.map((v) => `${name} ${dark ? "dunkel" : "hell"} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  }
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** Neuer Handy-Editor: einschalten, Rechnung Seite für Seite schreiben, prüfen, speichern, wiederfinden, zurückschalten */
test("Rechnung am Handy Schritt für Schritt", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/rechnungen/neu");
  await expect(page.getByRole("heading", { name: "Rechnung", exact: true })).toBeVisible();
  await look(page, "1-leer");

  const panel = page.getByRole("dialog");
  const done = panel.getByRole("button", { name: "Fertig" });

  // Kunde
  await page.getByRole("button", { name: /Kunde wählen/ }).click();
  await look(page, "2-kunde");
  const byHand = panel.getByRole("button", { name: "Von Hand eintragen" });
  if (await byHand.isVisible()) await byHand.click();
  await panel.getByLabel("Firma oder Name").fill("Kulturhaus Beispiel e. V.");
  await panel.getByLabel("PLZ").fill("50667");
  await panel.getByLabel("Ort", { exact: true }).fill("Köln");
  await look(page, "3-anschrift");
  await done.click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole("button", { name: /Kulturhaus Beispiel/ })).toContainText("Angaben zum Kunden fehlen noch");

  // Position, danach gleich die nächste
  await page.getByRole("button", { name: "Position hinzufügen" }).click();
  await expect(panel.getByLabel("Bezeichnung")).toBeFocused();
  await panel.getByLabel("Bezeichnung").fill("Prüfung und Anpassung der Veranstaltung: Teilnehmertypen, Tagesprogramm und Registrierungsformular");
  await panel.getByRole("button", { name: "Stunde", exact: true }).click();
  await panel.getByRole("button", { name: "Mehr", exact: true }).click();
  await panel.getByLabel(/Einzelpreis/).fill("300");
  await expect(panel).toContainText("600,00 €");
  await look(page, "4-position");
  await panel.getByRole("button", { name: "Nächste" }).click();
  await expect(panel.getByRole("heading", { name: "Position 2" })).toBeVisible();
  await expect(panel.getByLabel("Bezeichnung")).toHaveValue("");

  // Zurück-Taste schließt nur die Seite, die leere Position verschwindet, der Entwurf bleibt
  await page.goBack();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/rechnungen\/neu$/);
  await expect(page.getByRole("button", { name: /Prüfung und Anpassung/ })).toContainText("2 Std. × 300,00 €");
  await expect(page.getByText("Ohne Bezeichnung")).toHaveCount(0);
  await look(page, "5-uebersicht");

  // Prüfen führt zum fehlenden Punkt und zurück
  await page.getByRole("button", { name: "Prüfen", exact: true }).click();
  await look(page, "6-pruefen");
  await panel.getByRole("button", { name: /Vollständige Anschrift des Empfängers fehlt/ }).click();
  // Zurück-Taste führt wie „Fertig“ zur Prüfung; im Querformat bleibt die offene Seite stehen
  await page.goBack();
  await panel.getByRole("button", { name: /Vollständige Anschrift des Empfängers fehlt/ }).click();
  await page.setViewportSize({ width: 844, height: 390 });
  await panel.getByLabel("Straße und Hausnummer").fill("Musterweg 1");
  await page.setViewportSize({ width: 390, height: 844 });
  await done.click();
  await expect(panel.getByRole("heading", { name: "Vor dem Festschreiben" })).toBeVisible();
  await expect(panel.getByText("Alle Pflichtangaben sind da.")).toBeVisible();
  await panel.getByRole("button", { name: "Schließen" }).click();
  await expect(panel).toBeHidden();

  await page.getByRole("button", { name: /Rechnung vom/ }).click();
  await panel.getByRole("button", { name: "Im Vormonat" }).click();
  await panel.getByRole("button", { name: "30 Tage" }).click();
  await expect(panel.getByRole("button", { name: "30 Tage" })).toHaveAttribute("aria-pressed", "true");
  await look(page, "7-datum");
  await done.click();
  await expect(page.getByRole("button", { name: /Rechnung vom/ })).toContainText(/Leistung 01\.\d\d\.\d{4} bis/);

  for (const [row, name] of [[/Betreff und Einleitung/, "8-text"], [/Schlusstext und Bedingungen/, "9-schluss"], [/Weitere Angaben/, "10-mehr"]] as const) {
    await page.getByRole("button", { name: row }).click();
    await look(page, name);
    await done.click();
    await expect(panel).toBeHidden();
  }

  // Bausteine: eigene Seite ohne Tastatur, ganz im Bild, auch beim zweiten Öffnen; Zurück schließt nur sie
  await page.getByRole("button", { name: /Schlusstext und Bedingungen/ }).click();
  const picker = page.getByRole("dialog", { name: "Bausteine wählen" });
  const closing = page.getByRole("dialog", { name: "Schlusstext und Bedingungen" });
  for (const round of [1, 2]) {
    await closing.getByRole("button", { name: /^Bausteine/ }).click();
    await expect(picker).toBeVisible();
    await expect(picker.getByPlaceholder("Baustein suchen …")).not.toBeFocused();
    await expect.poll(() => picker.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    if (round === 1) {
      await picker.getByRole("option").first().click();
      await look(page, "14-bausteine");
      await page.goBack();
    } else await picker.getByRole("button", { name: "Fertig" }).click();
    await expect(picker).toBeHidden();
    await expect(closing).toBeVisible();
  }
  await closing.getByRole("listitem").getByRole("button", { name: /bearbeiten/ }).click();
  await look(page, "15-kondition");
  await closing.getByRole("button", { name: "Übernehmen" }).click();
  await closing.getByRole("button", { name: "Fertig" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole("button", { name: /Schlusstext und Bedingungen/ })).toContainText("1 Bedingung");

  // Weitere Angaben: jedes Feld mindestens 44 px hoch
  await page.getByRole("button", { name: /Weitere Angaben/ }).click();
  const heights = await panel.locator("input:visible, [data-slot=select-trigger], [data-slot=toggle-group-item]").evaluateAll((els) => els.map((e) => (e as HTMLElement).offsetHeight));
  expect(heights.length).toBeGreaterThan(6);
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  if (SHOTS) {
    await panel.getByLabel("Deine Auftragsnummer").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/16-mehr-unten.png` });
  }
  await done.click();
  await expect(panel).toBeHidden();

  // Ungespeichertes geht beim Verlassen nicht still verloren
  await page.getByRole("link", { name: "Zurück zur Übersicht" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Weiter bearbeiten" }).click();
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page).toHaveURL(/rechnungen\/(?!neu)/);
  await expect(page.getByText("Entwurf, gespeichert").filter({ visible: true })).toBeVisible();
  await page.reload();
  const row = page.getByRole("button", { name: /Prüfung und Anpassung/ });
  await expect(row).toContainText("600,00 €");

  // Entfernen lässt sich zurücknehmen
  await row.click();
  await panel.getByRole("button", { name: "Entfernen" }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(row).toBeVisible();

  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("menuitem", { name: "Zur bisherigen Ansicht" }).click();
  await expect(page.getByLabel("Bezeichnung Position 1")).toHaveValue(/Prüfung und Anpassung/);
  expect(problems).toEqual([]);
});

/** Rechnung aus einem gegliederten Angebot: Abschnitte bleiben, Fahrtkosten kommen ohne Abschnitt dazu */
test("Gegliederte Rechnung am Handy", async ({ page }) => {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  const at = "2026-12-01T12:00:00.000+00:00";
  const section = (key: string, title: string) => ({ key, title, period: "", description: "", result: "", notes: ["**Umfang:** wie besprochen"], billing: "nach Aufwand", condition: "", sumLabel: "", costTitle: "" });
  const structure = JSON.stringify({ salutation: "Guten Tag", parts: [{ key: "A", title: "Jahrestreffen", summary: "", period: "", description: "", sections: [section("A1", "Planung"), section("A2", "Einsatz vor Ort")] }], costNotes: [], conditions: [], notIncluded: [], notIncludedIntro: "", paymentPlan: null });
  db.exec(`INSERT INTO Customer (id, customerNumber, companyName, street, zip, city, updatedAt) VALUES ('m-kunde', 'K-90001', 'Verband Musterstadt', 'Ring 2', '50667', 'Köln', '${at}');
    INSERT INTO Document (id, type, status, structure, updatedAt) VALUES ('m-rechnung', 'INVOICE', 'DRAFT', '${structure}', '${at}');
    INSERT INTO DocumentItem (id, documentId, position, title, quantity, unitCode, unitPrice, taxRate, section) VALUES
      ('m-1', 'm-rechnung', 1, 'Zeitplan und Abstimmung', 3, 'HUR', 100, 19, 'A1'),
      ('m-2', 'm-rechnung', 2, 'Einsatztag im Team', 1, 'DAY', 800, 19, 'A2');`);
  db.close();

  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  await page.goto("/rechnungen/m-rechnung");
  const panel = page.getByRole("dialog");

  await page.getByRole("button", { name: /Kunde wählen/ }).click();
  await look(page, "11-kundenliste");
  await panel.getByPlaceholder("Name, Nummer oder Ort").fill("90001");
  await panel.getByRole("option", { name: /Verband Musterstadt/ }).click();
  await expect(page.getByRole("button", { name: /Verband Musterstadt/ })).toContainText("Ring 2, 50667 Köln");

  await page.getByRole("button", { name: /Einsatztag im Team/ }).click();
  await panel.getByRole("button", { name: "Weniger" }).click();
  await expect(panel).toContainText("400,00 €");
  await panel.getByRole("button", { name: "Fertig" }).click();

  await page.getByRole("button", { name: "Position ohne Abschnitt" }).click();
  await panel.getByLabel("Bezeichnung").fill("Bahnfahrt");
  await panel.getByLabel(/Einzelpreis/).fill("50");
  await panel.getByRole("button", { name: "Fertig" }).click();
  await look(page, "12-gegliedert");

  // Direkt in einem Abschnitt anlegen, dann in einen anderen verschieben
  await page.getByRole("button", { name: "Position in A1 Planung" }).click();
  await panel.getByLabel("Bezeichnung").fill("Raumplan");
  await panel.getByLabel(/Einzelpreis/).fill("80");
  await panel.getByRole("button", { name: /A1 Planung/ }).click();
  await look(page, "13-abschnitt-waehlen");
  await panel.getByRole("button", { name: "A2 Einsatz vor Ort" }).click();
  await expect(panel.getByRole("button", { name: /A2 Einsatz vor Ort/ })).toBeFocused();
  await panel.getByRole("button", { name: "Fertig" }).click();
  await expect(page.getByText("480,00 €", { exact: true })).toBeVisible();

  // Neuer Abschnitt in der Rechnung: ohne Arten (die gibt es nur im Angebot), leer lässt er sich wieder entfernen
  await page.getByRole("button", { name: "Abschnitt in Teil A" }).click();
  await panel.getByLabel("Titel", { exact: true }).fill("Nachbereitung");
  await expect(panel.getByRole("group", { name: "Art des Abschnitts" })).toHaveCount(0);
  await panel.getByRole("button", { name: "Fertig" }).click();
  await expect(page.getByRole("heading", { name: "A3 Nachbereitung" })).toBeVisible();
  await page.getByRole("button", { name: "Abschnitt A3 bearbeiten" }).click();
  await panel.getByRole("button", { name: "Abschnitt entfernen" }).click();
  await expect(page.getByRole("heading", { name: /Nachbereitung/ })).toHaveCount(0);

  // Sortieren mit großen Pfeilen, am Rand geht es in den nächsten Abschnitt
  await page.getByRole("button", { name: "Sortieren", exact: true }).click();
  await look(page, "17-sortieren");
  await page.getByRole("button", { name: "Raumplan nach oben" }).click();
  await page.getByRole("button", { name: "Raumplan nach oben" }).click();
  await expect(page.getByText("380,00 €", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Raumplan nach unten" }).click();
  await expect(page.getByText("480,00 €", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sortieren beenden" }).click();

  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText("Entwurf, gespeichert").filter({ visible: true })).toBeVisible();
  await page.reload();
  for (const heading of ["A1 Planung", "A2 Einsatz vor Ort", "Ohne Abschnitt"]) await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  await expect(page.getByRole("button", { name: /Einsatztag im Team/ })).toContainText("0,5 Tag × 800,00 €");
  await expect(page.getByRole("button", { name: /Bahnfahrt/ })).toContainText("50,00 €");
});

/** Der Server kennt die Breite nicht: Seine Fassung für den großen Bildschirm darf am Handy nicht aufblitzen */
test("Am Handy blitzt die Ansicht für den großen Bildschirm nicht auf", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  // Ohne JavaScript bleibt genau das stehen, was vor dem Laden zu sehen ist
  const still = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false, storageState: await context.storageState() });
  const first = await still.newPage();
  await first.goto("/rechnungen/neu");
  await expect(first.getByRole("article", { name: "Rechnung" })).toBeHidden();
  await page.goto("/rechnungen/neu");
  await expect(page.getByRole("button", { name: /^Kunde wählen/ }).filter({ visible: true })).toBeVisible();
  await still.close();
  await context.close();
});
