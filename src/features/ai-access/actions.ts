"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { demoBlocked } from "@/lib/demo";
import { dbFailure } from "@/lib/server/db-errors";
import { createAiAccess, revokeAiAccess } from "./keys";

/** Neuer KI-Zugang; der Schlüssel kommt nur in dieser Antwort vor und wird danach nie wieder angezeigt */
export async function createAiAccessAction(name: string): Promise<ActionResult<{ key: string; name: string }>> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  const clean = name.trim();
  if (!clean) return { ok: false, message: "Gib dem Zugang einen Namen, zum Beispiel „Claude“." };
  if (clean.length > 60) return { ok: false, message: "Der Name darf höchstens 60 Zeichen haben." };
  try {
    const { access, key } = await createAiAccess(clean);
    refresh();
    return { ok: true, message: "Zugang angelegt", data: { key, name: access.name } };
  } catch (e) {
    return dbFailure(e, "Zugang anlegen");
  }
}

/** Sperren: Der Schlüssel funktioniert sofort nicht mehr; Entwürfe behalten ihre Herkunft */
export async function revokeAiAccessAction(id: string): Promise<ActionResult> {
  try {
    await revokeAiAccess(id);
    refresh();
    return { ok: true, message: "Zugang gesperrt" };
  } catch (e) {
    return dbFailure(e, "Zugang sperren");
  }
}
