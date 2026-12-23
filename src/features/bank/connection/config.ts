import "server-only";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { CONFIG_DIR, writePrivateConfig } from "@/lib/auth/local-auth";

/**
 * Verbindung zur Bank mit API-Schlüssel. Liegt wie die Zugangsdaten der Sicherung in storage/config/ (nur für den
 * App-Nutzer lesbar), nicht in der Datenbank und nicht in der Sicherung.
 */
const FILE = "bankabruf.json";

export type BankConnection = {
  provider: "vivid";
  apiKey: string;
  connectedAt: string;
  /** Letzter Versuch und letzter Erfolg */
  triedAt: string | null;
  syncedAt: string | null;
  error: string | null;
};

export function readBankConnection(): BankConnection | null {
  try {
    const raw = JSON.parse(readFileSync(path.join(CONFIG_DIR, FILE), "utf8")) as Record<string, unknown>;
    if (raw.provider !== "vivid" || typeof raw.apiKey !== "string" || !raw.apiKey) return null;
    const text = (v: unknown) => (typeof v === "string" && v ? v : null);
    return { provider: "vivid", apiKey: raw.apiKey, connectedAt: text(raw.connectedAt) ?? new Date(0).toISOString(), triedAt: text(raw.triedAt), syncedAt: text(raw.syncedAt), error: text(raw.error) };
  } catch {
    return null;
  }
}

export const writeBankConnection = (c: BankConnection) => writePrivateConfig(FILE, JSON.stringify(c));
export const removeBankConnection = () => rmSync(path.join(CONFIG_DIR, FILE), { force: true });

/** Was die Oberfläche sehen darf: nie der Schlüssel */
export type BankConnectionView = Omit<BankConnection, "apiKey">;
export function bankConnectionView(): BankConnectionView | null {
  const c = readBankConnection();
  return c && { provider: c.provider, connectedAt: c.connectedAt, triedAt: c.triedAt, syncedAt: c.syncedAt, error: c.error };
}

const HOUR = 60 * 60 * 1000;
/** Einmal am Tag abrufen, nach einem Fehlschlag frühestens nach einer Stunde wieder */
export function isSyncDue(c: Pick<BankConnection, "triedAt" | "syncedAt">, now: Date): boolean {
  const since = (iso: string | null) => (iso ? now.getTime() - Date.parse(iso) : Infinity);
  return since(c.syncedAt) >= 20 * HOUR && since(c.triedAt) >= HOUR;
}
