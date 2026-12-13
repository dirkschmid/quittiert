import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { GUIDES } from "../../src/features/guides/guides";

/**
 * Spielt jede Anleitung auf den Demo-Daten durch und fotografiert jeden Schritt, die Klickstelle markiert.
 * Bilder: public/anleitungen/<slug>/<n>.jpg. Findet ein Schritt seinen Knopf nicht mehr, scheitert der Lauf:
 * Dann ist die Anleitung veraltet und muss angepasst werden (Text in src/features/guides/guides.ts).
 */
test.describe.configure({ mode: "serial" });

const OUT = path.join(process.cwd(), "public", "anleitungen");
const shots = new Map<string, number>();

/** Demo-Hinweis ausblenden: Die Bilder sollen wie die eigene Installation aussehen */
async function clean(page: Page) {
  await page.addStyleTag({ content: "[data-demo-banner]{display:none!important}" });
  await page.evaluate(() => document.querySelectorAll('[role="note"]').forEach((n) => n.textContent?.includes("Demo mit ausgedachten Daten") && n.setAttribute("data-demo-banner", "")));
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
  if (targets.length) {
    await targets[0].scrollIntoViewIfNeeded();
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
          border: "3px solid #a3e635", borderRadius: "12px", boxShadow: "0 0 0 2px rgba(10,10,10,.85), 0 0 0 9999px rgba(10,10,10,.08)",
          zIndex: "2147483647", pointerEvents: "none",
        });
        document.body.appendChild(d);
      },
      { x, y, w: r - x, h: btm - y },
    );
  }
  mkdirSync(path.join(OUT, slug), { recursive: true });
  await page.screenshot({ path: path.join(OUT, slug, `${n}.jpg`), type: "jpeg", quality: 80 });
  await page.evaluate(() => document.getElementById("anleitung-markierung")?.remove());
}

/** Jede Anleitung hat so viele Bilder wie Schritte */
function done(slug: string) {
  expect(shots.get(slug), `Anleitung ${slug}: Bilder und Schritte`).toBe(GUIDES.find((g) => g.slug === slug)!.steps.length);
}

const main = (page: Page) => page.locator("main");

test("Erste Rechnung schreiben", async ({ page }) => {
  const s = "erste-rechnung";
  await go(page, "/rechnungen");
  const neu = main(page).getByRole("link", { name: "Rechnung schreiben" });
  await shot(page, s, [neu]);
  await neu.click();
  await page.waitForURL(/\/rechnungen\/neu/);
  await clean(page);

  await page.getByRole("combobox", { name: "Kunde: noch keiner gewählt" }).click();
  const option = page.getByRole("option").first();
  await shot(page, s, [option]);
  await option.click();

  await page.getByLabel("Bezeichnung Position 1").fill("Konzeption und Gestaltung der Startseite");
  await page.getByLabel("Menge").first().fill("8");
  await page.getByLabel("Einzelpreis netto").first().fill("95");
  await page.keyboard.press("Tab");
  await shot(page, s, [page.getByLabel("Bezeichnung Position 1"), page.getByLabel("Einzelpreis netto").first()]);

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

test("Kontoauszug abgleichen", async ({ page }) => {
  const s = "bankabgleich";
  await go(page, "/bankabgleich");
  await shot(page, s, [main(page).getByRole("button", { name: /Kontoauszug hierher/ })]);
  await page.locator("input[type=file]").first().setInputFiles(path.join(process.cwd(), "docs/beispielumsaetze/sparkasse-umsaetze.csv"));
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

test("jede Anleitung hat Bilder", () => {
  for (const g of GUIDES) expect(shots.get(g.slug), g.slug).toBe(g.steps.length);
});
