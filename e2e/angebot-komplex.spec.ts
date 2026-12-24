import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Mehrteiliges Angebot mit allen Abschnittsarten (dieselbe Gliederung wie in der Demo, complex-quote.ts) über die
 * Projektseite umwandeln: Budget aus dem Angebot, Teilrechnung über zwei Teile (Stunden einzeln, Pauschale als eine
 * Position), Zeit auf einen Abschnitt erfassen (Stufe 3), Projektstand für den Kunden, danach ein Monat, dessen
 * Zeiten über den beim Erfassen gewählten Abschnitt schon zugeordnet sind (A1-Zeit und B1-Zeiten zusammen). Angebot, Projekt und Zeiten legt komplex-anlegen.mts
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
  await expect(page.getByText(/von 72 h laut Angebot/).first()).toBeVisible();
  for (const label of ["A1", "A2", "B1", "B3"]) await expect(page.getByRole("progressbar", { name: new RegExp(`^${label} `) })).toBeVisible();

  // ── Teilrechnung: A1 (Stunden) und B2 (Pauschale) ──
  await page.getByRole("button", { name: "Abrechnen", exact: true }).click();
  const convert = page.getByRole("dialog");
  // Vorausgewählt ist alles Einmalige ohne Option: A2, B1 und B3 abwählen
  for (const key of ["A2", "B1", "B3"]) await convert.locator("label", { hasText: key }).getByRole("checkbox").click();
  await convert.getByRole("button", { name: /Rechnungsentwurf erstellen \(2\)/ }).click();
  await expect(page).toHaveURL(/\/rechnungen\/[a-z0-9]+$/);
  await expect(page.locator("input[aria-label='Bezeichnung Position 1']:visible")).toHaveValue("Anforderungsworkshops mit dem Fachamt");
  await expect(page.locator("input[aria-label='Bezeichnung Position 3']:visible")).toHaveValue("B2 Barrierefreiheitsgutachten – Pauschale");
  await expect(page.getByText("3.200,00 €").first()).toBeVisible();
  // Die Rechnung gehört zum Projekt des Angebots
  await expect(page.getByRole("combobox", { name: "Projekt", exact: true })).toContainText(projectName);

  // ── Zusätzliche Position (Bahnfahrt): B2 bleibt B2, sonst gälte im Angebot der falsche Abschnitt als abgerechnet ──
  await page.getByRole("button", { name: "Position ohne Abschnitt" }).click();
  const extra = page.locator("input[aria-label='Bezeichnung Position 1']:visible");
  await expect(extra).toBeFocused();
  await extra.fill("Bahnfahrt zum Workshop");
  await page.locator("input[aria-label='Einzelpreis netto']:visible").first().fill("80");
  await expect(page.getByText("3.280,00 €").first()).toBeVisible();
  await page.getByRole("button", { name: /^Speichern/ }).first().click();
  await expect(page.getByText("Entwurf gespeichert").first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Teil B", { exact: true }).getByText("B2", { exact: true }).first()).toBeVisible();
  await expect(page.locator("input[aria-label='Bezeichnung Position 1']:visible")).toHaveValue("Bahnfahrt zum Workshop");

  // ── Stufe 3: Zeit auf einen Abschnitt erfassen, erscheint als „erfasst“ ──
  await page.goto(`/projekte/${projectId}`);
  await expect(page.getByRole("button", { name: "Abrechnen", exact: true })).toBeVisible();
  // In Handy-Breite: Das Feld „Abschnitt im Angebot“ mit langem Titel darf den Dialog nicht verbreitern
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Zeit erfassen" }).click();
  const entry = page.getByRole("dialog");
  await entry.getByRole("combobox", { name: "Abschnitt im Angebot" }).click();
  await page.getByRole("option", { name: /A2 Nutzerflüsse und Barrierefreiheit/ }).click();
  // Mit Abschnitt legt das Angebot Satz und Rechnungszeile fest: kein Feld „Leistung“
  await expect(entry.getByRole("combobox", { name: "Leistung" })).toHaveCount(0);
  expect(await entry.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await expect(entry.getByRole("button", { name: "Zeit erfassen" })).toBeInViewport({ ratio: 1 });
  // Auch auf dem Desktop: Projekte aus einem Angebot heißen wie dessen Betreff, oft sehr lang
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await entry.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await expect(entry.getByRole("button", { name: "Zeit erfassen" })).toBeInViewport({ ratio: 1 });
  await entry.getByLabel("Tätigkeit").fill("Workshop vorbereiten");
  await entry.getByLabel("Dauer").fill("2h");
  // Start, Ende und Dauer hängen zusammen: Start dazu → Ende; Dauer ändern → Ende wandert; Ende ändern → Dauer
  await entry.getByLabel("Von").fill("09:00");
  await expect(entry.getByLabel("Bis")).toHaveValue("11:00");
  await entry.getByLabel("Dauer").fill("2,5h");
  await expect(entry.getByLabel("Bis")).toHaveValue("11:30");
  await entry.getByLabel("Bis").fill("12:00");
  await expect(entry.getByLabel("Dauer")).toHaveValue("3:00");
  await entry.getByLabel("Dauer").fill("2h");
  await expect(entry.getByLabel("Bis")).toHaveValue("11:00");
  await entry.getByRole("combobox", { name: "Abschnitt im Angebot" }).click();
  await page.getByRole("option", { name: /A1/ }).click();
  await entry.getByRole("button", { name: "Zeit erfassen" }).click();
  await expect(page.getByText("2 von 16 h erfasst")).toBeVisible();
  // Nachträglich anders zuordnen: Der Satz folgt dem Abschnitt (A1 100 €/h, B1 Tagessatz 1.000 € ÷ 8), nicht dem gespeicherten
  await page.getByText("Workshop vorbereiten").first().click();
  const edit = page.getByRole("dialog");
  await expect(edit.getByText("· 200,00 €")).toBeVisible();
  await edit.getByRole("combobox", { name: "Abschnitt im Angebot" }).click();
  await page.getByRole("option", { name: /B1/ }).click();
  await expect(edit.getByText("· 250,00 €")).toBeVisible();
  await page.keyboard.press("Escape");

  // ── Kundenübersicht als Text und PDF ──
  await page.getByRole("button", { name: "Stand für den Kunden" }).click();
  const status = page.getByRole("dialog");
  await expect(status.getByLabel("Vorschau des Projektstands")).toContainText("B1 Klickbarer Prototyp: 4 Tage angeboten, 1,5 Tage erfasst, noch 2,5 Tage");
  const pdf = await page.request.get(`/api/projekte/${projectId}/stand`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  await page.keyboard.press("Escape");

  // ── Zeiterfassung: Zeiten eines Projekts mit Angebot führen zum Abrechnen ins Projekt (E2) ──
  await page.goto("/zeiterfassung");
  await page.getByRole("button", { name: "Abrechnen", exact: true }).click();
  const bill = page.getByRole("dialog");
  await bill.getByRole("combobox").first().click();
  await page.getByRole("option", { name: /Stadt Komplex/ }).click();
  await expect(bill.getByText(/gehören zum Angebot/)).toBeVisible();
  await bill.getByRole("link", { name: "Im Projekt abrechnen" }).click();
  await expect(page).toHaveURL(new RegExp(`/projekte/${projectId}`));
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Abrechnen" })).toBeVisible();
  await page.keyboard.press("Escape");

  // ── Monat: Die Zeiten mit Abschnitt B1 sind schon zugeordnet ──
  await page.getByRole("button", { name: / abrechnen$/ }).first().click();
  const month = page.getByRole("dialog");
  // Ohne Zutun zwei Abschnitte belegt: A1 (die eben erfasste Zeit) und B1
  await expect(month.getByRole("button", { name: /Rechnungsentwurf erstellen \(2\)/ })).toBeEnabled();
  await month.getByRole("button", { name: /Rechnungsentwurf erstellen/ }).click();
  await expect(page).toHaveURL(/\/rechnungen\/[a-z0-9]+$/);
  await expect(page.locator("input[aria-label='Bezeichnung Position 1']:visible")).toHaveValue("Anforderungen und Workshops");
  await expect(page.locator("input[aria-label='Bezeichnung Position 2']:visible")).toHaveValue("Klickbarer Prototyp");
  await expect(page.getByText("1.700,00 €").first()).toBeVisible(); // 2 h × 100 € + 1,5 Tage × 1.000 €

  expect(problems).toEqual([]);
});
