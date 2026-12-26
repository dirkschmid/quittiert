import { expect, type Page, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
const scrollTo = (page: Page, y: number) =>
  expect
    .poll(() =>
      page.evaluate((v) => {
        // Auch kurze Seiten scrollbar machen, unabhängig von den Testdaten
        document.body.style.minHeight = "3000px";
        window.scrollTo(0, v);
        return Math.round(window.scrollY);
      }, y),
    )
    .toBe(y);

/** Nach einem Seitenwechsel beginnt die Seite ganz oben; der Titel lag sonst nach wenig Scrollen unter der haftenden Kopfzeile. */
test("Seitenwechsel beginnt oben, Zurück behält die Position", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/login");
  await page.getByLabel("Passwort", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
  const title = (name: string) => page.getByRole("heading", { level: 1, name, exact: true });

  for (const distance of [20, 50, 400]) {
    await nav.getByRole("link", { name: "Dashboard" }).click();
    await expect(title("Dashboard")).toBeVisible();
    await scrollTo(page, distance);
    await nav.getByRole("link", { name: "Angebote" }).click();
    await expect(title("Angebote")).toBeVisible();
    await expect.poll(() => scrollY(page), { message: `nach ${distance} px` }).toBe(0);
  }

  // Einstellungen: Der Titel steht im gemeinsamen Rahmen, gewechselt wird nur der Bereich darunter
  await page.goto("/einstellungen");
  for (const [area, distance] of [["Steuern", 50], ["Textbausteine", 120]] as const) {
    const select = page.getByLabel("Bereich der Einstellungen", { exact: true });
    await expect(select).toBeVisible();
    await scrollTo(page, distance);
    await select.selectOption({ label: area });
    await expect(select).toHaveValue(/steuern|textbausteine/);
    await expect(page).toHaveURL(new RegExp(area.toLowerCase()));
    await expect.poll(() => scrollY(page), { message: `${area} nach ${distance} px` }).toBe(0);
  }

  // Zurück behält die Position
  await scrollTo(page, 300);
  await nav.getByRole("link", { name: "Dashboard" }).click();
  await expect(title("Dashboard")).toBeVisible();
  await expect.poll(() => scrollY(page)).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL(/textbausteine/);
  await expect.poll(() => scrollY(page)).toBe(300);

  // Bereichsreiter beginnen ebenfalls oben
  await page.goto("/belege");
  const tabs = page.getByRole("navigation", { name: "Belege, Fahrten, Homeoffice und Anlagen" });
  await expect(tabs.getByRole("link", { name: "Fahrten" })).toBeVisible();
  await scrollTo(page, 60);
  await tabs.getByRole("link", { name: "Fahrten" }).click();
  await expect(title("Fahrten")).toBeVisible();
  await expect.poll(() => scrollY(page)).toBe(0);
});
