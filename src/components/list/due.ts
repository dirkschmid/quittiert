/**
 * Relative Fälligkeit für Listen: „46 Tage überfällig“, „fällig in 2 Tagen“.
 * Gerechnet wird in ganzen Kalendertagen (Europe/Berlin), nicht in 24-Stunden-Schritten.
 */

export type DueTone = "overdue" | "open" | "neutral";
export type DueInfo = { text: string; tone: DueTone; days: number };

const berlinDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });

function dayNumber(value: Date | string): number {
  const [y, m, d] = berlinDay.format(new Date(value)).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Ab wann „bald“ gilt (Amber statt neutral). Gleiche Schwelle wie bei der USt-Frist im Dashboard. */
export const SOON_DAYS = 7;

export function describeDue(due: Date | string | null, opts: { now?: Date; quote?: boolean } = {}): DueInfo | null {
  if (!due) return null;
  const days = dayNumber(due) - dayNumber(opts.now ?? new Date());
  const tone: DueTone = days < 0 ? "overdue" : days <= SOON_DAYS ? "open" : "neutral";

  if (opts.quote) {
    if (days < 0) return { days, tone, text: `abgelaufen vor ${plural(-days, "Tag", "Tagen")}` };
    if (days === 0) return { days, tone, text: "läuft heute ab" };
    return { days, tone, text: `gültig noch ${plural(days, "Tag", "Tage")}` };
  }
  if (days < 0) return { days, tone, text: `${plural(-days, "Tag", "Tage")} überfällig` };
  if (days === 0) return { days, tone, text: "heute fällig" };
  if (days === 1) return { days, tone, text: "morgen fällig" };
  return { days, tone, text: `fällig in ${days} Tagen` };
}
