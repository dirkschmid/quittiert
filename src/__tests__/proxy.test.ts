import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { config, proxy } from "../proxy";

/**
 * Zugriffsregeln: Was ist ohne Anmeldung erreichbar, was nicht? Das Herzstück des Schutzes deiner Daten.
 * Geprüft werden der Matcher (welche Pfade der Proxy überhaupt sieht) und das Verhalten des Proxys.
 */
const TOKEN = "backup-token-fuer-tests-0123456789abcdef0123";
const ENV = { ADMIN_PASSWORD: "scrypt:1:1:1:x:y", SESSION_SECRET: "test-secret-0123456789", BACKUP_TOKEN: TOKEN };

beforeEach(() => {
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
  vi.stubEnv("NODE_ENV", "production");
});
afterEach(() => vi.unstubAllEnvs());

// Next.js übersetzt den Matcher in einen regulären Ausdruck über den Pfad
const matcher = new RegExp(`^${config.matcher[0]}$`);
const guarded = (path: string) => matcher.test(path);

const req = (path: string, init: { method?: string; headers?: Record<string, string>; cookie?: string } = {}) =>
  new NextRequest(`https://app.example${path}`, {
    method: init.method ?? "GET",
    headers: { ...(init.headers ?? {}), ...(init.cookie ? { cookie: `${SESSION_COOKIE}=${init.cookie}` } : {}) },
  });
const passes = (r: Response) => r.headers.get("x-middleware-next") === "1";

describe("Matcher: welche Pfade der Proxy prüft", () => {
  it.each(["/", "/rechnungen", "/rechnungen/abc123", "/belege", "/einstellungen/system", "/kunden/neu", "/regeln"])(
    "Seite %s ist geschützt",
    (p) => {
      expect(guarded(p)).toBe(true);
    },
  );

  it.each([
    "/api/system/backup",
    "/api/export/datev",
    "/api/dokumente/abc/pdf",
    "/api/files/receipts/beleg.png", // Dateiendung bei /api ändert nichts: Belege bleiben geschützt
    "/api/files/logos/logo.svg",
    "/api/belege",
    "/api/search",
  ])("Schnittstelle %s ist geschützt", (p) => {
    expect(guarded(p)).toBe(true);
  });

  it.each([
    "/login",
    "/_next/static/chunks/app.js",
    "/_next/image",
    "/favicon.ico",
    "/manifest.webmanifest",
    "/apple-touch-icon.png",
    "/icon-192.png",
    "/pdf.worker.min.mjs",
    "/anleitungen/erste-rechnung/1.webp",
  ])("%s ist öffentlich (Login und statische Dateien)", (p) => {
    expect(guarded(p)).toBe(false);
  });
});

