/**
 * Alarm für ausbleibende Sicherungen. Reine Logik ohne Dateizugriff, damit sie sich testen lässt.
 * Als Sicherung außerhalb des Servers zählt, was die Daten weggeschafft hat: der nächtliche Abruf (z. B. durch
 * GitHub, „pull“), ein Download von Hand („download“) oder die Sicherung nach Zeitplan in ein eigenes Ziel
 * („scheduled“). Auto-Backups vor Migrationen auf dem Server-Volume zählen nicht.
 */

/** Nach so vielen Tagen ohne Sicherung schlägt die App Alarm. */
export const STALE_DAYS = 3;

export type BackupSource = "pull" | "download" | "scheduled";
export type BackupStatus = {
  lastPullAt: string | null;
  lastDownloadAt: string | null;
  /** letzte gelungene Sicherung nach Zeitplan */
  lastScheduledAt?: string | null;
  /** letzter Versuch nach Zeitplan (gelungen oder nicht) */
  lastScheduledAttemptAt?: string | null;
  /** Fehler des letzten Versuchs, null wenn er gelang */
  lastScheduledError?: string | null;
};
export type BackupLevel = "ok" | "stale" | "never";
export type BackupAlarm = { level: BackupLevel; lastAt: string | null; source: BackupSource | null; ageDays: number | null };

const DAY = 24 * 60 * 60 * 1000;
const time = (v: string | null | undefined) => {
  const t = v ? new Date(v).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
};

export function backupAlarm(status: BackupStatus, now: Date = new Date()): BackupAlarm {
  const candidates = (
    [
      ["pull", time(status.lastPullAt)],
      ["download", time(status.lastDownloadAt)],
      ["scheduled", time(status.lastScheduledAt)],
    ] as const
  ).filter((c): c is readonly [BackupSource, number] => c[1] !== null);
  if (!candidates.length) return { level: "never", lastAt: null, source: null, ageDays: null };
  const [source, last] = candidates.reduce((a, b) => (b[1] > a[1] ? b : a));
  const age = Math.max(0, now.getTime() - last);
  return {
    level: age > STALE_DAYS * DAY ? "stale" : "ok",
    lastAt: new Date(last).toISOString(),
    source,
    ageDays: Math.floor(age / DAY),
  };
}
