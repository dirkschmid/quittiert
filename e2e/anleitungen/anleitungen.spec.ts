import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { GUIDES } from "../../src/features/guides/guides";
import { E2E_PASSWORD } from "./passwort";

/**
 * Spielt jede Anleitung auf den Beispieldaten durch und fotografiert jeden Schritt, die Klickstelle markiert.
 * Bilder: public/anleitungen/<slug>/<n>.webp (doppelte Auflösung, als PNG aufgenommen und in WebP umgewandelt). Findet ein Schritt seinen Knopf nicht mehr, scheitert der Lauf:
 * Dann ist die Anleitung veraltet und muss angepasst werden (Text in src/features/guides/guides.ts).
 */
// Nacheinander (ein Worker), aber unabhängig: Scheitert eine Anleitung, laufen die übrigen weiter

const OUT = path.join(process.cwd(), "public", "anleitungen");
const shots = new Map<string, number>();

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
});

/** Pfade dieses Rechners (Systemzustand) dürfen nie in die Bilder des öffentlichen Repos */
const PRIVATE_PATHS = [process.cwd(), homedir()].filter((x) => x.length > 3).sort((a, b) => b.length - a.length);
async function clean(page: Page) {
  await page.evaluate((paths) => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) for (const p of paths) if (n.nodeValue?.includes(p)) n.nodeValue = n.nodeValue.split(p).join("…");
  }, PRIVATE_PATHS);
}

async function go(page: Page, url: string) {
  await page.goto(url, { waitUntil: "networkidle" });
  await clean(page);
}

/** Bild des Schritts, die Ziele (Knöpfe, Felder) gemeinsam markiert */
async function shot(page: Page, slug: string, targets: Locator[] = []) {
  const n = (shots.get(slug) ?? 0) + 1;
  shots.set(slug, n);
  for (const t of targets) await expect(t).toBeVisible();
  // Hinweise („5 Umsätze importiert“) abwarten, sie lägen sonst über der markierten Stelle
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0, { timeout: 12_000 });
  await clean(page);
  // Dialoge zu Ende einfahren lassen, sonst sitzt die Markierung daneben
  await page.evaluate(() => Promise.race([
    Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))),
    new Promise((r) => setTimeout(r, 1500)),
  ]).then(() => null));
  if (targets.length) {
    // Ziel ganz ins Bild holen, bei Bedarf in die Mitte (nicht an den unteren Rand)
    await targets[0].evaluate((el) => {
      const r = el.getBoundingClientRect();
      // 64 px: nicht unter der Kopfzeile
      if ((r.top < 64 && !el.closest("[role=dialog]")) || r.top < 0 || r.bottom > innerHeight - 48) el.scrollIntoView({ block: "center" });
    });
    const boxes = (await Promise.all(targets.map((t) => t.boundingBox()))).filter((b) => b !== null);
    const x = Math.min(...boxes.map((b) => b.x));
    const y = Math.min(...boxes.map((b) => b.y));
    const r = Math.max(...boxes.map((b) => b.x + b.width));
    const btm = Math.max(...boxes.map((b) => b.y + b.height));
    await page.evaluate(
      ({ x, y, w, h }) => {
        const d = document.createElement("div");
        d.id = "anleitung-markierung";
        Object.assign(d.style, {
          position: "fixed", left: `${x - 6}px`, top: `${y - 6}px`, width: `${w + 12}px`, height: `${h + 12}px`,
          border: "3px solid #a3e635", borderRadius: "12px", boxShadow: "0 0 0 2px rgba(10,10,10,.85)",
          zIndex: "2147483647", pointerEvents: "none",
        });
        document.body.appendChild(d);
      },
      { x, y, w: r - x, h: btm - y },
    );
  }
  mkdirSync(path.join(OUT, slug), { recursive: true });
  // Playwright speichert nur PNG oder JPEG: WebP ist bei gleicher Schärfe etwa halb so groß wie JPEG
  const png = await page.screenshot({ type: "png" });
  await sharp(png).webp({ quality: 80 }).toFile(path.join(OUT, slug, `${n}.webp`));
  await page.evaluate(() => document.getElementById("anleitung-markierung")?.remove());
}

