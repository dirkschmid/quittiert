import { afterEach, describe, expect, it, vi } from "vitest";
import { authMode, createSessionToken, SESSION_DAYS, sessionCookieOptions, verifySessionToken } from "../auth/session";

const env = (o: Record<string, string> = {}) =>
  ({
    ADMIN_PASSWORD: "scrypt:1:1:1:a:b",
    SESSION_SECRET: "geheimnis-0123456789",
    NODE_ENV: "production",
    ...o,
  }) as unknown as NodeJS.ProcessEnv;
afterEach(() => vi.useRealTimers());

describe("Sitzung", () => {
  it("ein frisches Token ist gültig", async () => {
    expect(await verifySessionToken(await createSessionToken(env()), env())).toBe(true);
  });

  it("ohne Token oder mit Unsinn: nicht gültig", async () => {
    expect(await verifySessionToken(undefined, env())).toBe(false);
    expect(await verifySessionToken("", env())).toBe(false);
    expect(await verifySessionToken("a.b.c.d.e", env())).toBe(false);
  });

  it("ein verändertes Token wird abgelehnt", async () => {
    const t = await createSessionToken(env());
    const parts = t.split(".");
    parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("AA") ? "BB" : "AA");
    expect(await verifySessionToken(parts.join("."), env())).toBe(false);
  });

  it("ein Token mit anderem Geheimnis wird abgelehnt", async () => {
    const t = await createSessionToken(env({ SESSION_SECRET: "anderes-geheimnis-0123" }));
    expect(await verifySessionToken(t, env())).toBe(false);
  });

  it("läuft nach 7 Tagen ab", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-01T10:00:00Z"));
    const t = await createSessionToken(env());
    vi.setSystemTime(new Date("2026-11-07T10:00:00Z"));
    expect(await verifySessionToken(t, env())).toBe(true);
    vi.setSystemTime(new Date("2026-11-08T10:01:00Z"));
    expect(SESSION_DAYS).toBe(7);
    expect(await verifySessionToken(t, env())).toBe(false);
  });

  it("ohne SESSION_SECRET meldet ein neues Passwort alle Sitzungen ab", async () => {
    const old = env({ SESSION_SECRET: "", ADMIN_PASSWORD: "scrypt:1:1:1:alt:alt" });
    const t = await createSessionToken(old);
    expect(await verifySessionToken(t, old)).toBe(true);
    expect(await verifySessionToken(t, env({ SESSION_SECRET: "", ADMIN_PASSWORD: "scrypt:1:1:1:neu:neu" }))).toBe(false);
  });
});

describe("Anmeldemodus", () => {
  it("mit Passwort: an", () => expect(authMode(env())).toBe("on"));
  it("ohne Passwort im Serverbetrieb: Einrichtung, nicht offen", () => expect(authMode(env({ ADMIN_PASSWORD: "" }))).toBe("setup"));
  it("ohne Passwort in der Entwicklung: offen", () =>
    expect(authMode(env({ ADMIN_PASSWORD: "", NODE_ENV: "development" }))).toBe("off-dev"));
  it("Demo geht vor, auch mit Passwort: ohne Anmeldung", () => {
    expect(authMode(env({ DEMO: "1" }))).toBe("demo");
    expect(authMode(env({ ADMIN_PASSWORD: "", DEMO: "1" }))).toBe("demo");
    expect(authMode(env({ DEMO: "0" }))).toBe("on");
  });
});

describe("Cookie", () => {
  it("ist nicht per Skript lesbar, nur verschlüsselt übertragbar und 7 Tage gültig", () => {
    expect(sessionCookieOptions(env())).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 7 * 24 * 3600 });
  });
  it("lokal per http erlaubt", () => {
    expect(sessionCookieOptions(env({ NODE_ENV: "development" })).secure).toBe(false);
  });
});
