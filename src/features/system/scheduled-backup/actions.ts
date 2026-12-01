"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { formBoolean, validationFailed, type ActionResult } from "@/lib/action-result";
import { hasTarget, readBackupSchedule, writeBackupSchedule, type TargetConfig } from "./config";
import { runScheduledBackup } from "./run";
import { MIN_BACKUP_PASSPHRASE } from "./schedule";
import { createTarget } from "./targets";
import { demoBlocked } from "@/lib/demo";

const text = (max = 500) => z.string().trim().max(max).optional().default("");
const secretText = (max = 20_000) => z.string().max(max).optional().default("");

const targetSchema = z.object({
  targetType: z.enum(["folder", "sftp", "webdav", "s3"]).default("folder"),
  folder: text(),
  sftpHost: text(255),
  sftpPort: z.coerce.number({ error: "Gib eine Zahl an" }).int().min(1, "1 bis 65535").max(65535, "1 bis 65535").optional().default(22),
  sftpUser: text(255),
  sftpPassword: secretText(500),
  sftpKey: secretText(),
  sftpPath: text(),
  davUrl: text(),
  davUser: text(255),
  davPassword: secretText(500),
  s3Endpoint: text(),
  s3Region: text(100),
  s3Bucket: text(255),
  s3Prefix: text(),
  s3AccessKey: text(255),
  s3Secret: secretText(500),
  s3PathStyle: formBoolean,
});
type TargetInput = z.infer<typeof targetSchema>;

/** Ziel aus dem Formular; leere Geheimnis-Felder behalten den gespeicherten Wert, wenn das Ziel dasselbe ist */
function buildTarget(v: TargetInput, current: TargetConfig): TargetConfig {
  switch (v.targetType) {
    case "sftp": {
      const same = current.type === "sftp" && current.host === v.sftpHost && current.port === v.sftpPort;
      return {
        type: "sftp",
        host: v.sftpHost,
        port: v.sftpPort,
        username: v.sftpUser,
        password: v.sftpPassword || (current.type === "sftp" ? current.password : null),
        privateKey: v.sftpKey.trim() ? v.sftpKey.trim() + "\n" : current.type === "sftp" ? current.privateKey : null,
        path: v.sftpPath,
        // Neuer Server: Schlüssel neu merken. Gleicher Server: der gemerkte gilt weiter.
        hostKey: same ? current.hostKey : null,
      };
    }
    case "webdav":
      return { type: "webdav", url: v.davUrl, username: v.davUser, password: v.davPassword || (current.type === "webdav" ? current.password : null) };
    case "s3":
      return {
        type: "s3",
        endpoint: v.s3Endpoint,
        region: v.s3Region,
        bucket: v.s3Bucket,
        prefix: v.s3Prefix,
        accessKeyId: v.s3AccessKey,
        secretAccessKey: v.s3Secret || (current.type === "s3" ? current.secretAccessKey : null),
        pathStyle: v.s3PathStyle,
      };
    default:
      return { type: "folder", folder: v.folder };
  }
}

const schema = targetSchema
  .extend({
    enabled: formBoolean,
    frequency: z.enum(["daily", "weekly", "monthly"]),
    hour: z.coerce.number().int().min(0).max(23),
    keep: z.coerce.number({ error: "Gib eine Zahl an" }).int("Ganze Zahl").min(1, "Mindestens 1").max(365, "Höchstens 365"),
    // leer heißt: bisheriges Passwort behalten
    passphrase: z.string().max(200).optional().default(""),
    passphraseRepeat: z.string().max(200).optional().default(""),
    encrypt: formBoolean,
  })
  .superRefine((v, ctx) => {
    if (v.passphrase && v.passphrase.length < MIN_BACKUP_PASSPHRASE)
      ctx.addIssue({ code: "custom", path: ["passphrase"], message: `Mindestens ${MIN_BACKUP_PASSPHRASE} Zeichen` });
    if (v.passphrase && v.passphrase !== v.passphraseRepeat) ctx.addIssue({ code: "custom", path: ["passphraseRepeat"], message: "Die Passwörter stimmen nicht überein" });
  });

/** Wo der Fehler eines Ziels im Formular angezeigt wird */
const targetField: Record<TargetConfig["type"], string> = { folder: "folder", sftp: "sftpHost", webdav: "davUrl", s3: "s3Bucket" };

/** Zeitplan, Ziel und Verschlüsselung speichern. Das Ziel wird dabei geprüft, bei SFTP der Server-Schlüssel gemerkt. */
export async function saveBackupSchedule(input: Record<string, string>): Promise<ActionResult<{ sameDisk: boolean; note?: string }>> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  const parsed = schema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const v = parsed.data;
  const current = readBackupSchedule();
  const passphrase = !v.encrypt ? null : v.passphrase || current.passphrase;
  if (v.encrypt && !passphrase) return { ok: false, message: "Lege ein Passwort für die Verschlüsselung fest.", fieldErrors: { passphrase: ["Passwort festlegen"] } };
  const target = buildTarget(v, current.target);
  if (v.enabled && !hasTarget(target)) return { ok: false, message: "Gib ein Ziel an.", fieldErrors: { [targetField[target.type]]: ["Ziel angeben"] } };
  let sameDisk = false;
  let note: string | undefined;
  if (hasTarget(target)) {
    const check = await createTarget(target).check();
    if (!check.ok) return { ok: false, message: check.error, fieldErrors: { [targetField[target.type]]: [check.error] } };
    sameDisk = !!check.sameDisk;
    note = check.note;
    if (target.type === "sftp" && check.hostKey) target.hostKey = check.hostKey;
  }
  writeBackupSchedule({ enabled: v.enabled, frequency: v.frequency, hour: v.hour, keep: v.keep, target, passphrase });
  refresh();
  return { ok: true, message: v.enabled ? "Gespeichert. Die Sicherung läuft nach Zeitplan." : "Gespeichert. Die Sicherung nach Zeitplan ist aus.", data: { sameDisk, note } };
}

/** Ziel prüfen, ohne zu speichern */
export async function testBackupTarget(input: Record<string, string>): Promise<ActionResult<{ sameDisk: boolean }>> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  const parsed = targetSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const target = buildTarget(parsed.data, readBackupSchedule().target);
  const check = await createTarget(target).check();
  if (!check.ok) return { ok: false, message: check.error };
  const ok = target.type === "folder" ? "Ordner erreichbar und beschreibbar." : "Verbindung steht, Schreiben erlaubt.";
  return { ok: true, message: check.note ? `${ok} ${check.note}` : ok, data: { sameDisk: !!check.sameDisk } };
}

/** Sofort sichern, mit den gespeicherten Einstellungen */
export async function runBackupNow(): Promise<ActionResult> {
  const blocked = demoBlocked();
  if (blocked) return blocked;
  if (!hasTarget(readBackupSchedule().target)) return { ok: false, message: "Lege zuerst ein Ziel fest und speichere." };
  const r = await runScheduledBackup();
  refresh();
  if (!r.ok) return { ok: false, message: `Sicherung fehlgeschlagen: ${r.error}` };
  const mb = (r.bytes / 1024 / 1024).toLocaleString("de-DE", { maximumFractionDigits: 1 });
  return { ok: true, message: `Gesichert: ${r.file} (${mb} MB)${r.removed ? `, ${r.removed} ältere entfernt` : ""}.` };
}