/** Jede Anleitung hat so viele Bilder wie Schritte */
function done(slug: string) {
  expect(shots.get(slug), `Anleitung ${slug}: Bilder und Schritte`).toBe(GUIDES.find((g) => g.slug === slug)!.steps.length);
}

const main = (page: Page) => page.locator("main");

/** Erste Position direkt im Dokument schreiben; sie bleibt fürs Bild geöffnet */
async function writePosition(page: Page, title: string, price: string, quantity?: string) {
  const side = page.getByRole("complementary", { name: "Kunde" });
  if (await side.isVisible()) await side.getByRole("button", { name: "Fertig" }).click();
  await page.getByRole("button", { name: /^Erste Position/ }).click();
  await page.getByLabel("Bezeichnung", { exact: true }).fill(title);
  if (quantity) await page.getByLabel("Menge", { exact: true }).fill(quantity);
  await page.getByLabel(/^Einzelpreis/).fill(price);
  await page.keyboard.press("Tab");
}

/** Prüfansicht mit der fertigen Seite */
async function check(page: Page) {
  await page.getByRole("button", { name: "Prüfen", exact: true }).click();
  await expect(page.getByRole("button", { name: "Festschreiben" })).toBeVisible();
}

test("Erste Rechnung schreiben", async ({ page }) => {
  const s = "erste-rechnung";
  await go(page, "/rechnungen");
  const neu = main(page).getByRole("link", { name: "Rechnung schreiben" });
  await shot(page, s, [neu]);
  await neu.click();
  await page.waitForURL(/\/rechnungen\/neu/);
  await clean(page);

  await page.getByRole("button", { name: /^Kunde wählen/ }).click();
  await page.getByRole("complementary", { name: "Kunde" }).getByRole("combobox").first().click();
  const option = page.getByRole("option").first();
  await shot(page, s, [option]);
  await option.click();

  await writePosition(page, "Konzeption und Gestaltung der Startseite", "95", "8");
  await shot(page, s, [page.getByRole("group", { name: "Position 1 bearbeiten" })]);

  await check(page);
  await shot(page, s, [page.getByRole("button", { name: "Festschreiben" })]);
  await page.getByRole("button", { name: /^Speichern/ }).click();
  await expect(page).toHaveURL(/\/rechnungen\/[a-z0-9]+$/);

  await go(page, "/rechnungen");
  await shot(page, s, [main(page).getByRole("button", { name: "Zahlung erfassen" }).first()]);
  done(s);
});

test("Projekt aus einem Angebot anlegen", async ({ page }) => {
  const s = "projekt-aus-angebot";
  // Ein angenommenes Angebot ohne Projekt und ohne Rechnung suchen (Nummern hängen vom Datum der Demo ab)
  await go(page, "/angebote");
  await page.getByRole("tab", { name: /^Angenommen/ }).click();
  const links = main(page).getByRole("link", { name: /^MD-A-/ });
  let href: string | null = null;
  for (const h of await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")))) {
    await page.goto(h!, { waitUntil: "networkidle" });
    if ((await page.getByRole("button", { name: "Zuordnen" }).count()) && (await page.getByRole("button", { name: "Abrechnen" }).count())) {
      href = h;
      break;
    }
  }
  expect(href, "angenommenes Angebot ohne Projekt in der Demo").not.toBeNull();
  await go(page, "/angebote");
  await page.getByRole("tab", { name: /^Angenommen/ }).click();
  const link = main(page).locator(`a[href="${href}"]`).first();
  await shot(page, s, [link]);
  await go(page, href!);

  const assign = page.getByRole("button", { name: "Zuordnen" });
  await shot(page, s, [assign]);
  await assign.click();
  const dialog = page.getByRole("dialog");
  const create = dialog.getByRole("button", { name: /Neues Projekt aus dem Angebot/ });
  await shot(page, s, [create]);
  await create.click();
  await page.waitForURL(/\/projekte\/[a-z0-9]+/);
  await page.waitForLoadState("networkidle");
  await clean(page);
  await shot(page, s, [main(page).getByText(/laut Angebot/).first()]);
  done(s);
});

