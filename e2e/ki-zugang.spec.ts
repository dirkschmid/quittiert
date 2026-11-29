import { expect, test } from "@playwright/test";
import { E2E_PASSWORD } from "../playwright.config";

/**
 * KI-Zugang (MCP) im echten Server: Zugang in den Einstellungen anlegen, mit dem einmal gezeigten Schlüssel über
 * /api/mcp einen Angebotsentwurf anlegen (am Proxy vorbei, ohne Sitzung), Entwurf mit Marke öffnen, Zugang sperren.
 */
test("KI-Zugang: anlegen, Entwurf per MCP, sperren", async ({ page, request }) => {
  await page.goto("/login");
  await page.getByLabel("Passwort").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto("/einstellungen/ki-assistenten");
  await page.getByLabel("Name des Zugangs").fill("Claude E2E");
  await page.getByRole("button", { name: "Zugang anlegen" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Zugang für Claude E2E angelegt")).toBeVisible();
  const command = await dialog.locator("code").nth(1).innerText();
  const key = command.match(/Bearer (qk_[0-9a-f]{40})/)![1];
  const pathUrl = await dialog.locator("code").first().innerText();
  expect(pathUrl).toMatch(/\/api\/mcp\/qk_[0-9a-f]{40}$/);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/ki-dialog.png` });
  await dialog.getByRole("button", { name: "Fertig" }).click();

  const rpc = (method: string, params: unknown, auth: string | null = key) =>
    request.post("/api/mcp", {
      headers: { Accept: "application/json, text/event-stream", "MCP-Protocol-Version": "2025-06-18", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
      data: { jsonrpc: "2.0", id: 1, method, params },
      maxRedirects: 0,
    });
  const parse = async (r: Awaited<ReturnType<typeof rpc>>) => {
    const t = await r.text();
    return JSON.parse(t.startsWith("{") ? t : t.split("\n").find((l) => l.startsWith("data: "))!.slice(6));
  };

  expect((await rpc("tools/list", {}, null)).status()).toBe(401);
  const created = await parse(
    await rpc("tools/call", {
      name: "entwurf_anlegen",
      arguments: {
        yaml: "format: 3\nart: angebot\nkunde:\n  name: KI Testkunde GmbH\n  adresse: [\"Weg 1\", \"10115 Berlin\"]\nbetreff: Angebot aus dem Chat\npositionen:\n  - { leistung: Beratung, stunden: 4, satz: 100 }\n",
      },
    }),
  );
  const out = JSON.parse(created.result.content[0].text);
  expect(out.ok, created.result.content[0].text).toBe(true);
  const link = new URL(out.link);
  expect(link.pathname).toMatch(/^\/angebote\/[a-z0-9]+$/);

  await page.goto(link.pathname);
  await expect(page.getByText("von Claude E2E angelegt")).toBeVisible();
  await expect(page.locator("input[value='Angebot aus dem Chat']:visible")).toBeVisible();

  await page.goto("/einstellungen/ki-assistenten");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/ki-seite.png`, fullPage: true });
  const row = page.locator("li:not([data-sonner-toast])").filter({ hasText: "Claude E2E" });
  await expect(row).toContainText("zuletzt genutzt");
  await row.getByRole("button", { name: "Sperren" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Sperren" }).click();
  await expect(row).toContainText("gesperrt");
  expect((await rpc("tools/list", {})).status()).toBe(401);
});
