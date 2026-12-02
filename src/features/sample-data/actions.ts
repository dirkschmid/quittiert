"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { loadSampleData, removeSampleData } from "./sample-data";

/** Leere Installation mit den Beispieldaten der Muster Digital GmbH füllen */
export async function startWithSampleData(): Promise<ActionResult> {
  try {
    await loadSampleData();
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Beispieldaten konnten nicht geladen werden." };
  }
  refresh();
  return { ok: true, message: "Beispieldaten geladen. Schau dich in Ruhe um." };
}

/** Beispieldaten und alles, was seitdem eingetragen wurde, löschen; Passwort und Sicherungseinstellungen bleiben */
export async function removeSampleDataAction(): Promise<ActionResult> {
  try {
    await removeSampleData();
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Beispieldaten konnten nicht entfernt werden." };
  }
  refresh();
  return { ok: true, message: "Beispieldaten entfernt. Jetzt geht es mit deinen eigenen Daten los." };
}
