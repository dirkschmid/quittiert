import { expect, test, type Browser, type Page } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Stoppuhr geräteübergreifend: zwei Browser-Kontexte mit getrenntem Speicher (wie Laptop und Handy). Auf dem einen
 * gestartet, läuft sie auf dem anderen; dort unter einer Minute gestoppt, wird nichts gebucht und beide stehen still.
 * Auf schmalen Bildschirmen fragt ein kleines Fenster vor dem Start nach Tätigkeit und Projekt.
 */
async function device(browser: Browser, viewport: { width: number; height: number }): Promise<Page> {
  const context = await browser.newContext({ viewport, locale: "de-DE", timezoneId: "Europe/Berlin" });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  return page;
}

const startButton = (p: Page) => p.getByRole("button", { name: "Stoppuhr starten" });
const stopButton = (p: Page) => p.getByRole("button", { name: "Stoppen und speichern" });

test("Stoppuhr: am Laptop starten, am Handy sehen und stoppen", async ({ browser }) => {
  const laptop = await device(browser, { width: 1440, height: 900 });
  const handy = await device(browser, { width: 390, height: 844 });

  // Laptop: starten (über die Tätigkeit in der Leiste oder, wenn sie fehlt, über das Startfenster)
  await startButton(laptop).click();
  const panelStart = laptop.getByRole("button", { name: "Starten", exact: true });
  if (await panelStart.waitFor({ timeout: 2_000 }).then(() => true, () => false)) await panelStart.click();
  await expect(stopButton(laptop)).toBeVisible();
  await laptop.waitForTimeout(500);

  // Handy: holt den laufenden Stand vom Server, sobald die Seite geladen bzw. wieder im Vordergrund ist
  await handy.reload();
  await expect(stopButton(handy)).toBeVisible({ timeout: 10_000 });

  // Unter einer Minute gestoppt: nichts gebucht, Hinweis mit „Weiterlaufen lassen“
  await stopButton(handy).click();
  await expect(handy.getByText("Unter einer Minute, nichts gespeichert")).toBeVisible();
  await expect(startButton(handy)).toBeVisible();

  // Laptop erfährt es beim nächsten Abgleich (Fokus bzw. Neuladen)
  await laptop.waitForTimeout(800);
  await laptop.reload();
  await expect(startButton(laptop)).toBeVisible({ timeout: 10_000 });

  // Handy: Start fragt zuerst, woran gearbeitet wird
  await startButton(handy).click();
  await expect(handy.getByText("Woran arbeitest du?")).toBeVisible();
  await handy.getByLabel("Tätigkeit").last().fill("Test vom Handy");
  await handy.getByRole("button", { name: "Starten", exact: true }).click();
  await expect(stopButton(handy)).toBeVisible();
  // aufräumen: unter einer Minute stoppen
  await stopButton(handy).click();
  await expect(startButton(handy)).toBeVisible();

  await laptop.context().close();
  await handy.context().close();
});