describe("Proxy: Verhalten ohne und mit Anmeldung", () => {
  it("leitet Seiten ohne Anmeldung auf /login um und merkt sich das Ziel", async () => {
    const res = await proxy(req("/rechnungen?status=offen"));
    expect(res.status).toBe(307);
    const to = new URL(res.headers.get("location")!);
    expect(to.pathname).toBe("/login");
    expect(to.searchParams.get("weiter")).toBe("/rechnungen?status=offen");
  });

  it("die Startseite leitet ohne Ziel um", async () => {
    const res = await proxy(req("/"));
    expect(new URL(res.headers.get("location")!).search).toBe("");
  });

  it("Schnittstellen antworten ohne Anmeldung mit 401 statt Umleitung", async () => {
    const res = await proxy(req("/api/export/datev"));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Nicht angemeldet" });
  });

  it("lässt mit gültiger Sitzung durch", async () => {
    const cookie = await createSessionToken();
    expect(passes(await proxy(req("/rechnungen", { cookie })))).toBe(true);
    expect(passes(await proxy(req("/api/files/receipts/a.png", { cookie })))).toBe(true);
  });

  it("weist eine gefälschte oder fremde Sitzung ab", async () => {
    expect((await proxy(req("/rechnungen", { cookie: "irgendwas" }))).status).toBe(307);
    const foreign = await createSessionToken({ ...process.env, SESSION_SECRET: "ein-ganz-anderes-geheimnis" });
    expect((await proxy(req("/api/belege", { cookie: foreign }))).status).toBe(401);
  });

  it("der Backup-Schlüssel öffnet nur GET auf den Backup-Endpunkt", async () => {
    const auth = { authorization: `Bearer ${TOKEN}` };
    expect(passes(await proxy(req("/api/system/backup", { headers: auth })))).toBe(true);
    // nicht mit anderer Methode
    expect((await proxy(req("/api/system/backup", { method: "POST", headers: auth }))).status).toBe(401);
    // nicht auf andere Schnittstellen oder Seiten
    expect((await proxy(req("/api/export/datev", { headers: auth }))).status).toBe(401);
    expect((await proxy(req("/api/files/receipts/a.png", { headers: auth }))).status).toBe(401);
    expect((await proxy(req("/rechnungen", { headers: auth }))).status).toBe(307);
  });

  it("ein falscher oder fehlender Backup-Schlüssel öffnet nichts", async () => {
    expect((await proxy(req("/api/system/backup", { headers: { authorization: "Bearer falsch" } }))).status).toBe(401);
    expect((await proxy(req("/api/system/backup", { headers: { authorization: TOKEN } }))).status).toBe(401); // ohne „Bearer“
    expect((await proxy(req("/api/system/backup"))).status).toBe(401);
  });

  it("ein zu kurzer Backup-Schlüssel in der Konfiguration schließt den Weg ganz", async () => {
    vi.stubEnv("BACKUP_TOKEN", "kurz");
    expect((await proxy(req("/api/system/backup", { headers: { authorization: "Bearer kurz" } }))).status).toBe(401);
  });

  it("ohne Passwort ist im Serverbetrieb alles gesperrt und führt zur Einrichtung (nicht offen)", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "");
    const res = await proxy(req("/api/belege"));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatch(/einrichtung/i);
    const page = await proxy(req("/rechnungen"));
    expect(page.status).toBe(307);
    expect(new URL(page.headers.get("location")!).pathname).toBe("/einrichtung");
  });

  it("Einrichtung: erreichbar, solange es kein Passwort gibt, danach Umleitung zur Startseite", async () => {
    // mit Passwort (ENV): /einrichtung führt weg, auch ohne Anmeldung
    const after = await proxy(req("/einrichtung"));
    expect(after.status).toBe(307);
    expect(new URL(after.headers.get("location")!).pathname).toBe("/");
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect(passes(await proxy(req("/einrichtung")))).toBe(true);
    // das Absenden des Formulars (Server-Action) geht an dieselbe Adresse
    expect(passes(await proxy(req("/einrichtung", { method: "POST" })))).toBe(true);
  });

  it("Kalender-Abo: nur GET auf /api/kalender/ ohne Anmeldung (Schlüssel prüft die Route), sonst gesperrt", async () => {
    expect(passes(await proxy(req("/api/kalender/abc.ics")))).toBe(true);
    expect((await proxy(req("/api/kalender/abc.ics", { method: "POST" }))).status).toBe(401);
    expect((await proxy(req("/api/kalenderx"))).status).toBe(401);
  });

  it("KI-Zugang: /api/mcp ohne Sitzung (Schlüssel prüft die Route), ähnliche Pfade bleiben gesperrt", async () => {
    expect(passes(await proxy(req("/api/mcp", { method: "POST" })))).toBe(true);
    expect(passes(await proxy(req("/api/mcp/qk_abc", { method: "POST" })))).toBe(true);
    expect((await proxy(req("/api/mcpx", { method: "POST" }))).status).toBe(401);
    expect((await proxy(req("/api/mcp-test"))).status).toBe(401);
  });

  it("nur in der Entwicklung bleibt die App ohne Passwort offen", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(passes(await proxy(req("/rechnungen")))).toBe(true);
  });
});
