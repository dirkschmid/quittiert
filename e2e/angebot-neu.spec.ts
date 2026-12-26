import AxeBuilder from "@axe-core/playwright";
import Database from "better-sqlite3";
import { expect, type Page, test } from "@playwright/test";
import { E2E_DB_URL } from "../src/test/test-db";
import { complexQuote } from "../src/features/documents/complex-quote";
import { E2E_PASSWORD } from "../playwright.config";

/** Angebote in den neuen Ansichten (Handy und großer Bildschirm): alles, was Rechnungen nicht haben */
test.setTimeout(150_000);
const SHOTS = process.env.SHOTS;

async function look(page: Page, name: string, widths: number[]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} scrollt bei ${width} px seitlich`).toBeLessThanOrEqual(0);
    const side = page.getByRole("complementary").locator("> div:nth-child(2)");
    if (await side.count()) expect(await side.first().evaluate((el) => el.scrollWidth - el.clientWidth), `${name} ragt bei ${width} px aus der Spalte`).toBeLessThanOrEqual(0);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${width}.png`, fullPage: !(await page.getByRole("dialog").count()) });
  }
  for (const dark of [true, false]) {
    await page.evaluate((d) => document.documentElement.classList.toggle("dark", d), dark);
    await page.waitForTimeout(250); // Farbübergänge der Knöpfe
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).exclude("[data-document-preview]").analyze();
    expect.soft(violations.map((v) => `${name} ${dark ? "dunkel" : "hell"} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  }
}
const WIDE = [768, 1024, 1600, 1440];

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
}

/** Großes Angebot mit allen Abschnittsarten als Entwurf */
function bigQuote(id: string) {
  const { structure, lines } = complexQuote(100);
  const db = new Database(E2E_DB_URL.replace(/^file:/, ""));
  const q = (v: string | number | null | undefined) => (v == null ? "NULL" : typeof v === "number" ? v : `'${v.replace(/'/g, "''")}'`);
  db.exec(`INSERT INTO Document (id, type, status, subject, structure, updatedAt) VALUES (${q(id)}, 'QUOTE', 'DRAFT', 'Bürgerportal', ${q(JSON.stringify(structure))}, '2026-12-01T12:00:00.000+00:00');
    INSERT INTO DocumentItem (id, documentId, position, title, quantity, quantityMax, estimate, unitCode, unitPrice, taxRate, section) VALUES
    ${lines.map((l, i) => `(${[`${id}-${i}`, id, i + 1, l.title, l.quantity, l.quantityMax, l.estimate ? 1 : 0, l.unitCode, l.unitPrice, l.taxRate, l.section].map(q).join(", ")})`).join(",\n    ")};`);
  db.close();
}

