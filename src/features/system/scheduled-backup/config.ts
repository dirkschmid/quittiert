import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CONFIG_DIR, writePrivateConfig } from "@/lib/auth/local-auth";
import type { BackupFrequency } from "./schedule";
import type { S3Config } from "./targets/s3";
import type { SftpConfig } from "./targets/sftp";
import type { WebdavConfig } from "./targets/webdav";

/**
 * Einstellungen der Sicherung nach Zeitplan, mit Passwort der Verschlüsselung und Zugangsdaten des Ziels. Sie liegen
 * wie der Zugang in storage/config/ (nur für den App-Nutzer lesbar), nicht in der Datenbank, und gehören nicht in
 * die Sicherung: Sonst stünden Passwort und Zugangsdaten neben den Daten, die sie schützen.
 */
const FILE = "sicherung.json";

export type TargetConfig =
  | { type: "folder"; folder: string }
  | ({ type: "sftp" } & SftpConfig)
  | ({ type: "webdav" } & WebdavConfig)
  | ({ type: "s3" } & S3Config);
export type TargetType = TargetConfig["type"];

export type BackupSchedule = {
  enabled: boolean;
  frequency: BackupFrequency;
  /** Stunde in deutscher Zeit, 0 bis 23 */
  hour: number;
  /** so viele Sicherungen bleiben im Ziel, ältere löscht die App */
  keep: number;
  target: TargetConfig;
  /** Passwort der Verschlüsselung; null heißt unverschlüsselt */
  passphrase: string | null;
};

export const SCHEDULE_DEFAULTS: BackupSchedule = { enabled: false, frequency: "daily", hour: 3, keep: 14, target: { type: "folder", folder: "" }, passphrase: null };

const str = (v: unknown) => (typeof v === "string" ? v : "");
const secret = (v: unknown) => (typeof v === "string" && v ? v : null);

function parseTarget(raw: Record<string, unknown>): TargetConfig {
  const t = (raw.target ?? {}) as Record<string, unknown>;
  switch (t.type) {
    case "sftp":
      return {
        type: "sftp",
        host: str(t.host),
        port: Number.isInteger(t.port) && (t.port as number) > 0 && (t.port as number) < 65536 ? (t.port as number) : 22,
        username: str(t.username),
        password: secret(t.password),
        privateKey: secret(t.privateKey),
        path: str(t.path),
        hostKey: secret(t.hostKey),
      };
    case "webdav":
      return { type: "webdav", url: str(t.url), username: str(t.username), password: secret(t.password) };
    case "s3":
      return {
        type: "s3",
        endpoint: str(t.endpoint),
        region: str(t.region),
        bucket: str(t.bucket),
        prefix: str(t.prefix),
        accessKeyId: str(t.accessKeyId),
        secretAccessKey: secret(t.secretAccessKey),
        pathStyle: t.pathStyle === true,
      };
    default:
      // 0.80.0 kannte nur den Ordner (Feld `folder` direkt in den Einstellungen)
      return { type: "folder", folder: str(t.folder) || str(raw.folder) };
  }
}

export function readBackupSchedule(): BackupSchedule {
  try {
    const raw = JSON.parse(readFileSync(path.join(CONFIG_DIR, FILE), "utf8")) as Record<string, unknown>;
    const freq = (["daily", "weekly", "monthly"] as const).find((f) => f === raw.frequency) ?? SCHEDULE_DEFAULTS.frequency;
    const int = (v: unknown, min: number, max: number, d: number) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : d);
    return {
      enabled: raw.enabled === true,
      frequency: freq,
      hour: int(raw.hour, 0, 23, SCHEDULE_DEFAULTS.hour),
      keep: int(raw.keep, 1, 365, SCHEDULE_DEFAULTS.keep),
      target: parseTarget(raw),
      passphrase: secret(raw.passphrase),
    };
  } catch {
    return structuredClone(SCHEDULE_DEFAULTS);
  }
}

export function writeBackupSchedule(s: BackupSchedule) {
  writePrivateConfig(FILE, JSON.stringify({ ...s, updatedAt: new Date().toISOString() }));
}

/** Ist ein Ziel eingetragen (unabhängig davon, ob es erreichbar ist)? */
export function hasTarget(t: TargetConfig): boolean {
  if (t.type === "folder") return !!t.folder.trim();
  if (t.type === "sftp") return !!t.host.trim();
  if (t.type === "webdav") return !!t.url.trim();
  return !!t.bucket.trim();
}

/** Was die Oberfläche sehen darf: keine Passwörter, Schlüssel oder Geheimnisse, nur ob sie gesetzt sind */
export type TargetView =
  | { type: "folder"; folder: string }
  | { type: "sftp"; host: string; port: number; username: string; path: string; hostKey: string | null; hasPassword: boolean; hasPrivateKey: boolean }
  | { type: "webdav"; url: string; username: string; hasPassword: boolean }
  | { type: "s3"; endpoint: string; region: string; bucket: string; prefix: string; accessKeyId: string; pathStyle: boolean; hasSecret: boolean };
export type BackupScheduleView = Omit<BackupSchedule, "passphrase" | "target"> & { encrypted: boolean; target: TargetView; configured: boolean };

export function targetView(t: TargetConfig): TargetView {
  switch (t.type) {
    case "sftp":
      return { type: "sftp", host: t.host, port: t.port, username: t.username, path: t.path, hostKey: t.hostKey, hasPassword: !!t.password, hasPrivateKey: !!t.privateKey };
    case "webdav":
      return { type: "webdav", url: t.url, username: t.username, hasPassword: !!t.password };
    case "s3":
      return { type: "s3", endpoint: t.endpoint, region: t.region, bucket: t.bucket, prefix: t.prefix, accessKeyId: t.accessKeyId, pathStyle: t.pathStyle, hasSecret: !!t.secretAccessKey };
    default:
      return t;
  }
}

export function scheduleView(s: BackupSchedule): BackupScheduleView {
  const { passphrase, target, ...rest } = s;
  return { ...rest, encrypted: !!passphrase, target: targetView(target), configured: hasTarget(target) };
}
