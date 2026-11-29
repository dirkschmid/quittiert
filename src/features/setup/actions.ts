"use server";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { refresh } from "next/cache";
import { CHECKLIST_FILE } from "./checklist";

/** „Erste Schritte“ ausblenden; alles bleibt unter Einstellungen erreichbar. */
export async function hideSetupChecklist(): Promise<void> {
  await mkdir(path.dirname(CHECKLIST_FILE), { recursive: true });
  await writeFile(CHECKLIST_FILE, JSON.stringify({ hiddenAt: new Date().toISOString() }));
  refresh();
}
