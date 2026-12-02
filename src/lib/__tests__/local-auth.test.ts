import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/** Einrichtung ohne .env: Zugang in storage/config, eigener Temp-Ordner, damit parallele Tests nichts davon sehen. */
const dir = mkdtempSync(path.join(tmpdir(), "quittiert-auth-"));
let auth: typeof import("../auth/local-auth");
let session: typeof import("../auth/session");
let password: typeof import("../auth/password");
const prod = { NODE_ENV: "production" } as NodeJS.ProcessEnv;

beforeAll(async () => {
  process.env.STORAGE_DIR = dir;
  auth = await import("../auth/local-auth");
  session = await import("../auth/session");
  password = await import("../auth/password");
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("Einrichtung im Browser", () => {
  it("ohne Passwort: Einrichtung im Betrieb, offen in der Entwicklung", () => {
    expect(session.authMode(prod)).toBe("setup");
    expect(session.authMode({ NODE_ENV: "development" } as NodeJS.ProcessEnv)).toBe("off-dev");
  });

  it("Einrichtungs-Code: 8 eindeutige Zeichen, bleibt gleich, verschwindet nach der Einrichtung", () => {
    const code = auth.setupCode();
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
    expect(auth.setupCode()).toBe(code);
    expect(auth.normalizeSetupCode(` ${auth.formatSetupCode(code).toLowerCase()} `)).toBe(code);
    auth.clearSetupCode();
    expect(auth.setupCode()).not.toBe(code);
  });

  it("SETUP_CODE: selbst gewählt, ohne Rücksicht auf Schreibweise, zu kurz zählt nicht", () => {
    const env = (v: string) => ({ SETUP_CODE: v }) as unknown as NodeJS.ProcessEnv;
    expect(auth.configuredSetupCode(env("Sommer-Rabe 42"))).toBe("SOMMERRABE42");
    expect(auth.setupCode(env("sommer-rabe-42"))).toBe("SOMMERRABE42");
    expect(auth.configuredSetupCode(env("kurz-1"))).toBeNull();
    expect(auth.configuredSetupCode(env(""))).toBeNull();
    // Zu kurz: der erzeugte Code gilt weiter
    const generated = auth.setupCode(env("kurz-1"));
    expect(generated).toMatch(/^[23456789A-HJKMNP-Z]{8}$/);
    expect(auth.setupCode({} as NodeJS.ProcessEnv)).toBe(generated);
  });

  it("gespeichertes Passwort schaltet die Anmeldung ein, nur für den App-Nutzer lesbar", async () => {
    const hash = await password.hashPassword("ein langes Testpasswort");
    auth.writeStoredAuth(hash);
    expect(session.authMode(prod)).toBe("on");
    expect(session.passwordHash(prod)).toBe(hash);
    expect(await password.verifyPassword("ein langes Testpasswort", session.passwordHash(prod)!)).toBe(true);
    expect(statSync(path.join(dir, "config", "zugang.json")).mode & 0o777).toBe(0o600);
  });

  it("ADMIN_PASSWORD aus der Umgebung hat Vorrang", () => {
    expect(session.passwordHash({ ...prod, ADMIN_PASSWORD: "scrypt:1:1:1:x:y" })).toBe("scrypt:1:1:1:x:y");
  });

  it("Sitzungen gelten nur mit dem Schlüssel der Einrichtung; ein neues Passwort meldet ab", async () => {
    const token = await session.createSessionToken(prod);
    expect(await session.verifySessionToken(token, prod)).toBe(true);
    auth.writeStoredAuth(await password.hashPassword("ein anderes Testpasswort"));
    expect(await session.verifySessionToken(token, prod)).toBe(false);
  });
});
