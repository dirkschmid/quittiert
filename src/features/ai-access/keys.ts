import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";

/**
 * Schlüssel für KI-Zugänge (MCP). Jeder Assistent bekommt einen eigenen Schlüssel, der jederzeit gesperrt werden
 * kann. Gespeichert wird nur der SHA-256-Hash: Wer die Datenbank liest, kann sich damit nicht anmelden. Der Schlüssel
 * ist zufällig (160 Bit) und lang genug, dass ein einfacher Hash reicht (kein Passwort, kein Wörterbuch).
 */

export const KEY_PREFIX = "qk_";
const KEY_PATTERN = /^qk_[0-9a-f]{40}$/;

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export function generateKey() {
  return `${KEY_PREFIX}${randomBytes(20).toString("hex")}`;
}

export type AiAccessRow = { id: string; name: string; keyPrefix: string; createdAt: Date; lastUsedAt: Date | null; revokedAt: Date | null };

export async function listAiAccesses(): Promise<AiAccessRow[]> {
  return db.aiAccess.findMany({
    orderBy: [{ revokedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
    select: { id: true, name: true, keyPrefix: true, createdAt: true, lastUsedAt: true, revokedAt: true },
  });
}

/** Legt einen Zugang an und gibt den Schlüssel einmalig zurück */
export async function createAiAccess(name: string): Promise<{ access: AiAccessRow; key: string }> {
  const key = generateKey();
  const access = await db.aiAccess.create({
    data: { name: name.trim(), keyHash: hashKey(key), keyPrefix: key.slice(0, KEY_PREFIX.length + 4) },
    select: { id: true, name: true, keyPrefix: true, createdAt: true, lastUsedAt: true, revokedAt: true },
  });
  return { access, key };
}

export async function revokeAiAccess(id: string) {
  await db.aiAccess.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });
}

/** „Zuletzt genutzt“ höchstens einmal pro Minute schreiben, nicht bei jeder Anfrage */
const TOUCH_MS = 60_000;

/** Prüft einen Schlüssel; gibt den aktiven Zugang zurück oder null (unbekannt, gesperrt, falsches Format) */
export async function verifyAiKey(key: string | null | undefined, now = new Date()): Promise<{ id: string; name: string } | null> {
  if (!key || !KEY_PATTERN.test(key)) return null;
  const access = await db.aiAccess.findUnique({ where: { keyHash: hashKey(key) } });
  if (!access || access.revokedAt) return null;
  if (!access.lastUsedAt || now.getTime() - access.lastUsedAt.getTime() > TOUCH_MS) {
    await db.aiAccess.update({ where: { id: access.id }, data: { lastUsedAt: now } });
  }
  return { id: access.id, name: access.name };
}

/** Schlüssel aus „Authorization: Bearer …“ */
export function bearerKey(header: string | null): string | null {
  const m = header?.match(/^Bearer\s+(\S+)$/i);
  return m ? m[1] : null;
}
