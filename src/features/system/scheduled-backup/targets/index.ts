import "server-only";
import type { TargetConfig } from "../config";
import { folderTarget } from "./folder";
import { s3Target } from "./s3";
import { sftpTarget } from "./sftp";
import type { BackupTarget } from "./types";
import { webdavTarget } from "./webdav";

export function createTarget(t: TargetConfig): BackupTarget {
  switch (t.type) {
    case "sftp":
      return sftpTarget(t);
    case "webdav":
      return webdavTarget(t);
    case "s3":
      return s3Target(t);
    default:
      return folderTarget(t.folder);
  }
}

/** Dateiname einer Sicherung nach Zeitplan; die App löscht beim Aufräumen nur Dateien genau dieses Musters */
export const BACKUP_FILE = /^quittiert-backup-\d{4}-\d{2}-\d{2}_\d{4}\.zip(\.enc)?$/;

/** Behält die `keep` neuesten Sicherungen, löscht ältere. Andere Dateien im Ziel bleiben unberührt. */
export async function pruneBackups(target: BackupTarget, keep: number): Promise<string[]> {
  const files = (await target.list()).filter((f) => BACKUP_FILE.test(f)).sort().reverse();
  const old = files.slice(Math.max(1, keep));
  for (const f of old) await target.remove(f);
  return old;
}
