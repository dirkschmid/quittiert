/**
 * Alarm für ausbleibende Sicherungen. Reine Logik ohne Dateizugriff, damit sie sich testen lässt.
 * Als externe Sicherung zählt, was die Daten vom Server weggeholt hat: der nächtliche Abruf durch GitHub
 * („pull“) oder ein Download von Hand („download“). Auto-Backups auf dem Server-Volume zählen nicht.
 */

/** Nach so vielen Tagen ohne externe Sicherung schlägt die App Alarm. */
export const STALE_DAYS = 3;

export type BackupStatus = { lastPullAt: string | null; lastDownloadAt: string | null };
export type BackupLevel = "ok" | "stale" | "never";
export type BackupAlarm = { level: BackupLevel; lastAt: string | null; source: "pull" | "download" | null; ageDays: number | null };

const DAY = 24 * 60 * 60 * 1000;
const time = (v: string | null) => {
  const t = v ? new Date(v).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
};

export function backupAlarm(status: BackupStatus, now: Date = new Date()): BackupAlarm {
  const pull = time(status.lastPullAt);
  const download = time(status.lastDownloadAt);
  if (pull === null && download === null) return { level: "never", lastAt: null, source: null, ageDays: null };
  const usePull = pull !== null && (download === null || pull >= download);
  const last = (usePull ? pull : download)!;
  const age = Math.max(0, now.getTime() - last);
  return {
    level: age > STALE_DAYS * DAY ? "stale" : "ok",
    lastAt: new Date(last).toISOString(),
    source: usePull ? "pull" : "download",
    ageDays: Math.floor(age / DAY),
  };
}