test("Angebot am großen Bildschirm: gliedern, Arten, Spanne, Zahlungsplan", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await login(page);
  await page.goto("/angebote/neu");
  await expect(page.getByRole("heading", { name: "Angebot", exact: true })).toBeVisible();
  await look(page, "a1-leer", WIDE);

  const article = page.getByRole("article");
  const side = page.getByRole("complementary");
  const done = side.getByRole("button", { name: "Fertig" });
  await article.getByRole("button", { name: /Kunde wählen/ }).click();
  await side.getByLabel("Firma oder Name").fill("Stadt Beispiel");
  await done.click();

  await article.getByRole("button", { name: /^Vom / }).click();
  await side.getByRole("button", { name: "60 Tage" }).click();
  await expect(side.getByRole("button", { name: "60 Tage" })).toHaveAttribute("aria-pressed", "true");
  await look(page, "a2-datum", WIDE);
  await done.click();
  await expect(article.getByText(/Gültig bis/)).toBeVisible();

  // Einfaches Angebot: Position als Richtwert mit Spanne, zählt nicht zur Summe
  await article.getByRole("button", { name: /Erste Position/ }).click();
  await page.getByLabel("Bezeichnung").fill("Konzept");
  await page.getByLabel("Menge").fill("5");
  await page.getByLabel(/Einzelpreis/).fill("100");
  const editor = page.getByRole("group", { name: "Position 1 bearbeiten" });
  await editor.getByRole("switch", { name: /Richtwert/ }).click();
  // Spanne direkt in die Menge getippt, dann von Hand geändert
  await editor.getByLabel("Menge").fill("");
  await editor.getByLabel("Menge").pressSequentially("5-12");
  await editor.getByLabel(/Einzelpreis/).focus();
  await expect(editor.getByLabel("bis", { exact: true })).toHaveValue("12");
  await expect(editor.getByLabel("Menge")).toHaveValue("5");
  await editor.getByLabel("bis", { exact: true }).fill("4");
  await expect(editor.getByText(/Muss größer sein/)).toBeVisible();
  await editor.getByLabel("bis", { exact: true }).fill("7");
  await expect(editor).toContainText("500,00–700,00 €");
  await look(page, "a3-position", WIDE);
  await page.keyboard.press("Escape");
  await expect(article.getByText("Richtwerte, unverbindlich")).toBeVisible();
  await article.locator("[data-item]").click();
  await editor.getByRole("switch", { name: /Richtwert/ }).click();
  await expect(editor.getByLabel("bis", { exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Gliedern: Die Position wandert in A1, der Titel ist gleich dran
  await article.getByRole("button", { name: "In Abschnitte gliedern" }).click();
  await expect(side.getByLabel("Titel", { exact: true })).toBeFocused();
  await side.getByLabel("Titel", { exact: true }).fill("Konzeption");
  await done.click();
  const nav = page.getByRole("navigation", { name: "Gliederung" });
  await expect(nav.getByRole("button", { name: /A1 Konzeption/ })).toContainText("500,00 €");

  // Kleine Angebote brauchen nur Abschnitte, keinen Teil ohne Titel
  await expect(article.getByText("Teil ohne Titel")).toHaveCount(0);
  // Eine Überschrift ist möglich, auch bei nur einem Teil
  await nav.getByRole("button", { name: "Überschrift ergänzen" }).click();
  await side.getByLabel("Titel", { exact: true }).fill("Neue Website");
  await expect(article.getByText("Neue Website")).toBeVisible();
  await side.getByLabel("Titel", { exact: true }).fill("");
  await done.click();

  // Zweiter Abschnitt als Option im Monat: Die neue Position zählt nicht zur Summe
  await nav.getByRole("button", { name: "Abschnitt", exact: true }).click();
  await side.getByLabel("Titel", { exact: true }).fill("Betreuung");
  await side.getByRole("button", { name: "Option", exact: true }).click();
  await side.getByRole("button", { name: "monatlich", exact: true }).first().click();
  await expect(side.getByRole("switch", { name: "Abrechnung im Voraus" })).toBeVisible();
  await look(page, "a4-option", WIDE);
  await done.click();
  await article.getByRole("button", { name: "Position in A2" }).click();
  await page.getByLabel("Bezeichnung").fill("Wartung");
  await page.getByLabel(/Einzelpreis/).fill("80");
  await expect(page.getByRole("switch", { name: /Richtwert/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(nav.getByRole("button", { name: /A2 Betreuung/ })).toContainText("Option 80,00 € pro Monat");
  await expect(article.getByText("Option: A2 Betreuung")).toBeVisible();
  await expect(page.getByRole("banner").or(page.locator("header")).getByText("595,00 €").first()).toBeVisible();

  // In den festen Abschnitt gezogen zählt sie, zurück wieder nicht
  await article.getByRole("button", { name: "Wartung verschieben" }).dragTo(nav.getByRole("button", { name: /A1 Konzeption/ }));
  await expect(nav.getByRole("button", { name: /A1 Konzeption/ })).toContainText("580,00 €");
  await article.getByRole("button", { name: "Wartung verschieben" }).dragTo(nav.getByRole("button", { name: /A2 Betreuung/ }));
  await expect(nav.getByRole("button", { name: /A1 Konzeption/ })).toContainText("500,00 €");

  // Zahlungsplan und Kostenhinweise
  await article.getByRole("button", { name: "Zahlungsplan" }).click();
  await side.getByRole("button", { name: "Zahlungsplan anlegen" }).click();
  await page.getByRole("button", { name: "Prüfen", exact: true }).click();
  await page.getByRole("button", { name: /Ergänzen.*Zahlungsplan/ }).click();
  await side.getByLabel("Anteil in %").fill("30");
  await look(page, "a5-zahlungsplan", WIDE);
  await done.click();
  await expect(article.getByText(/1\. Abschlag: 30 %/)).toBeVisible();
  await article.getByRole("button", { name: "Nicht enthalten und Kostenhinweise" }).click();
  await side.getByLabel("Nicht enthalten", { exact: true }).fill("Lizenzen");
  await side.getByLabel("Hinweise zu den Kosten").fill("Reisekosten nach Beleg");
  await done.click();
  await look(page, "a6-uebersicht", WIDE);

  await page.getByRole("button", { name: "Prüfen", exact: true }).click();
  await expect(page.getByText("Alles Nötige ist da.").or(page.getByText(/fehlt noch|fehlen noch/)).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "E-Rechnung" })).toHaveCount(0);
  await look(page, "a7-pruefen", WIDE);
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();

  await page.getByRole("button", { name: /^Speichern/ }).click();
  await expect(page).toHaveURL(/angebote\/(?!neu)/);
  await expect(page.getByText("Entwurf, gespeichert").filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(nav.getByRole("button", { name: /A2 Betreuung/ })).toContainText("Option 80,00 € pro Monat");
  await expect(article.getByText("Lizenzen")).toBeVisible();

  // Auflösen fragt nach, die Positionen bleiben
  await nav.getByRole("button", { name: "Gliederung auflösen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Gliederung auflösen" }).click();
  await expect(nav).toHaveCount(0);
  await expect(article.locator("[data-item]")).toHaveCount(2);
  expect(problems).toEqual([]);
});

test("Großes Angebot am großen Bildschirm und am Handy", async ({ page }) => {
  bigQuote("n-gross");
  await login(page);
  await page.goto("/angebote/n-gross");
  const nav = page.getByRole("navigation", { name: "Gliederung" });
  await expect(nav.getByRole("button", { name: /B3 Nutzertests/ })).toContainText("Richtwert 800,00–1.200,00 €");
  await look(page, "b1-gross", WIDE);
  // Art umstellen: Aus dem Richtwert wird ein fester Abschnitt, die Spanne entfällt
  await page.locator("#d-section-B3").click();
  await look(page, "b2-abschnitt", WIDE);
  await page.getByRole("complementary").getByRole("button", { name: "Fest", exact: true }).click();
  await expect(page.locator("#d-section-B3")).not.toContainText("Richtwert");
  await expect(page.locator("#d-section-B3")).toContainText("800,00 €");
  await page.getByRole("complementary").getByRole("button", { name: "Richtwert", exact: true }).click();

  // Handy: dasselbe Angebot frisch geladen, alle Arten stehen da, Positionen lassen sich ändern
  await page.setViewportSize({ width: 390, height: 844 });
  page.on("dialog", (d) => d.accept());
  await page.goto("/angebote/n-gross");
  const panel = page.getByRole("dialog");
  await expect(page.getByRole("button", { name: /Betreuung und kleine Änderungen/ })).toBeVisible();
  await expect(page.getByText("Option: C1 Schulung des Fachamts").filter({ visible: true })).toBeVisible();
  await look(page, "h1-gross", [390]);
  await page.getByRole("button", { name: /Nutzertests mit fünf Personen/ }).click();
  await panel.getByRole("button", { name: "Mehr", exact: true }).click();
  await expect(panel.getByLabel("Menge bis (optional)")).toHaveValue("12");
  await expect(panel).toContainText("900,00–1.200,00 €");
  await look(page, "h2-position", [390]);
  await panel.getByRole("button", { name: "Fertig" }).click();
  await page.getByRole("button", { name: "Position in C1 Schulung des Fachamts" }).click();
  await panel.getByLabel("Bezeichnung").fill("Handbuch");
  await panel.getByLabel(/Einzelpreis/).fill("100");
  await panel.getByRole("button", { name: "Fertig" }).click();
  await expect(page.getByText("1.000,00 €").first()).toBeVisible();

  await page.getByRole("button", { name: /Angebot vom|Angebotsdatum/ }).click();
  await look(page, "h3-datum", [390]);
  await panel.getByRole("button", { name: "Fertig" }).click();
  await page.getByRole("button", { name: /^Zahlungsplan/ }).click();
  await panel.getByRole("button", { name: "Zahlungsplan anlegen" }).click();
  await panel.getByLabel("Anteil in %").fill("40");
  expect((await panel.getByRole("button", { name: "Abschlag hinzufügen" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await look(page, "h4-zahlungsplan", [390]);
  await panel.getByRole("button", { name: "Fertig" }).click();
  await expect(page.getByRole("button", { name: /^Zahlungsplan/ })).toContainText("40 %");
  await page.getByRole("button", { name: /Nicht enthalten und Kostenhinweise/ }).click();
  await panel.getByLabel("Nicht enthalten", { exact: true }).fill("Lizenzen");
  await look(page, "h5-nicht-enthalten", [390]);
  await panel.getByRole("button", { name: "Fertig" }).click();
  await page.getByRole("button", { name: "Prüfen", exact: true }).click();
  await expect(panel.getByText(/E-Rechnung/)).toHaveCount(0);
  await look(page, "h6-pruefen", [390]);
  await panel.getByRole("button", { name: "Schließen" }).click();
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText("Entwurf, gespeichert").filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /Nutzertests mit fünf Personen/ })).toContainText("9–12 Std.");
  await expect(page.getByRole("button", { name: /Handbuch/ })).toBeVisible();
});

test("Angebot am Handy gliedern: Abschnitt, Option, Teil, ordnen, auflösen", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.goto("/angebote/neu");
  const panel = page.getByRole("dialog");
  const done = panel.getByRole("button", { name: "Fertig" });
  const title = panel.getByLabel("Titel", { exact: true });
  await page.getByRole("button", { name: "Position hinzufügen" }).click();
  await panel.getByLabel("Bezeichnung").fill("Konzept");
  await panel.getByLabel(/Einzelpreis/).fill("500");
  await done.click();

  // Gliedern: Die Position wandert in A1, der Titel ist gleich dran
  await page.getByRole("button", { name: /In Abschnitte gliedern/ }).click();
  await expect(title).toBeFocused();
  await title.fill("Konzeption");
  await done.click();
  await expect(page.getByRole("heading", { name: "A1 Konzeption" })).toBeVisible();

  // Option im Monat, die erste Position gleich von dort: zählt nicht zur Summe
  await page.getByRole("button", { name: "Abschnitt", exact: true }).click();
  await expect(title).toBeFocused();
  await title.fill("Betreuung");
  await panel.getByRole("button", { name: "Option", exact: true }).click();
  await panel.getByRole("button", { name: "monatlich", exact: true }).first().click();
  for (const name of ["Option", "monatlich"]) expect((await panel.getByRole("button", { name, exact: true }).first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await look(page, "i1-abschnitt", [390]);
  await panel.getByRole("button", { name: "Position", exact: true }).click();
  await panel.getByLabel("Bezeichnung").fill("Wartung");
  await panel.getByLabel(/Einzelpreis/).fill("80");
  await done.click();
  await expect(page.getByText("595,00 €").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("Option: A2 Betreuung").filter({ visible: true })).toBeVisible();

  // Mit Positionen lässt sich ein Abschnitt nicht entfernen
  await page.getByRole("button", { name: "Abschnitt A2 bearbeiten" }).click();
  await expect(panel.getByText("Entfernen geht, sobald keine Positionen mehr darin stehen.")).toBeVisible();
  // Die Zurück-Taste schließt die Seite, der Entwurf bleibt offen
  await page.goBack();
  await expect(panel).toHaveCount(0);

  // Zweiter Teil, dazu bekommt der erste seine Kennung
  await page.getByRole("button", { name: "Teil", exact: true }).click();
  await title.fill("Betrieb");
  await done.click();
  await expect(page.getByText("B Betrieb")).toBeVisible();
  await page.getByRole("button", { name: "Teil A bearbeiten" }).click();
  await title.fill("Aufbau");
  await done.click();
  await look(page, "i2-gegliedert", [390]);

  // Ordnen: Kennungen folgen der Reihenfolge, der Fokus geht mit
  await page.getByRole("button", { name: "Sortieren", exact: true }).click();
  await look(page, "i3-sortieren", [390]);
  await page.getByRole("button", { name: "Abschnitt A2 nach oben" }).click();
  await expect(page.getByRole("heading", { name: "A1 Betreuung" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Abschnitt A1 nach unten" })).toBeFocused();
  await page.getByRole("button", { name: "Teil B nach oben" }).click();
  await expect(page.getByText("A Betrieb")).toBeVisible();
  await expect(page.getByRole("heading", { name: "B1 Betreuung" })).toBeVisible();
  await page.getByRole("button", { name: "Sortieren beenden" }).click();

  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page).toHaveURL(/angebote\/(?!neu)/);
  await expect(page.getByText("Entwurf, gespeichert").filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "B2 Konzeption" })).toBeVisible();

  // Auflösen fragt nach, die Positionen bleiben
  await page.getByRole("button", { name: "Gliederung auflösen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Gliederung auflösen" }).click();
  await expect(page.getByRole("heading", { name: "B2 Konzeption" })).toHaveCount(0);
  for (const name of [/^Konzept/, /^Wartung/]) await expect(page.getByRole("button", { name }).filter({ visible: true })).toBeVisible();
  expect(problems).toEqual([]);
});
