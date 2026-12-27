import { expect, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * Belege dürfen 15 MB groß sein. Next.js schneidet größere Anfragen ohne Fehler ab (proxyClientMaxBodySize), das zeigt
 * sich nur am gebauten Server. Der Inhalt ist absichtlich kein Beleg: „Nur PDF, JPG …“ heißt, die Datei kam vollständig
 * an, und in der Testdatenbank bleibt nichts zurück.
 */
test("Große Belege kommen vollständig an, zu große mit klarer Meldung", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  const upload = (bytes: number) => page.request.post("/api/belege", { multipart: { file: { name: "gross.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(bytes, "x") } } });
  const max = 15 * 1024 * 1024;

  const allowed = await upload(max);
  expect((await allowed.json()).error).toMatch(/^Nur PDF, JPG/);
  for (const bytes of [max + 1, 20 * 1024 * 1024]) {
    const refused = await upload(bytes);
    expect(refused.status()).toBe(413);
    expect((await refused.json()).error).toBe("Datei ist größer als 15 MB");
  }
});
