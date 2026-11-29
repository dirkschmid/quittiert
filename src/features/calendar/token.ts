import "server-only";
import { readFileSync } from "node:fs";
import { randomBytes, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { CONFIG_DIR, writePrivateConfig } from "@/lib/auth/local-auth";

/**
 * Geheimer Schlüssel im Link des Kalender-Abos. Kalender-Apps können sich nicht anmelden; der Link selbst ist der
 * Zugang und öffnet nur den Kalender (keine anderen Daten). Neu erzeugen macht den alten Link sofort ungültig.
 */
const FILE = "kalender.json";

export function readCalendarToken(): string | null {
  try {
    const t = (JSON.parse(readFileSync(path.join(CONFIG_DIR, FILE), "utf8")) as { token?: string }).token;
    return typeof t === "string" && /^[a-f0-9]{48}$/.test(t) ? t : null;
  } catch {
    return null;
  }
}

export function calendarToken(): string {
  return readCalendarToken() ?? rotateCalendarToken();
}

export function rotateCalendarToken(): string {
  const token = randomBytes(24).toString("hex");
  writePrivateConfig(FILE, JSON.stringify({ token, createdAt: new Date().toISOString() }));
  return token;
}

/** Vergleich in konstanter Zeit; ohne gespeicherten Schlüssel ist der Kalender geschlossen */
export function isCalendarToken(given: string): boolean {
  const expected = readCalendarToken();
  if (!expected || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}
