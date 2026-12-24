import { expect, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * „Vergrößern“ der Dokumentvorschau: Die A4-Seite passt bei jeder Fensterbreite vollständig in den Dialog. Bei 1470 px
 * bekam der Dialog früher nur die halbe Fensterbreite und schnitt die Seite rechts ab (seitlicher Scrollbalken).
 */
for (const [name, viewport] of [
  ["1470 px", { width: 1470, height: 900 }],
  ["1280 px", { width: 1280, height: 800 }],
  ["Smartphone", { width: 390, height: 844 }],
] as const) {
  test(`Vorschau vergrößern · ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/login");
    await page.getByLabel("Passwort").fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Anmelden" }).click();
    await expect(page).not.toHaveURL(/login/);

    await page.goto("/rechnungen/neu");
    // Handy: „Vorschau ansehen“ öffnet dieselbe große Ansicht wie „Vergrößern“ beim Prüfen
    if (viewport.width >= 768) await page.getByRole("button", { name: "Prüfen", exact: true }).click();
    await page.getByRole("button", { name: viewport.width < 768 ? "Vorschau ansehen" : /Vergrößern|vergrößern/ }).filter({ visible: true }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("[data-preview-page]").first()).toBeVisible();
    // Erst messen, wenn die Öffnungsanimation (Zoom von 95 auf 100 %) vorbei ist
    await dialog.evaluate((d) => Promise.all(d.getAnimations({ subtree: true }).map((a) => a.finished)));
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/vorschau-${viewport.width}.png` });

    const m = await dialog.evaluate((d) => {
      const box = d.getBoundingClientRect();
      const pageBox = d.querySelector("[data-preview-page]")!.getBoundingClientRect();
      return { sw: d.scrollWidth, cw: d.clientWidth, left: box.left, right: box.right, pageLeft: pageBox.left, pageRight: pageBox.right, vw: innerWidth };
    });
    expect(m.sw, "Dialog scrollt seitlich").toBeLessThanOrEqual(m.cw + 1);
    expect(m.right, "Dialog ragt aus dem Fenster").toBeLessThanOrEqual(m.vw);
    expect(m.pageLeft, "Seite links abgeschnitten").toBeGreaterThanOrEqual(m.left);
    expect(m.pageRight, "Seite rechts abgeschnitten").toBeLessThanOrEqual(m.right);
    // Breit genug: Originalgröße (210 mm ≈ 794 px)
    if (viewport.width >= 900) expect(Math.round(m.pageRight - m.pageLeft)).toBeGreaterThanOrEqual(793);
  });
}
