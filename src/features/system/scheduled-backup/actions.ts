"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { formBoolean, validationFailed, type ActionResult } from "@/lib/action-result";
import { readBackupSchedule, writeBackupSchedule } from "./config";
import { runScheduledBackup } from "./run";
import { MIN_BACKUP_PASSPHRASE } from "./schedule";
import { checkFolder } from "./target";

const schema = z
  .object({
    enabled: formBoolean,
    frequency: z.enum(["daily", "weekly", "monthly"]),
    hour: z.coerce.number().int().min(0).max(23),
    keep: z.coerce.number({ error: "Gib eine Zahl an" }).int("Ganze Zahl").min(1, "Mindestens 1").max(365, "Höchstens 365"),
    folder: z.string().trim().max(500),
    // leer heißt: bisheriges Passwort behalten
    passphrase: z.string().max(200).optional().default(""),
    passphraseRepeat: z.string().max(200).optional().default(""),
    encrypt: formBoolean,
  })
  .superRefine((v, ctx) => {
    if (v.passphrase && v.passphrase.length < MIN_BACKUP_PASSPHRASE)
      ctx.addIssue({ code: "custom", path: ["passphrase"], message: `Mindestens ${MIN_BACKUP_PASSPHRASE} Zeichen` });
    if (v.passphrase && v.passphrase !== v.passphraseRepeat) ctx.addIssue({ code: "custom", path: ["passphraseRepeat"], message: "Die Passwörter stimmen nicht überein" });
    if (v.enabled && !v.folder) ctx.addIssue({ code: "custom", path: ["folder"], message: "Gib einen Ordner an" });
  });

/** Zeitplan, Ziel und Verschlüsselung speichern. Das Ziel wird dabei geprüft. */
export async function saveBackupSchedule(input: Record<string, string>): Promise<ActionResult<{ sameDisk: boolean }>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const v = parsed.data;
  const current = readBackupSchedule();
  const passphrase = !v.encrypt ? null : v.passphrase || current.passphrase;
  if (v.encrypt && !passphrase) return { ok: false, message: "Lege ein Passwort für die Verschlüsselung fest.", fieldErrors: { passphrase: ["Passwort festlegen"] } };
  let sameDisk = false;
  if (v.folder) {
    const check = await checkFolder(v.folder);
    if (!check.ok) return { ok: false, message: check.error, fieldErrors: { folder: [check.error] } };
    sameDisk = check.sameDisk;
  }
  writeBackupSchedule({ enabled: v.enabled, frequency: v.frequency, hour: v.hour, keep: v.keep, folder: v.folder, passphrase });
  refresh();
  return { ok: true, message: v.enabled ? "Gespeichert. Die Sicherung läuft nach Zeitplan." : "Gespeichert. Die Sicherung nach Zeitplan ist aus.", data: { sameDisk } };
}

/** Ordner prüfen, ohne zu speichern */
export async function testBackupFolder(folder: string): Promise<ActionResult<{ sameDisk: boolean }>> {
  const check = await checkFolder(folder);
  if (!check.ok) return { ok: false, message: check.error };
  return {
    ok: true,
    message: check.sameDisk ? "Ordner erreichbar und beschreibbar. Er liegt auf demselben Datenträger wie die App-Daten." : "Ordner erreichbar und beschreibbar.",
    data: { sameDisk: check.sameDisk },
  };
}

/** Sofort sichern, mit den gespeicherten Einstellungen */
export async function runBackupNow(): Promise<ActionResult> {
  if (!readBackupSchedule().folder) return { ok: false, message: "Lege zuerst einen Ordner fest und speichere." };
  const r = await runScheduledBackup();
  refresh();
  if (!r.ok) return { ok: false, message: `Sicherung fehlgeschlagen: ${r.error}` };
  const mb = (r.bytes / 1024 / 1024).toLocaleString("de-DE", { maximumFractionDigits: 1 });
  return { ok: true, message: `Gesichert: ${r.file} (${mb} MB)${r.removed ? `, ${r.removed} ältere entfernt` : ""}.` };
}