async function openProject(page: Page, name: string) {
  await go(page, "/projekte");
  const link = main(page).getByRole("link", { name: new RegExp(name) }).first();
  return link;
}

test("Angebot in Teilen abrechnen", async ({ page }) => {
  const s = "angebot-in-teilen-abrechnen";
  const link = await openProject(page, "Bürgerportal Konzeption");
  await shot(page, s, [link]);
  await link.click();
  await page.waitForURL(/\/projekte\/[a-z0-9]+/);
  await page.waitForLoadState("networkidle");
  await clean(page);

  // Die Kontingente der Abschnitte in der Karte „Angebot“ (A1 bis B1), nicht das Budget oben
  await shot(page, s, [main(page).getByText("Anforderungen und Workshops", { exact: true }).first(), page.getByRole("progressbar", { name: /^B1 / })]);

  const bill = page.getByRole("button", { name: "Abrechnen", exact: true }).first();
  await shot(page, s, [bill]);
  await bill.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Abrechnen" })).toBeVisible();
  const boxes = dialog.getByRole("checkbox");
  await shot(page, s, [boxes.first(), boxes.last()]);
  await shot(page, s, [dialog.getByRole("button", { name: /Rechnungsentwurf erstellen/ })]);
  done(s);
});

test("Zeiten erfassen und abrechnen", async ({ page }) => {
  const s = "zeiten-erfassen";
  await go(page, "/projekte");
  await shot(page, s, [page.getByRole("combobox", { name: "Kunde oder Projekt wählen" }).first(), page.getByRole("button", { name: "Stoppuhr starten" }).first()]);

  const link = main(page).getByRole("link", { name: /Bürgerportal Konzeption/ }).first();
  await link.click();
  await page.waitForURL(/\/projekte\/[a-z0-9]+/);
  await page.waitForLoadState("networkidle");
  await clean(page);
  const add = page.getByRole("button", { name: "Zeit erfassen" });
  await shot(page, s, [add]);
  await add.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tätigkeit").fill("Workshop mit dem Fachamt vorbereiten");
  await dialog.getByLabel("Dauer").fill("2,5h");
  await shot(page, s, [dialog.getByRole("combobox", { name: "Abschnitt im Angebot" })]);
  await page.keyboard.press("Escape");

  await shot(page, s, [main(page).getByRole("button", { name: / abrechnen$/ }).first()]);
  done(s);
});

test("Beleg hochladen und verbuchen", async ({ page }) => {
  const s = "beleg-verbuchen";
  await go(page, "/belege");
  const upload = main(page).getByRole("link", { name: "Beleg hochladen" });
  await shot(page, s, [upload]);
  await upload.click();
  await page.waitForURL(/\/belege\/neu/);
  await page.locator("input[type=file]").first().setInputFiles(path.join(process.cwd(), "docs/beispielbelege/zugferd-bueromarkt.pdf"));
  const book = page.getByRole("button", { name: "Verbuchen" });
  await expect(book).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  await clean(page);
  await shot(page, s, [page.getByPlaceholder("z. B. Büromarkt Böttcher AG"), page.getByPlaceholder("Rechnungs-/Bon-Nr.")]);
  await shot(page, s, [page.getByRole("combobox", { name: /^Kategorie/ })]);
  await shot(page, s, [book]);
  done(s);
});

/**
 * Kontoauszug passend zu den gerade offenen Rechnungen (Sparkasse-CSV, Latin-1): Die Beispieldaten entstehen relativ
 * zum heutigen Tag, ein fester Auszug passt deshalb nicht an jedem Tag. Erste offene Rechnung ganz bezahlt, zweite zur
 * Hälfte, damit „Zuordnen“ und „Als Teilzahlung zuordnen“ zu sehen sind.
 */
