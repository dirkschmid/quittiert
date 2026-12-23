import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { E2E_STORAGE_DIR } from "../src/test/test-db";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Bank verbinden (Vivid): Eingabe, Fehler, verbundener Zustand, Trennen. Die echte Schnittstelle wird nie aufgerufen: Der
 * falsche Schlüssel scheitert vorher, und „gerade abgerufen“ hält den täglichen Abruf zurück.
 */
const file = path.join(path.resolve(E2E_STORAGE_DIR), "config", "bankabruf.json");

async function check(page: Page, name: string) {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/bank-${name}-${width}.png` });
  }
}

test("Bank verbinden, Status im Bankabgleich, trennen", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/einstellungen/bankprofile");
  await page.getByLabel("API-Schlüssel").fill("falsch");
  await page.getByRole("button", { name: "Prüfen und verbinden" }).click();
  await expect(page.getByText(/kein API-Schlüssel von Vivid/)).toBeVisible();
  await check(page, "form");

  const now = new Date().toISOString();
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ provider: "vivid", apiKey: "vivid_sk_v1_nurfuerdentest", connectedAt: now, triedAt: now, syncedAt: now, error: "Der API-Schlüssel ist abgelaufen. Leg in Vivid Business einen neuen API-Schlüssel an und trag ihn unter Einstellungen › Bank ein." }));
  try {
    await page.goto("/bankabgleich");
    await expect(page.getByRole("button", { name: "Jetzt abrufen" })).toBeVisible();
    await expect(page.getByText(/API-Schlüssel ist abgelaufen/)).toBeVisible();
    await check(page, "abgleich");

    await page.goto("/einstellungen/bankprofile");
    await expect(page.getByText("Vivid Business ist verbunden")).toBeVisible();
    expect(await page.content()).not.toContain("nurfuerdentest");
    await check(page, "verbunden");
    await page.getByRole("button", { name: "Trennen" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Trennen" }).click();
    await expect(page.getByLabel("API-Schlüssel")).toBeVisible();
  } finally {
    rmSync(file, { force: true });
  }
});
