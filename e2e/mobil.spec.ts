import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Unterwegs auf dem Smartphone (390 × 844): Menü als Drawer, keine Seite scrollt seitlich und nichts ragt über den Rand, Beleg-Upload bietet die
 * Kamera an, Angebots-Entwürfe lassen sich aus der Übersicht löschen (mit Rückfrage), versendete Angebote nicht.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("Smartphone: Drawer, Layout, Kamera-Upload, Entwurf löschen", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`Seitenfehler: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 500) problems.push(`Server ${r.status()}: ${r.url()}`);
  });

  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  // ── Kein seitliches Scrollen und nichts ragt über den Rand, auch nicht in den Editoren ──
  // Einzelne Elemente prüfen: Eine Karte mit overflow-hidden versteckt sonst, dass ihr Inhalt abgeschnitten ist
  for (const path of ["/", "/angebote", "/angebote/neu", "/rechnungen", "/rechnungen/neu", "/belege", "/belege/neu", "/bankabgleich", "/zeiterfassung", "/kunden", "/projekte", "/fahrten", "/homeoffice", "/berichte", "/einstellungen", "/einstellungen/steuern", "/einstellungen/dokumente", "/einstellungen/arbeitsweise", "/vorlagen"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const { sw, cw, outside } = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      // Absichtlich seitlich scrollbare Bereiche (z. B. Reiter) zählen nicht
      const inScroller = (el: Element) => {
        for (let a = el.parentElement; a; a = a.parentElement) if (["auto", "scroll"].includes(getComputedStyle(a).overflowX)) return true;
        return false;
      };
      const outside = [...document.querySelectorAll("main *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.height > 1 && r.right > vw + 1 && !inScroller(el);
        })
        .map((el) => `${el.tagName.toLowerCase()} „${(el.textContent ?? "").trim().slice(0, 40)}“`)
        .slice(0, 5);
      return { sw: document.documentElement.scrollWidth, cw: vw, outside };
    });
    expect(sw, `${path} scrollt seitlich`).toBeLessThanOrEqual(cw + 1);
    expect(outside, `${path}: ragt über den rechten Rand`).toEqual([]);
    // Felder in Fingergröße; in Gruppen (Suche) zählt der Rahmen, das Feld darin füllt ihn aus
    const low = await page.evaluate(() =>
      [...document.querySelectorAll('main [data-slot="input"], main [data-slot="input-group"], main [data-slot="select-trigger"], main .field-trigger, main select')]
        .filter((el) => el.getAttribute("type") !== "color")
        .map((el) => ({ h: el.getBoundingClientRect().height, name: el.getAttribute("aria-label") ?? el.id ?? el.tagName }))
        .filter((x) => x.h > 0 && x.h < 43.5)
        .map((x) => `${x.name}: ${x.h} px`),
    );
    expect(low, `${path}: Felder unter 44 px`).toEqual([]);
  }

  // ── Angebote als Tab, weitere Bereiche über „Mehr“ in der Leiste unten ──
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
  await nav.getByRole("link", { name: "Angebote" }).click();
  await expect(page).toHaveURL(/\/angebote$/);
  await nav.getByRole("button", { name: /Mehr/ }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("link", { name: /Belege/ })).toBeVisible();
  await drawer.getByRole("link", { name: /Belege/ }).click();
  await expect(page).toHaveURL(/\/belege$/);
  await expect(page.getByRole("dialog")).toBeHidden();

  // ── Beleg-Upload: Kamera (Rückkamera) und Bilder aller Art ──
  await page.goto("/belege/neu");
  await expect(page.getByRole("button", { name: "Beleg fotografieren" })).toBeVisible();
  await expect(page.locator('input[type=file][capture="environment"]')).toHaveAttribute("accept", "image/*");
  await expect(page.locator("input[type=file]:not([capture])")).toHaveAttribute("accept", /image\/\*,application\/pdf/);

  // ── Angebots-Entwurf anlegen und aus der Übersicht löschen ──
  await page.goto("/angebote/neu");
  // Next hält die vorige Seite versteckt im DOM – daher nur sichtbare Felder
  const panel = page.getByRole("dialog");
  await page.getByRole("button", { name: /^Kunde wählen/ }).filter({ visible: true }).click();
  const byHand = panel.getByRole("button", { name: "Von Hand eintragen" });
  await expect(byHand.or(panel.getByLabel("Firma oder Name"))).toBeVisible();
  if (await byHand.isVisible()) await byHand.click();
  await panel.getByLabel("Firma oder Name").fill("Mobil-Test GmbH");
  await panel.getByRole("button", { name: "Fertig" }).click();
  await page.getByRole("button", { name: "Position hinzufügen" }).filter({ visible: true }).click();
  await panel.getByLabel("Bezeichnung", { exact: true }).fill("Beratung");
  await panel.getByRole("button", { name: "Fertig" }).click();
  await page.locator("button:visible", { hasText: "Speichern" }).first().click();
  await expect(page).toHaveURL(/\/angebote\/(?!neu)[a-z0-9]+$/);
  await page.goto("/angebote");
  // Auf dem Smartphone ist die Liste eine Kartenliste, keine Tabelle
  const row = page.getByRole("listitem").filter({ hasText: "Mobil-Test GmbH" });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: /Aktionen für/ }).click();
  await page.getByRole("menuitem", { name: "Entwurf löschen" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByText("Angebots-Entwurf wirklich löschen?")).toBeVisible();
  await confirm.getByRole("button", { name: "Löschen" }).click();
  await expect(page.getByText("Angebots-Entwurf gelöscht")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Mobil-Test GmbH" })).toHaveCount(0);

  expect(problems).toEqual([]);
});

/**
 * Kleinstes übliches iPhone (SE, 320 × 568): Nach dem Fotografieren liegen die Aktionen des Belegs über der Tab-Leiste,
 * sind mindestens 44 px hoch und lassen sich bedienen; ein falsch fotografierter Beleg lässt sich gleich wieder löschen.
 * Früher schob die feste Seitenhöhe die Leiste unter die Tab-Leiste, „…“ und „Verbuchen“ waren nicht zu treffen.
 */
test("Smartphone: Beleg fotografieren, Aktionen erreichbar, gleich wieder löschen", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 } });
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/belege/neu");
  // Eigene Datei je Lauf, sonst erkennt die App ein Duplikat
  const photo = Buffer.concat([readFileSync("docs/beispielbelege/bewirtung-foto.png"), Buffer.from(`e2e-${Date.now()}`)]);
  await page.locator('input[type=file][capture="environment"]').setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: photo });
  await expect(page).toHaveURL(/\/belege\/[a-z0-9]{20,}/, { timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(/Felder automatisch erkannt/)).toBeVisible();

  const reachable = async (name: string) => {
    const button = page.getByRole("button", { name }).first();
    const box = (await button.boundingBox())!;
    expect(box.height, `${name}: mindestens 44 px`).toBeGreaterThanOrEqual(44);
    const onTop = await button.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)), [box.x + box.width / 2, box.y + box.height / 2]);
    expect(onTop, `${name}: nicht verdeckt`).toBe(true);
  };
  await expect(async () => {
    for (const name of ["Weitere Aktionen", "Klärungsbedarf", "Verbuchen"]) await reachable(name);
  }).toPass({ timeout: 5_000 });
  // Auch ganz unten im Formular bleibt die Leiste bedienbar
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await reachable("Verbuchen");

  // Fehlende Angaben: Die Meldung nennt sie, und das erste offene Feld ist im Bild und angewählt
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "Verbuchen" }).click();
  await expect(page.getByText("Zum Verbuchen fehlt noch: Anlass und Gäste.")).toBeVisible();
  await expect(page.getByLabel("Anlass")).toBeFocused();
  await expect(page.getByLabel("Anlass")).toBeInViewport({ ratio: 1 });

  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("menuitem", { name: "Löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Löschen" }).click();
  await expect(page).toHaveURL(/\/belege$/);
  await expect(page.getByText("Beleg gelöscht")).toBeVisible();
  await page.close();
});
