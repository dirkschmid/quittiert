import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CONFIG_DIR, writePrivateConfig } from "@/lib/auth/local-auth";
import type { BackupFrequency } from "./schedule";

/**
 * Einstellungen der Sicherung nach Zeitplan, mit dem Passwort der Verschlüsselung. Sie liegen wie der Zugang in
 * storage/config/ (nur für den App-Nutzer lesbar), nicht in der Datenbank, und gehören nicht in die Sicherung:
 * Sonst stünde das Passwort neben den Daten, die es schützt.
 */
const FILE = "sicherung.json";

export type BackupSchedule = {
  enabled: boolean;
  frequency: BackupFrequency;
  /** Stunde in deutscher Zeit, 0 bis 23 */
  hour: number;
  /** so viele Sicherungen bleiben im Ziel, ältere löscht die App */
  keep: number;
  /** Ordner auf dem Server, z. B. eine eingebundene NAS-Freigabe */
  folder: string;
  /** Passwort der Verschlüsselung; null heißt unverschlüsselt */
  passphrase: string | null;
};

export const SCHEDULE_DEFAULTS: BackupSchedule = { enabled: false, frequency: "daily", hour: 3, keep: 14, folder: "", passphrase: null };

/** Was die Oberfläche sehen darf: alles außer dem Passwort */
export type BackupScheduleView = Omit<BackupSchedule, "passphrase"> & { encrypted: boolean };

export function readBackupSchedule(): BackupSchedule {
  try {
    const raw = JSON.parse(readFileSync(path.join(CONFIG_DIR, FILE), "utf8")) as Partial<BackupSchedule>;
    const freq = (["daily", "weekly", "monthly"] as const).find((f) => f === raw.frequency) ?? SCHEDULE_DEFAULTS.frequency;
    const int = (v: unknown, min: number, max: number, d: number) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : d);
    return {
      enabled: raw.enabled === true,
      frequency: freq,
      hour: int(raw.hour, 0, 23, SCHEDULE_DEFAULTS.hour),
      keep: int(raw.keep, 1, 365, SCHEDULE_DEFAULTS.keep),
      folder: typeof raw.folder === "string" ? raw.folder : "",
      passphrase: typeof raw.passphrase === "string" && raw.passphrase ? raw.passphrase : null,
    };
  } catch {
    return { ...SCHEDULE_DEFAULTS };
  }
}

export function writeBackupSchedule(s: BackupSchedule) {
  writePrivateConfig(FILE, JSON.stringify({ ...s, updatedAt: new Date().toISOString() }));
}

export function scheduleView(s: BackupSchedule): BackupScheduleView {
  const { passphrase, ...rest } = s;
  return { ...rest, encrypted: !!passphrase };
}
