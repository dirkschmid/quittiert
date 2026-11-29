import type { NavBadgeKey } from "@/config/navigation";

export type NavCounts = Record<NavBadgeKey, number>;

/** dringend = verlangt Handeln (Farbe), neutral = Hinweis (grau, im eingeklappten Menü ausgeblendet) */
export type BadgeTone = "overdue" | "open" | "neutral";

export const BADGE_META: Record<NavBadgeKey, { tone: BadgeTone; label: string }> = {
  overdue: { tone: "overdue", label: "überfällig" },
  inbox: { tone: "open", label: "zu prüfen" },
  bank: { tone: "neutral", label: "offen" },
};

/** Zähler als Text: ab 100 gedeckelt, damit die Pille klein bleibt. */
export function badgeText(count: number): string {
  return count > 99 ? "99+" : String(count);
}

/** Zum Vorlesen und für Tooltips, z. B. „3 überfällig“. */
export function badgeSpoken(key: NavBadgeKey, count: number): string {
  return `${count} ${BADGE_META[key].label}`;
}

export const NO_COUNTS: NavCounts = { overdue: 0, inbox: 0, bank: 0 };
