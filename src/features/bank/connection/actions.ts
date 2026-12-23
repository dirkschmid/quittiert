"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { BankApiError, fetchVividTransactions, VIVID_KEY_RE } from "@/lib/bank-api/vivid";
import { demoBlocked } from "@/lib/demo";
import { removeBankConnection, writeBankConnection } from "./config";
import { storeApiTransactions, syncBank } from "./sync";

const found = (n: number) => (n === 0 ? "Keine neuen Umsätze" : n === 1 ? "1 neuer Umsatz" : `${n} neue Umsätze`);

/** Schlüssel mit einem echten Abruf prüfen und erst dann speichern */
export async function connectBank(apiKey: string): Promise<ActionResult> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  const key = typeof apiKey === "string" ? apiKey.trim() : "";
  const invalid = (message: string): ActionResult => ({ ok: false, message, fieldErrors: { apiKey: [message] } });
  if (!VIVID_KEY_RE.test(key)) return invalid("Das ist kein API-Schlüssel von Vivid. Er beginnt mit „vivid_sk_“.");
  let imported: number;
  try {
    imported = await storeApiTransactions((await fetchVividTransactions(key)).transactions);
  } catch (e) {
    if (e instanceof BankApiError) return invalid(e.message);
    console.error("Bank verbinden:", e);
    return { ok: false, message: "Die Umsätze konnten nicht gespeichert werden." };
  }
  const now = new Date().toISOString();
  writeBankConnection({ provider: "vivid", apiKey: key, connectedAt: now, triedAt: now, syncedAt: now, error: null });
  refresh();
  return { ok: true, message: `Vivid ist verbunden. ${found(imported)}.` };
}

export async function syncBankNow(): Promise<ActionResult> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  const r = await syncBank();
  refresh();
  return r.ok ? { ok: true, message: found(r.imported) } : r;
}

export async function disconnectBank(): Promise<ActionResult> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  removeBankConnection();
  refresh();
  return { ok: true, message: "Verbindung getrennt. Schon abgerufene Umsätze bleiben." };
}
