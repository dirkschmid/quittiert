"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { demoBlocked } from "@/lib/demo";
import { RestoreError } from "./database";
import { applyRestore, deletePreviousState, discardRestore, prepareRestore, undoRestore, type PrepareResult, type RestorePreview } from "./restore";

const idSchema = z.string().regex(/^[\w-]{8,64}$/);
const passphraseSchema = z.string().max(500).optional();

const failed = (e: unknown): { ok: false; message: string } => {
  if (e instanceof RestoreError) return { ok: false, message: e.message };
  console.error("Sicherung zurückspielen", e);
  return { ok: false, message: "Das hat nicht geklappt. An deinen Daten hat sich nichts geändert." };
};

export async function checkBackupFile(id: string, passphrase?: string): Promise<ActionResult<PrepareResult>> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  try {
    return { ok: true, message: "", data: await prepareRestore(idSchema.parse(id), passphraseSchema.parse(passphrase)) };
  } catch (e) {
    return failed(e);
  }
}

/** Mit `data`: Seit der Prüfung kam etwas dazu, die neue Gegenüberstellung braucht eine neue Bestätigung */
export async function restoreBackup(id: string): Promise<ActionResult<RestorePreview>> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  try {
    const { changed } = await applyRestore(idSchema.parse(id));
    if (changed) return { ok: true, message: "", data: changed };
    refresh();
    return { ok: true, message: "Sicherung zurückgespielt" };
  } catch (e) {
    return failed(e);
  }
}

export async function undoBackupRestore(id: string): Promise<ActionResult> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  try {
    await undoRestore(idSchema.parse(id));
    refresh();
    return { ok: true, message: "Der vorherige Stand ist wieder da" };
  } catch (e) {
    return failed(e);
  }
}

export async function deleteSavedState(id: string): Promise<ActionResult> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  try {
    await deletePreviousState(idSchema.parse(id));
    refresh();
    return { ok: true, message: "Aufgehobener Stand gelöscht" };
  } catch (e) {
    return failed(e);
  }
}

/** Dialog geschlossen: hochgeladene Datei nicht liegen lassen */
export async function cancelRestore(): Promise<void> {
  if (!demoBlocked()) await discardRestore();
}
