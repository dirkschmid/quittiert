import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);

/** Handy: Zurück und Titel oben und haftend, das Original erst auf Tipp und mit der Zurück-Taste wieder zu. */
test("Beleg mit Datei am Handy: zurück, Original, Änderungen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/belege/neu");
  const photo = Buffer.concat([readFileSync("docs/beispielbelege/bewirtung-foto.png"), Buffer.from(`handy-${Date.now()}`)]);
  await page.locator('input[type=file][capture="environment"]').setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: photo });
  await expect(page).toHaveURL(/\/belege\/[a-z0-9]{20,}/, { timeout: 60_000 });
  const url = page.url();

  const back = page.getByLabel("Zurück zu den Belegen").filter({ visible: true });
  const view = page.getByRole("button", { name: "Original ansehen" });
  await expect(back).toBeVisible();
  const box = (await back.boundingBox())!;
  expect(box.y).toBeLessThan(120);
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await axe(page);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/beleg-oben.png` });

  // Unten im Formular bleiben beide erreichbar
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  for (const b of [back, view]) {
    const r = (await b.boundingBox())!;
    expect(await b.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)), [r.x + r.width / 2, r.y + r.height / 2])).toBe(true);
  }
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/beleg-unten.png` });

  await view.click();
  const dialog = page.getByRole("dialog", { name: "Original" });
  await expect(dialog.getByRole("img", { name: "Beleg" })).toBeVisible();
  await axe(page);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/beleg-original.png` });
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  expect(page.url()).toBe(url);
  await view.click();
  await dialog.getByRole("button", { name: "Original schließen" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(view).toBeFocused();

  // Offene Änderungen gehen nicht still verloren
  await page.getByLabel("Lieferant").fill("Probe");
  await back.click();
  await page.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await expect(page.getByLabel("Lieferant")).toHaveValue("Probe");
  await back.click();
  await page.getByRole("button", { name: "Nicht speichern" }).click();
  await expect(page).toHaveURL(/\/belege$/);

  // Tablet ohne, großer Bildschirm mit Original daneben
  await page.goto(url);
  for (const width of [820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const pane = page.getByRole("img", { name: "Beleg" });
    if (width < 1024) await expect(view).toBeVisible();
    else await expect(pane).toBeVisible();
    await expect(width < 1024 ? pane : view).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/beleg-${width}.png` });
  }

  // Aufräumen
  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("menuitem", { name: "Löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Löschen" }).click();
  await expect(page).toHaveURL(/\/belege$/);
});

/** Reine XML-Rechnung: lesbar ohne seitliches Schieben, Eingaben überstehen das Ansehen. */
test("E-Rechnung ohne PDF am Handy ansehen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  await page.goto("/belege/neu");
  const xml = Buffer.concat([readFileSync("docs/beispielbelege/xrechnung-wolkenwerk.xml"), Buffer.from(`<!-- ${Date.now()} -->`)]);
  await page.locator("input[type=file]:not([capture])").first().setInputFiles({ name: "rechnung.xml", mimeType: "text/xml", buffer: xml });
  await expect(page).toHaveURL(/\/belege\/[a-z0-9]{20,}/, { timeout: 60_000 });

  await page.getByLabel("Notiz").fill("Bleibt stehen");
  await page.getByRole("button", { name: "Original ansehen" }).click();
  const dialog = page.getByRole("dialog", { name: "Original" });
  const sheet = dialog.getByRole("article");
  await expect(sheet).toBeVisible();
  expect(await sheet.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/beleg-xml.png` });
  await axe(page);
  await dialog.getByRole("button", { name: "Original schließen" }).click();
  await expect(page.getByLabel("Notiz")).toHaveValue("Bleibt stehen");

  await page.getByRole("button", { name: "Weitere Aktionen" }).click();
  await page.getByRole("menuitem", { name: "Löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Löschen" }).click();
  await expect(page).toHaveURL(/\/belege$/);
});
