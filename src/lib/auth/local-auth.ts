import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomBytes, randomInt } from "node:crypto";
import { STORAGE_ROOT } from "@/lib/server/storage-root";
import { isPasswordHash } from "./password";

/**
 * Zugangsdaten aus dem Einrichtungs-Assistenten: Passwort-Hash und Sitzungsschlüssel in storage/config/zugang.json
 * (nur für den App-Nutzer lesbar). So braucht eine neue Installation keine .env. ADMIN_PASSWORD und SESSION_SECRET
 * aus der Umgebung haben weiter Vorrang. Die Datei gehört nicht in die Datensicherung: Nach einer Wiederherstellung
 * auf einem neuen Server richtet man den Zugang neu ein.
 *
 * Läuft im Proxy (Node.js-Laufzeit) und auf dem Server; synchron und mit kleinem Cache nach Änderungszeit.
 */

export const CONFIG_DIR = path.join(/* turbopackIgnore: true */ STORAGE_ROOT, "config");
const AUTH_FILE = path.join(CONFIG_DIR, "zugang.json");
const CODE_FILE = path.join(CONFIG_DIR, "einrichtungscode.txt");

export const MIN_PASSWORD_LENGTH = 12;

export type StoredAuth = { passwordHash: string; sessionSecret: string; createdAt: string };

let cache: { mtimeMs: number; value: StoredAuth | null } | null = null;

export function readStoredAuth(): StoredAuth | null {
  let mtimeMs: number;
  try {
    mtimeMs = statSync(AUTH_FILE).mtimeMs;
  } catch {
    cache = null;
    return null;
  }
  if (cache && cache.mtimeMs === mtimeMs) return cache.value;
  let value: StoredAuth | null = null;
  try {
    const raw = JSON.parse(readFileSync(AUTH_FILE, "utf8")) as Partial<StoredAuth>;
    if (isPasswordHash(raw.passwordHash) && typeof raw.sessionSecret === "string" && raw.sessionSecret.length >= 32)
      value = { passwordHash: raw.passwordHash, sessionSecret: raw.sessionSecret, createdAt: String(raw.createdAt ?? "") };
  } catch {
    value = null;
  }
  cache = { mtimeMs, value };
  return value;
}

/** Datei im Konfigurationsordner, nur für den App-Nutzer lesbar, atomar geschrieben */
export function writePrivateConfig(name: string, content: string) {
  writePrivate(path.join(CONFIG_DIR, name), content);
}

function writePrivate(file: string, content: string) {
  mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, content, { mode: 0o600 });
  renameSync(tmp, file); // atomar
  chmodSync(file, 0o600);
}

/** Legt den Zugang an (oder ersetzt ihn). Ein neuer Sitzungsschlüssel meldet alle bisherigen Sitzungen ab. */
export function writeStoredAuth(passwordHash: string, now = new Date()): StoredAuth {
  if (!isPasswordHash(passwordHash)) throw new Error("Ungültiger Passwort-Hash");
  const value: StoredAuth = { passwordHash, sessionSecret: randomBytes(32).toString("hex"), createdAt: now.toISOString() };
  writePrivate(AUTH_FILE, JSON.stringify(value, null, 2));
  cache = null;
  return value;
}

/** Ohne Verwechslungsgefahr: keine 0/O, 1/I/L */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** „k7qm 4xpa“, „K7QM-4XPA“ → „K7QM4XPA“ */
export const normalizeSetupCode = (v: string) => v.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 64);
export const formatSetupCode = (v: string) => `${v.slice(0, 4)}-${v.slice(4, 8)}`;

/** Mindestlänge für einen selbst gewählten Einrichtungs-Code (nach dem Vereinheitlichen) */
export const MIN_SETUP_CODE_LENGTH = 8;

/**
 * Selbst gewählter Einrichtungs-Code aus `SETUP_CODE`, etwa beim Hosting-Anbieter als Umgebungsvariable eingetragen.
 * So muss niemand das Server-Protokoll lesen. Groß- und Kleinschreibung, Leer- und Bindestriche zählen nicht.
 * Zu kurz (unter 8 Buchstaben oder Ziffern): null, dann gilt der erzeugte Code.
 */
export function configuredSetupCode(env: NodeJS.ProcessEnv = process.env): string | null {
  const code = normalizeSetupCode(env.SETUP_CODE ?? "");
  return code.length >= MIN_SETUP_CODE_LENGTH ? code : null;
}

/** Einrichtungs-Code: `SETUP_CODE`, sonst einmal erzeugt, bis zur Einrichtung gleich (auch über Neustarts), danach gelöscht. */
export function setupCode(env: NodeJS.ProcessEnv = process.env): string {
  const configured = configuredSetupCode(env);
  if (configured) return configured;
  try {
    const existing = normalizeSetupCode(readFileSync(CODE_FILE, "utf8"));
    if (existing.length === 8) return existing;
  } catch {
    // noch keiner
  }
  const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  writePrivate(CODE_FILE, code);
  return code;
}

export function clearSetupCode() {
  if (existsSync(CODE_FILE)) rmSync(CODE_FILE);
}
