import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Barrierefreiheit nach WCAG 2.2 AA (automatisch prüfbarer Teil, axe-core): jede Hauptseite, hell und dunkel,
 * Desktop und Smartphone. Ein Verstoß lässt den Test scheitern; die Meldung nennt Regel, Stelle und Hilfe-Link.
 * Was axe nicht prüfen kann (sinnvolle Reihenfolge beim Vorlesen, verständliche Texte), bleibt Handarbeit.
 * Ohne Daten wären viele Ansichten leer: Der Test legt vorher einen Kunden, ein Angebot und eine Rechnung über die
 * Oberfläche an (siehe durchlauf.spec.ts) oder läuft danach. Leere Zustände sind trotzdem geprüft.
 */

// Nur lesen und anmelden: Die vier Läufe (hell, dunkel, Desktop, Smartphone) kommen sich nicht in die Quere und dürfen
// parallel laufen, sobald es mehrere Worker gibt (CI: E2E_WORKERS=4). Mit einem Worker bleibt alles nacheinander.
test.describe.configure({ mode: "parallel" });

const PAGES = [
  "/",
  "/rechnungen",
  "/rechnungen/abos",
  "/rechnungen/neu",
  "/angebote",
  "/angebote/neu",
  "/belege",
  "/bankabgleich",
  "/berichte",
  "/berichte/jahresabschluss",
  "/berichte/steuererklaerung?jahr=2026",
  "/berichte?bericht=auswertungen&jahr=2026&zeitraum=J",
  "/anlagen",
  "/kunden",
  "/projekte",
  "/zeiterfassung",
  "/fahrten",
  "/homeoffice",
  "/vorlagen",
  "/einstellungen", "/einstellungen/steuern", "/einstellungen/dokumente", "/einstellungen/arbeitsweise",
  "/einstellungen/leistungen",
  "/einstellungen/textbausteine",
  "/einstellungen/kalender",
  "/einstellungen/bankprofile",
  "/einstellungen/ki-assistenten",
  "/einstellungen/system",
  "/hilfe",
  "/hilfe/so-gehts",
  "/hilfe/so-gehts/erste-rechnung",
];

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function check(page: Page, label: string) {
  // Die Dokumentvorschau zeigt Rechnung und Angebot in den Farben, die du in der Vorlage wählst; sie ist ein Abbild des
  // PDFs, keine Bedienoberfläche, und bleibt deshalb außen vor
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude("[data-document-preview]").analyze();
  const report = violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n    ")}\n    ${v.helpUrl}`);
  expect.soft(report, `${label}: ${violations.length} Verstöße`).toEqual([]);
}

async function login(page: Page) {
  await page.goto("/login");
  await check(page, "/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.keyboard.press("Enter");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

for (const theme of ["light", "dark"] as const) {
  for (const [device, viewport] of [
    ["Desktop", { width: 1440, height: 900 }],
    ["Smartphone", { width: 390, height: 844 }],
  ] as const) {
    test(`WCAG 2.2 AA · ${device} · ${theme === "light" ? "hell" : "dunkel"}`, async ({ browser }) => {
      test.setTimeout(180_000);
      const context = await browser.newContext({ viewport, locale: "de-DE", timezoneId: "Europe/Berlin" });
      await context.addInitScript((t) => localStorage.setItem("theme", t), theme);
      const page = await context.newPage();
      await login(page);
      for (const path of PAGES) {
        await test.step(path, async () => {
          await page.goto(path);
          await page.waitForLoadState("networkidle");
          await check(page, path);
        });
      }
      // Detailseiten haben wechselnde IDs: über die Listen öffnen, sofern es Kunden oder Projekte gibt
      await test.step("Kundenseite und Projektseite", async () => {
        await page.goto("/kunden");
        await page.waitForLoadState("networkidle");
        const customer = page.locator('main a[href^="/kunden/c"]').first();
        if (await customer.count()) {
          await page.goto((await customer.getAttribute("href"))!);
          await page.waitForLoadState("networkidle");
          await check(page, "/kunden/[id]");
        }
        await page.goto("/projekte");
        await page.waitForLoadState("networkidle");
        const project = page.locator('main a[href^="/projekte/"]').first();
        if (await project.count()) {
          await page.goto((await project.getAttribute("href"))!);
          await page.waitForLoadState("networkidle");
          await check(page, "/projekte/[id]");
        }
      });
      // Formulare in Dialogen sieht der Seitenlauf nicht
      await test.step("Dialog Neues Projekt", async () => {
        await page.goto("/projekte");
        await page.waitForLoadState("networkidle");
        await page.getByRole("button", { name: "Neues Projekt" }).first().click();
        await expect(page.getByRole("dialog").getByLabel("Projektname")).toBeFocused();
        await check(page, "/projekte, Dialog Neues Projekt");
      });
      await context.close();
    });
  }
}

test("Tastatur: „Zum Inhalt springen“ führt am Menü vorbei", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.keyboard.press("Enter");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await page.goto("/rechnungen");
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Zum Inhalt springen" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#inhalt")).toBeFocused();
  // Der nächste Halt liegt im Inhalt, nicht im Menü oder in der Kopfzeile
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest("main") && !document.activeElement.closest("header"))).toBe(true);
});
