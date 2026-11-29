/**
 * Zeitplan der Sicherung: reine Logik ohne Dateizugriff. Uhrzeiten gelten in deutscher Zeit (Europe/Berlin),
 * auch auf Servern mit UTC. Wöchentlich heißt montags, monatlich am 1.
 * Ein verpasster Termin (Server aus, App auf Fly.io angehalten) wird beim nächsten Blick nachgeholt.
 */
export type BackupFrequency = "daily" | "weekly" | "monthly";
export const FREQUENCIES: { value: BackupFrequency; label: string }[] = [
  { value: "daily", label: "Täglich" },
  { value: "weekly", label: "Wöchentlich (montags)" },
  { value: "monthly", label: "Monatlich (am 1.)" },
];

/** Mindestlänge des Passworts für die Verschlüsselung */
export const MIN_BACKUP_PASSPHRASE = 12;

/** Nach einem Fehlschlag frühestens so viel später erneut versuchen */
export const RETRY_MS = 60 * 60 * 1000;

const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function berlin(d: Date) {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, wd: WEEKDAYS.indexOf(p.weekday) };
}

/** Deutsche Ortszeit (Tag kann über- oder unterlaufen) als Zeitpunkt */
function berlinTime(y: number, m: number, d: number, h: number): Date {
  const n = new Date(Date.UTC(y, m - 1, d)); // normalisiert Tag 0, 32 usw.
  const [Y, M, D] = [n.getUTCFullYear(), n.getUTCMonth() + 1, n.getUTCDate()];
  const wanted = Date.UTC(Y, M - 1, D, h);
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const p = berlin(new Date(guess));
    guess -= Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - wanted;
  }
  return new Date(guess);
}

/** Der letzte fällige Termin, der nicht nach `now` liegt */
export function lastSlot(frequency: BackupFrequency, hour: number, now: Date): Date {
  const p = berlin(now);
  if (frequency === "daily") {
    const t = berlinTime(p.y, p.m, p.d, hour);
    return t > now ? berlinTime(p.y, p.m, p.d - 1, hour) : t;
  }
  if (frequency === "weekly") {
    const t = berlinTime(p.y, p.m, p.d - p.wd, hour);
    return t > now ? berlinTime(p.y, p.m, p.d - p.wd - 7, hour) : t;
  }
  const t = berlinTime(p.y, p.m, 1, hour);
  return t > now ? berlinTime(p.y, p.m - 1, 1, hour) : t;
}

/** Der nächste Termin nach `now` */
export function nextSlot(frequency: BackupFrequency, hour: number, now: Date): Date {
  const last = berlin(lastSlot(frequency, hour, now));
  if (frequency === "daily") return berlinTime(last.y, last.m, last.d + 1, hour);
  if (frequency === "weekly") return berlinTime(last.y, last.m, last.d + 7, hour);
  return berlinTime(last.y, last.m + 1, 1, hour);
}

const ms = (v: string | null | undefined) => {
  const t = v ? new Date(v).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
};

/**
 * Ist eine Sicherung fällig? Ja, wenn seit dem letzten Termin keine gelungen ist. Nach einem Fehlschlag wird
 * frühestens nach RETRY_MS erneut versucht, damit ein dauerhaft falsches Ziel nicht ständig anläuft.
 */
export function isDue(
  schedule: { enabled: boolean; frequency: BackupFrequency; hour: number },
  status: { lastScheduledAt?: string | null; lastScheduledAttemptAt?: string | null },
  now: Date,
): boolean {
  if (!schedule.enabled) return false;
  const slot = lastSlot(schedule.frequency, schedule.hour, now).getTime();
  const ok = ms(status.lastScheduledAt);
  if (ok !== null && ok >= slot) return false;
  const attempt = ms(status.lastScheduledAttemptAt);
  if (attempt !== null && attempt >= slot && now.getTime() - attempt < RETRY_MS) return false;
  return true;
}