async function statementForOpenInvoices(page: Page) {
  await go(page, "/rechnungen");
  const rows: { number: string; buyer: string; open: number }[] = [];
  for (const link of await main(page).getByRole("link", { name: /^MD-R-/ }).all()) {
    const text = await link.locator("xpath=ancestor::li[1]").innerText();
    // Zwischen Betrag und € steht ein geschütztes Leerzeichen (Intl)
    const amount = text.match(/(\d{1,3}(?:\.\d{3})*,\d{2})[\s\u00a0\u202f]€/);
    if (!amount || /Bezahlt|Entwurf/.test(text)) continue;
    rows.push({ number: (await link.innerText()).trim(), buyer: text.split("\n")[1]?.trim() ?? "", open: Number(amount[1].replace(/\./g, "").replace(",", ".")) });
    if (rows.length === 2) break;
  }
  expect(rows.length, "zwei offene Rechnungen in den Beispieldaten").toBe(2);
  const d = new Date();
  const day = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getFullYear()).slice(2)}`;
  const money = (n: number) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const q = (v: string) => `"${v}"`;
  const head = ["Auftragskonto", "Buchungstag", "Valutadatum", "Buchungstext", "Verwendungszweck", "Glaeubiger ID", "Mandatsreferenz", "Kundenreferenz (End-to-End)", "Sammlerreferenz", "Lastschrift Ursprungsbetrag", "Auslagenersatz Ruecklastschrift", "Beguenstigter/Zahlungspflichtiger", "Kontonummer/IBAN", "BIC (SWIFT-Code)", "Betrag", "Waehrung", "Info"];
  const line = (r: (typeof rows)[number], amount: number) => ["DE89370400440532013000", day, day, "GUTSCHR. UEBERWEISUNG", `Zahlung Rechnung ${r.number}`, "", "", "NOTPROVIDED", "", "", "", r.buyer, "", "", money(amount), "EUR", "Umsatz gebucht"];
  const csv = [head, line(rows[0], rows[0].open), line(rows[1], Math.round(rows[1].open * 50) / 100)].map((r) => r.map(q).join(";")).join("\r\n") + "\r\n";
  const file = path.join(OUT, "..", "..", "test-results", "kontoauszug-anleitung.csv");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(csv, "latin1"));
  return file;
}

test("Kontoauszug abgleichen", async ({ page }) => {
  const s = "bankabgleich";
  const statement = await statementForOpenInvoices(page);
  await go(page, "/bankabgleich");
  await shot(page, s, [main(page).getByRole("button", { name: /Kontoauszug hierher/ })]);
  await page.locator("input[type=file]").first().setInputFiles(statement);
  const assign = main(page).getByRole("button", { name: "Zuordnen", exact: true }).first();
  await expect(assign).toBeVisible({ timeout: 30_000 });
  await shot(page, s, [assign]);
  await shot(page, s, [main(page).getByRole("button", { name: "Als Teilzahlung zuordnen" }).first()]);
  done(s);
});

test("Steuer-Paket für die Steuerberatung", async ({ page }) => {
  const s = "steuer-paket";
  await go(page, "/berichte");
  await shot(page, s, [page.getByRole("radio", { name: "Monat" }), page.getByRole("radio", { name: "Jahr" })]);
  await shot(page, s, [main(page).getByRole("link", { name: /Steuer-Paket/ })]);
  done(s);
});


async function open(page: Page, link: Locator, url: RegExp) {
  await link.click();
  await page.waitForURL(url);
  await page.waitForLoadState("networkidle");
}

test("Angebot schreiben und nachfassen", async ({ page }) => {
  const s = "angebot-schreiben";
  await go(page, "/angebote");
  const neu = main(page).getByRole("link", { name: "Angebot erstellen" });
  await shot(page, s, [neu]);
  await open(page, neu, /\/angebote\/neu/);
  await page.getByRole("button", { name: /^Kunde wählen/ }).click();
  await page.getByRole("complementary", { name: "Kunde" }).getByRole("combobox").first().click();
  const option = page.getByRole("option").first();
  await shot(page, s, [option]);
  await option.click();
  await writePosition(page, "Konzeption und Workshop", "110", "12");
  await shot(page, s, [page.getByRole("group", { name: "Position 1 bearbeiten" })]);
  await check(page);
  await shot(page, s, [page.getByRole("button", { name: /^Festschreiben/ })]);
  await page.getByRole("button", { name: /^Speichern/ }).click();
  await expect(page).toHaveURL(/\/angebote\/[a-z0-9]+$/);

  // Ein versendetes Angebot: Status und Nachfassen
  await go(page, "/angebote");
  await page.getByRole("tab", { name: /^Gesendet/ }).click();
  await open(page, main(page).getByRole("link", { name: /^MD-A-/ }).first(), /\/angebote\/[a-z0-9]+$/);
  await page.getByRole("button", { name: "Status" }).click();
  await shot(page, s, [page.getByRole("menuitem", { name: "Angenommen" }), page.getByRole("menuitem", { name: /^Nachfassen/ })]);
  await shot(page, s, [page.getByRole("menuitem", { name: "Neue Fassung anlegen" })]);
  await page.keyboard.press("Escape");
  done(s);
});

test("Abschläge und Schlussrechnung", async ({ page }) => {
  const s = "abschlagsrechnungen";
  // Zahlungsplan im Editor eines neuen Angebots
  await go(page, "/angebote/neu");
  await writePosition(page, "Neue Website", "8000", "1");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Zahlungsplan", exact: true }).click();
  await page.getByRole("button", { name: "Zahlungsplan anlegen" }).click();
  await page.getByLabel("Anteil in %").fill("30");
  await page.keyboard.press("Tab");
  await shot(page, s, [page.getByLabel("Abschlag 1: Anlass"), page.getByText(/^Abschläge zusammen/)]);

  // Das festgeschriebene Angebot mit Zahlungsplan aus den Beispieldaten
  // Lumen hat mehrere offene Angebote; das mit Zahlungsplan zeigt die Karte „Zahlungsplan“
  await go(page, "/angebote");
  const hrefs = await main(page).locator("li", { hasText: "Lumen Architekten" }).getByRole("link", { name: /^MD-A-/ }).evaluateAll((els) => els.map((e) => e.getAttribute("href")!));
  for (const href of hrefs) {
    await go(page, href);
    if (await page.locator("#zahlungsplan").count()) break;
  }
  await shot(page, s, [page.getByText(/^1\. Abschlag: 30 %/).first()]);
  const card = page.locator("#zahlungsplan");
  await shot(page, s, [card.getByRole("button", { name: "Abschlag stellen" }).first()]);
  await shot(page, s, [card.getByRole("button", { name: "Schlussrechnung stellen" })]);
  done(s);
});

test("Zahlungserinnerung und Mahnung", async ({ page }) => {
  const s = "zahlungserinnerung";
  await go(page, "/rechnungen");
  const link = main(page).getByRole("link", { name: "Zahlungserinnerung" }).first();
  await shot(page, s, [link]);
  await open(page, link, /\/rechnungen\/[a-z0-9]+/);
  const create = page.getByRole("button", { name: "Zahlungserinnerung erstellen" });
  await shot(page, s, [create]);
  await create.click();
  await shot(page, s, [page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "Erstellen" })]);
  done(s);
});

/** Eine festgeschriebene, offene Rechnung (nicht überfällig) */
async function openInvoice(page: Page) {
  await go(page, "/rechnungen");
  await page.getByRole("tab", { name: /^Offen/ }).click();
  await open(page, main(page).getByRole("link", { name: /^MD-R-/ }).first(), /\/rechnungen\/[a-z0-9]+$/);
}

test("Rechnung stornieren oder korrigieren", async ({ page }) => {
  const s = "rechnung-stornieren";
  await openInvoice(page);
  const more = page.getByRole("button", { name: "Weitere Aktionen" });
  await shot(page, s, [more]);
  await more.click();
  const storno = page.getByRole("menuitem", { name: /Stornorechnung erstellen/ });
  await shot(page, s, [storno]);
  await storno.click();
  await shot(page, s, [page.getByRole("dialog").or(page.getByRole("alertdialog")).getByRole("button", { name: "Stornorechnung erstellen" })]);
  done(s);
});

test("Rechnung als E-Rechnung versenden", async ({ page }) => {
  const s = "rechnung-versenden";
  await openInvoice(page);
  const send = page.getByRole("button", { name: "Versenden" }).first();
  await shot(page, s, [send]);
  await send.click();
  const dialog = page.getByRole("dialog");
  await shot(page, s, [dialog.getByRole("link", { name: /Versand-Paket herunterladen/ }), dialog.getByRole("textbox").last()]);
  await page.keyboard.press("Escape");
  await shot(page, s, [page.getByRole("button", { name: /E-Rechnung-Check/ })]);
  done(s);
});

test("Abo für wiederkehrende Rechnungen", async ({ page }) => {
  const s = "abo-anlegen";
  await go(page, "/rechnungen/neu");
  await page.getByRole("button", { name: /^Kunde wählen/ }).click();
  await page.getByRole("complementary", { name: "Kunde" }).getByRole("combobox").first().click();
  await page.getByRole("option").first().click();
  await writePosition(page, "Wartung und Hosting {monat}", "120");
  await shot(page, s, [page.getByRole("group", { name: "Position 1 bearbeiten" })]);
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  const item = page.getByRole("menuitem", { name: "Als Abo speichern" });
  await shot(page, s, [item]);
  await item.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("z. B. Hosting & Wartung").fill("Wartung und Hosting");
  await shot(page, s, [dialog.getByPlaceholder("z. B. Hosting & Wartung"), dialog.getByRole("switch")]);
  done(s);
});

test("Stand für den Kunden schicken", async ({ page }) => {
  const s = "stand-fuer-kunden";
  await go(page, "/projekte");
  await open(page, main(page).getByRole("link", { name: /Bürgerportal Konzeption/ }).first(), /\/projekte\/[a-z0-9]+/);
  const btn = page.getByRole("button", { name: "Stand für den Kunden" });
  await shot(page, s, [btn]);
  await btn.click();
  const dialog = page.getByRole("dialog");
  await shot(page, s, [dialog.getByRole("button", { name: "Text kopieren" }), dialog.getByRole("link", { name: /PDF herunterladen/ }).or(dialog.getByRole("button", { name: /PDF herunterladen/ }))]);
  done(s);
});

test("Fahrten mit dem eigenen Auto", async ({ page }) => {
  const s = "fahrten";
  await go(page, "/fahrten");
  const add = main(page).getByRole("button", { name: "Fahrt erfassen" }).first();
  await shot(page, s, [add]);
  await add.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("z. B. Büro Musterstadt").fill("Büro");
  await dialog.getByPlaceholder("z. B. Kunde in Beispielstadt").fill("Rathaus Musterstadt");
  await dialog.getByPlaceholder("z. B. Workshop mit Muster GmbH").fill("Workshop mit dem Fachamt");
  await dialog.getByPlaceholder("0", { exact: true }).fill("23");
  await shot(page, s, [dialog.getByPlaceholder("z. B. Büro Musterstadt"), dialog.getByRole("button", { name: /Kilometer verdoppeln/ })]);
  await shot(page, s, [dialog.getByRole("button", { name: "Fahrt erfassen" })]);
  done(s);
});

test("Anlagen und Abschreibung", async ({ page }) => {
  const s = "anlagen";
  await go(page, "/anlagen");
  const add = main(page).getByRole("button", { name: "Gerät aus Privatbesitz einlegen" });
  await shot(page, s, [add]);
  await add.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("z. B. MacBook Pro 14").fill("Monitor 27 Zoll");
  await shot(page, s, [dialog.getByPlaceholder("z. B. MacBook Pro 14"), dialog.getByRole("combobox")]);
  done(s);
});

test("Umsatzsteuer-Voranmeldung abgeben", async ({ page }) => {
  const s = "voranmeldung";
  await go(page, "/berichte");
  await shot(page, s, [page.getByRole("radio", { name: "Monat" }), page.getByRole("combobox", { name: "Monat" })]);
  await shot(page, s, [main(page).getByRole("button", { name: /^Kz \d+ kopieren/ }).first(), main(page).getByRole("button", { name: /^Kz \d+ kopieren/ }).last()]);
  await shot(page, s, [main(page).getByRole("link", { name: "Datei für Mein ELSTER" })]);
  await shot(page, s, [main(page).getByRole("button", { name: "Als abgegeben markieren" })]);
  done(s);
});

test("Jahresabschluss und EÜR", async ({ page }) => {
  const s = "jahresabschluss";
  await go(page, "/berichte/jahresabschluss");
  const checks = main(page).locator("a").filter({ hasText: /Keine Rechnungsentwürfe|Zeiten abgerechnet|Voranmeldungen/ });
  await shot(page, s, [checks.first(), checks.last()]);
  await shot(page, s, [main(page).getByRole("button", { name: /abschließen$/ })]);
  await shot(page, s, [main(page).getByRole("link", { name: /Steuer-Paket/ }), main(page).getByRole("link", { name: "EÜR als PDF" })]);
  done(s);
});

test("Kunden anlegen", async ({ page }) => {
  const s = "kunde-anlegen";
  await go(page, "/kunden");
  const add = main(page).getByRole("button", { name: "Kunde anlegen" });
  await shot(page, s, [add]);
  await add.click();
  const dialog = page.getByRole("dialog");
  await shot(page, s, [dialog.getByRole("radio", { name: "Firma" }), dialog.locator('input[name="countryCode"]')]);
  await shot(page, s, [dialog.getByRole("button", { name: /^Steuer & E-Rechnung/ })]);
  done(s);
});

test("Nur zeigen, was du brauchst", async ({ page }) => {
  const s = "arbeitsweise";
  await go(page, "/einstellungen/arbeitsweise");
  const switches = main(page).getByRole("switch", { name: /Ich / });
  await shot(page, s, [switches.first(), switches.last()]);
  await go(page, "/");
  await shot(page, s, [page.getByRole("link", { name: "Zeiterfassung", exact: true }).first(), page.getByRole("link", { name: "Projekte", exact: true }).first()]);
  done(s);
});

test("Layout und Texte anpassen", async ({ page }) => {
  const s = "layout-anpassen";
  await go(page, "/vorlagen");
  const layout = main(page).locator("a").filter({ hasText: "Muster Digital" }).first();
  await shot(page, s, [layout]);
  await open(page, layout, /\/vorlagen\/[a-z0-9]+/);
  await shot(page, s, [page.getByRole("radio", { name: "Studio Clean" }), page.getByRole("button", { name: /Logo hierher ziehen/ })]);
  await go(page, "/einstellungen/textbausteine");
  await shot(page, s, [main(page).getByRole("button", { name: "Baustein anlegen" })]);
  done(s);
});

test("Sicherung einrichten", async ({ page }) => {
  const s = "sicherung";
  await go(page, "/einstellungen/system");
  await shot(page, s, [main(page).getByRole("link", { name: "Backup herunterladen" })]);
  await shot(page, s, [main(page).getByText("Automatisch sichern", { exact: true }), main(page).getByRole("switch").first()]);
  await shot(page, s, [main(page).getByText("Nach Zeitplan", { exact: true }), main(page).getByText("Download von Hand", { exact: true })]);
  await shot(page, s, [main(page).getByRole("button", { name: "Sicherung zurückspielen" })]);
  done(s);
});

test("Mit einem KI-Assistenten arbeiten", async ({ page }) => {
  const s = "ki-assistent";
  await go(page, "/einstellungen/ki-assistenten");
  await shot(page, s, [main(page).getByRole("button", { name: "Zugang anlegen" })]);
  await shot(page, s, [main(page).getByText("Was der Assistent darf", { exact: true })]);
  done(s);
});

test("jede Anleitung hat zu jedem Schritt ein Bild", () => {
  for (const g of GUIDES) g.steps.forEach((_, i) => expect(existsSync(path.join(OUT, g.slug, `${i + 1}.webp`)), `${g.slug} Schritt ${i + 1}`).toBe(true));
});
