import type { NavBadgeKey } from "@/config/navigation";
import { BADGE_META, badgeSpoken, badgeText, type BadgeTone } from "@/features/navigation/badges";
import { cn } from "@/lib/utils";

const TONES: Record<BadgeTone, string> = {
  // Statusfarben sind im Dunkelmodus hell → dort dunkle Schrift
  overdue: "bg-status-overdue text-white dark:text-zinc-950",
  open: "bg-status-open text-white dark:text-zinc-950",
  neutral: "bg-muted text-muted-foreground",
};

/**
 * Zähler am Menüpunkt. Ausgeklappt eine Pille rechts, eingeklappt (Icon-Leiste) eine kleine Zahl an der
 * Icon-Ecke. Rein informative Zähler (grau) entfallen eingeklappt; den Wert nennt dann der Tooltip.
 * Muss in einem Element mit `relative` und der Klasse `group` der Sidebar stehen.
 */
export function NavBadge({ badge, count, className }: { badge: NavBadgeKey; count: number; className?: string }) {
  if (count <= 0) return null;
  const { tone } = BADGE_META[badge];
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "num ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold",
          "group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:-top-1 group-data-[collapsible=icon]:-right-1.5 group-data-[collapsible=icon]:ring-2 group-data-[collapsible=icon]:ring-sidebar group-data-[collapsible=icon]:h-4 group-data-[collapsible=icon]:min-w-4 group-data-[collapsible=icon]:px-1 group-data-[collapsible=icon]:text-[10px]",
          tone === "neutral" && "group-data-[collapsible=icon]:hidden",
          TONES[tone],
          className,
        )}
      >
        {badgeText(count)}
      </span>
      <span className="sr-only">, {badgeSpoken(badge, count)}</span>
    </>
  );
}

/** Variante für die Tab-Leiste und das Mehr-Sheet (keine Sidebar-Gruppe, immer sichtbar). */
export function TabBadge({ badge, count, className }: { badge: NavBadgeKey; count: number; className?: string }) {
  if (count <= 0) return null;
  const { tone } = BADGE_META[badge];
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "num inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-bold",
          TONES[tone],
          className,
        )}
      >
        {badgeText(count)}
      </span>
      <span className="sr-only">, {badgeSpoken(badge, count)}</span>
    </>
  );
}
