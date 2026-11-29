import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/**
 * Passwort-Hash im Format `scrypt:N:r:p:salt:hash` (Base64url). Ohne `$`, weil Next.js `$` in .env-Werten als Variable auflöst. In der .env als ADMIN_PASSWORD.
 * Erzeugen mit `npm run passwort`. scrypt ist im Node-Kern, keine Abhängigkeit nötig.
 */

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;
const PARAMS = { N: 2 ** 15, r: 8, p: 1 };
const LEN = 32;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, LEN, { ...PARAMS, maxmem: 64 * 1024 * 1024 });
  return ["scrypt", PARAMS.N, PARAMS.r, PARAMS.p, salt.toString("base64url"), key.toString("base64url")].join(":");
}

export const isPasswordHash = (v: string | undefined | null): v is string => !!v && /^scrypt:\d+:\d+:\d+:[\w-]+:[\w-]+$/.test(v);

/** Vergleich in konstanter Zeit. Ungültige Hash-Formate ergeben immer false. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!isPasswordHash(stored)) return false;
  const [, n, r, p, saltB64, keyB64] = stored.split(":");
  const expected = Buffer.from(keyB64, "base64url");
  const actual = await scrypt(password.normalize("NFKC"), Buffer.from(saltB64, "base64url"), expected.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024 });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
