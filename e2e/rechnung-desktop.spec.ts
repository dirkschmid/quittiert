import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

test.setTimeout(150_000);
const SHOTS = process.env.SHOTS;

/** WCAG hell und dunkel bei 1440 px, dazu kein seitliches Scrollen von 768 bis 1600 px */
async function look(page: Page, name: string) {
  for (const width of [768, 1024, 1600, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} scrollt bei ${width} px seitlich`).toBeLessThanOrEqual(0);
    // Die rechte Spalte schneidet ab, statt zu scrollen: Felder dürfen dort nicht überstehen
    const side = page.getByRole("complementary").locator("> div:nth-child(2)");
    if (await side.count()) expect(await side.first().evaluate((el) => el.scrollWidth - el.clientWidth), `${name} ragt bei ${width} px aus der Spalte`).toBeLessThanOrEqual(0);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/d-${name}-${width}.png` });
  }
  for (const dark of [true, false]) {
    await page.evaluate((d) => document.documentElement.classList.toggle("dark", d), dark);
    await page.waitForTimeout(250); // Farbübergänge der Knöpfe
    const { violations } = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).exclude("[data-document-preview]").analyze();
    expect.soft(violations.map((v) => `${name} ${dark ? "dunkel" : "hell"} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  }
}

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
}

/** Neue Ansicht am großen Bildschirm: einschalten, im Dokument schreiben, prüfen, speichern, zurückschalten */
test("Rechnung direkt im Dokument schreiben", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await login(page);
  await page.goto("/rechnungen/neu");
  await expect(page.getByRole("heading", { name: "Rechnung", exact: true })).toBeVisible();
  await look(page, "1-leer");

  // Kunde rechts eintragen, Esc schließt und gibt den Fokus zurück
  await page.getByRole("button", { name: /Kunde wählen/ }).click();
  const side = page.getByRole("complementary", { name: "Kunde" });
  await side.getByLabel("Firma oder Name").fill("Kulturhaus Beispiel e. V.");
  await look(page, "2-kunde");
  await page.keyboard.press("Escape");
  await expect(side).toBeHidden();

  // Nur mit der Tastatur: Bezeichnung, Menge, Preis, Enter öffnet die nächste Zeile
  await page.getByRole("button", { name: /Erste Position/ }).click();
  const title = page.getByLabel("Bezeichnung");
  await expect(title).toBeFocused();
  await title.fill("Konzept für den Relaunch");
  await page.getByLabel("Menge").fill("3");
  await page.getByLabel(/Einzelpreis/).fill("100");
  await expect(page.getByRole("group", { name: "Position 1 bearbeiten" })).toContainText("300,00 €");
  await page.getByRole("button", { name: "Rabatt" }).click();
  await expect(page.getByLabel("Rabatt in Prozent")).toBeFocused();
  await page.keyboard.type("10");
  await expect(page.getByRole("group", { name: "Position 1 bearbeiten" })).toContainText("statt 300,00 €");
  await look(page, "3-position");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("group", { name: "Position 2 bearbeiten" })).toBeVisible();
  await expect(title).toBeFocused();
  await title.fill("Umsetzung");
  await page.getByLabel(/Einzelpreis/).fill("500");
  await page.keyboard.press("Enter");
  // Leere Zeile verschwindet mit Esc
  await expect(page.getByRole("group", { name: "Position 3 bearbeiten" })).toBeVisible();
  await page.keyboard.press("Escape");
  const rows = page.locator("[data-item]");
  await expect(rows).toHaveCount(2);
  // Der Fokus geht erst im nächsten Bild auf den Knopf, sonst nähme er ihn gleich dem Griff weg
  await expect(page.getByRole("button", { name: "Position hinzufügen" })).toBeFocused();

  // Reihenfolge: mit den Pfeiltasten am Griff und durch Ziehen
  const grip = page.getByRole("button", { name: "Umsetzung verschieben" });
  await grip.focus();
  await page.keyboard.press("ArrowUp");
  await expect(rows.first()).toContainText("Umsetzung");
  await expect(grip).toBeFocused();
  await grip.dragTo(rows.nth(1));
  await expect(rows.first()).toContainText("Konzept");
  await look(page, "4-uebersicht");

  // Entfernen lässt sich zurücknehmen
  await rows.nth(1).click();
  await page.getByRole("button", { name: "Position entfernen" }).click();
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(rows).toHaveCount(2);

  for (const [area, heading, name] of [
    [/^Vom /, "Datum und Frist", "5-datum"],
    [/Betreff ergänzen/, "Betreff und Einleitung", "6-text"],
    [/Bedingungen/, "Schlusstext und Bedingungen", "7-schluss"],
    [/^Weitere Angaben/, "Weitere Angaben", "8-mehr"],
  ] as const) {
    await page.getByRole("article").getByRole("button", { name: area }).click();
    const panel = page.getByRole("complementary", { name: heading });
    await expect(panel).toBeVisible();
    await look(page, name);
    await panel.getByRole("button", { name: "Fertig" }).click();
    await expect(panel).toBeHidden();
  }

  // Prüfen zeigt, was fehlt, und führt an die Stelle
  await page.getByRole("button", { name: "Prüfen", exact: true }).click();
  await expect(page.getByRole("button", { name: "Festschreiben" })).toHaveCount(0);
  await look(page, "9-pruefen");
  await page.getByRole("button", { name: /Ergänzen.*Vollständige Anschrift/ }).click();
  await side.getByLabel("Straße und Hausnummer").fill("Musterweg 1");
  await side.getByLabel("PLZ").fill("50667");
  await side.getByLabel("Ort", { exact: true }).fill("Köln");
  await side.getByRole("button", { name: "Fertig" }).click();
  await page.getByRole("button", { name: "Prüfen", exact: true }).click();
  await expect(page.getByText("Alle Pflichtangaben sind da.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Festschreiben" })).toBeEnabled();
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();

  // Ungespeichertes geht beim Verlassen nicht still verloren
  await page.getByRole("link", { name: "Zurück zur Übersicht" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Weiter bearbeiten" }).click();
  // Mit offener, noch leerer Zeile: Die wird nicht mitgespeichert
  await page.getByRole("button", { name: "Position hinzufügen" }).click();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page).toHaveURL(/rechnungen\/(?!neu)/);
  await expect(page.getByText("Entwurf, gespeichert").filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(rows.first()).toContainText("270,00 €");
  await expect(rows).toHaveCount(2);

  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("menuitem", { name: "Zur bisherigen Ansicht" }).click();
  await expect(page.getByLabel("Bezeichnung Position 1")).toHaveValue(/Konzept/);
  // Die Wahl bleibt nach dem Neuladen, und zurück geht es auch
  await page.reload();
  await expect(page.getByLabel("Bezeichnung Position 1")).toHaveValue(/Konzept/);
  await page.getByRole("button", { name: "Zur neuen Ansicht" }).click();
  await expect(rows.first()).toContainText("270,00 €");
  expect(problems).toEqual([]);
});

/** Gegliedert: Abschnitte anlegen und links ordnen, Positionen in Abschnitte legen */
test("Gegliederte Rechnung am großen Bildschirm", async ({ page }) => {
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  const at = "2026-12-01T12:00:00.000+00:00";
  const section = (key: string, title: string) => ({ key, title, period: "", description: "", result: "", notes: [], billing: "nach Aufwand", condition: "", sumLabel: "", costTitle: "" });
  const structure = JSON.stringify({ salutation: "", parts: [{ key: "A", title: "Jahrestreffen", summary: "", period: "", description: "", sections: [section("A1", "Planung"), section("A2", "Einsatz vor Ort")] }], costNotes: [], conditions: [], notIncluded: [], notIncludedIntro: "", paymentPlan: null });
  db.exec(`INSERT INTO Document (id, type, status, structure, updatedAt) VALUES ('d-rechnung', 'INVOICE', 'DRAFT', '${structure}', '${at}');
    INSERT INTO DocumentItem (id, documentId, position, title, quantity, unitCode, unitPrice, taxRate, section) VALUES
      ('d-1', 'd-rechnung', 1, 'Zeitplan', 3, 'HUR', 100, 19, 'A1'),
      ('d-2', 'd-rechnung', 2, 'Einsatztag', 1, 'DAY', 800, 19, 'A2');`);
  db.close();
  await login(page);
  await page.goto("/rechnungen/d-rechnung");
  const nav = page.getByRole("navigation", { name: "Gliederung" });
  await expect(nav.getByRole("button", { name: /A1 Planung/ })).toContainText("300,00 €");
  await look(page, "10-gegliedert");

  // Abschnitt anlegen: Er erscheint an seiner Stelle, der Titel ist gleich dran
  await nav.getByRole("button", { name: "Abschnitt in Teil A" }).click();
  await expect(page.getByLabel("Titel")).toBeFocused();
  await page.getByLabel("Titel").fill("Nachbereitung");
  await look(page, "11-abschnitt");
  await page.getByRole("complementary").getByRole("button", { name: "Fertig" }).click();
  await page.getByRole("button", { name: "Position in A3" }).click();
  await page.getByLabel("Bezeichnung").fill("Auswertung");
  await page.getByLabel(/Einzelpreis/).fill("50");
  await look(page, "12-position-im-abschnitt");
  await page.keyboard.press("Escape");
  await expect(nav.getByRole("button", { name: /A3 Nachbereitung/ })).toContainText("50,00 €");

  // Ordnen links: Tastatur, dann Klick auf den Griff mit Pfeilknöpfen
  const order = () => nav.getByRole("listitem").allInnerTexts().then((x) => x.map((t) => /[A-Z]\d+/.exec(t)?.[0]));
  await nav.getByRole("button", { name: "Abschnitt A3 verschieben" }).focus();
  await page.keyboard.press("ArrowUp");
  await expect.poll(order).toEqual(["A1", "A3", "A2"]);
  await nav.getByRole("button", { name: "Abschnitt A3 verschieben" }).click();
  await look(page, "13-pfeile");
  await nav.getByRole("button", { name: "Abschnitt A3 nach unten" }).click();
  await expect.poll(order).toEqual(["A1", "A2", "A3"]);

  // Position in einen Abschnitt der Übersicht ziehen
  await page.getByRole("button", { name: "Zeitplan verschieben" }).dragTo(nav.getByRole("button", { name: /A2 Einsatz/ }));
  await expect(nav.getByRole("button", { name: /A2 Einsatz/ })).toContainText("1.100,00 €");

  await page.getByRole("button", { name: /^Speichern/ }).click();
  await expect(page.getByText("Entwurf, gespeichert").filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(nav.getByRole("button", { name: /A2 Einsatz/ })).toContainText("1.100,00 €");
  await expect(nav.getByRole("button", { name: /A3 Nachbereitung/ })).toContainText("50,00 €");
});
