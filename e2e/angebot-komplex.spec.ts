import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Mehrteiliges Angebot mit allen Abschnittsarten (dieselbe Gliederung wie in der Demo, complex-quote.ts) über die
 * Projektseite umwandeln: Budget aus dem Angebot, Teilrechnung über zwei Teile (Stunden einzeln, Pauschale als eine
 * Position), danach ein Monat mit Zeiten im Tagessatz-Abschnitt. Angebot, Projekt und Zeiten legt komplex-anlegen.mts
 * direkt in der E2E-Datenbank an, damit der Test nicht vom Editor abhängt (den prüfen angebot-yaml und durchlauf).
 */
let projectId = "";
let projectName = "";

test.beforeAll(() => {
  const out = execFileSync("npx", ["tsx", "e2e/komplex-anlegen.mts", String(Date.now()).slice(-6)], { encoding: "utf8" });
  ({ projectId, projectName } = JSON.parse(out.trim().split("\n").pop()!));
});

test("Komplexes Angebot: Budget, Teilrechnung über zwei Teile, Monat im Tagessatz", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`Seitenfehler: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 500) problems.push(`Server ${r.status()}: ${r.url()}`);
  });

  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  // ── Projektseite: Budget und Kontingente kommen aus dem Angebot ──
  await page.goto(`/projekte/${projectId}`);
  await expect(page.getByText(/von 104 h laut Angebot/).first()).toBeVisible();
  for (const label of ["A1", "A2", "B1", "B3"]) await expect(page.getByRole("progressbar", { name: new RegExp(`^${label} `) })).toBeVisible();

  // ── Teilrechnung: A1 (Stunden) und B2 (Pauschale) ──
  await page.getByRole("button", { name: "In Rechnung umwandeln" }).click();
  const convert = page.getByRole("dialog");
  // Vorausgewählt ist alles Einmalige ohne Option: A2, B1 und B3 abwählen
  for (const key of ["A2", "B1", "B3"]) await convert.locator("label", { hasText: key }).getByRole("checkbox").click();
  await convert.getByRole("button", { name: /Rechnung erstellen \(2\)/ }).click();
  await expect(page).toHaveURL(/\/rechnungen\/[a-z0-9]+$/);
  await expect(page.locator("input[aria-label='Bezeichnung Position 1']:visible")).toHaveValue("Anforderungsworkshops mit dem Fachamt");
  await expect(page.locator("input[aria-label='Bezeichnung Position 3']:visible")).toHaveValue("B2 Barrierefreiheitsgutachten – Pauschale");
  await expect(page.getByText("3.200,00 €").first()).toBeVisible();
  // Die Rechnung gehört zum Projekt des Angebots
  await expect(page.getByRole("combobox", { name: "Projekt", exact: true })).toContainText(projectName);

  // ── Monat: Zeiten in den Tagessatz-Abschnitt B1 ──
  await page.goto(`/projekte/${projectId}`);
  await expect(page.getByRole("button", { name: "Weitere Teilrechnung" })).toBeVisible();
  await page.getByRole("button", { name: / abrechnen$/ }).first().click();
  const month = page.getByRole("dialog");
  await month.getByRole("combobox", { name: `Abschnitt für ${projectName}` }).click();
  await page.getByRole("option", { name: /B1/ }).click();
  await month.getByRole("button", { name: /Monat abrechnen/ }).click();
  await expect(page).toHaveURL(/\/rechnungen\/[a-z0-9]+$/);
  await expect(page.locator("input[aria-label='Bezeichnung Position 1']:visible")).toHaveValue("Klickbarer Prototyp");
  await expect(page.getByText("1.500,00 €").first()).toBeVisible(); // 1,5 Tage × 1.000 €

  expect(problems).toEqual([]);
});
