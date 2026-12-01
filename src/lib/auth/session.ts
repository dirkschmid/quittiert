import { isDemo } from "@/lib/demo";
import { readStoredAuth } from "./local-auth";
import { EncryptJWT, jwtDecrypt } from "jose";

/**
 * Sitzung als verschlüsseltes JWT (JWE, dir + A256GCM) im HTTP-only-Cookie.
 * Schlüssel: SESSION_SECRET, sonst der beim Einrichten erzeugte Schlüssel, sonst abgeleitet aus dem Passwort-Hash –
 * ein neues Passwort meldet damit alle Sitzungen ab. Der Proxy läuft in der Node.js-Laufzeit und darf die
 * Zugangsdatei lesen (local-auth.ts).
 */

export const SESSION_COOKIE = "mb_session";
export const SESSION_DAYS = 7;

/** on = Passwort gesetzt · setup = noch keins, Einrichtung im Browser (/einrichtung) · off-dev = Entwicklung ohne Passwort · demo = öffentliche Demo ohne Anmeldung (DEMO=1) */
export type AuthMode = "on" | "off-dev" | "setup" | "demo";

/** Passwort-Hash: ADMIN_PASSWORD aus der Umgebung hat Vorrang, sonst der aus dem Einrichtungs-Assistenten. */
export function passwordHash(env: NodeJS.ProcessEnv = process.env): string | null {
  return env.ADMIN_PASSWORD || readStoredAuth()?.passwordHash || null;
}

/** Login aktiv, sobald ein Passwort existiert. Ohne Passwort: in der Entwicklung offen, im Produktivbetrieb Einrichtung. */
export function authMode(env: NodeJS.ProcessEnv = process.env): AuthMode {
  if (isDemo(env)) return "demo";
  if (passwordHash(env)) return "on";
  return env.NODE_ENV === "production" ? "setup" : "off-dev";
}

async function key(env: NodeJS.ProcessEnv = process.env): Promise<Uint8Array> {
  const material = env.SESSION_SECRET || (env.ADMIN_PASSWORD ? null : readStoredAuth()?.sessionSecret) || `pw:${passwordHash(env) ?? ""}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`mb-session-v1:${material}`));
  return new Uint8Array(digest);
}

export async function createSessionToken(env?: NodeJS.ProcessEnv) {
  return new EncryptJWT({ sub: "admin" })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .encrypt(await key(env));
}

export async function verifySessionToken(token: string | undefined, env?: NodeJS.ProcessEnv): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtDecrypt(token, await key(env), { clockTolerance: 30 });
    return payload.sub === "admin";
  } catch {
    return false;
  }
}

export const sessionCookieOptions = (env: NodeJS.ProcessEnv = process.env) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  // Hinter HTTPS (Produktivbetrieb) nur verschlüsselt übertragen; lokal per http erlaubt
  secure: env.NODE_ENV === "production" && env.SESSION_INSECURE !== "1",
  path: "/",
  maxAge: SESSION_DAYS * 24 * 60 * 60,
});
