"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useScrollFade } from "@/hooks/use-scroll-fade";
import { cn } from "@/lib/utils";
import type { WorkModule } from "@/config/navigation";
import { useVisible } from "@/components/layout/work-profile";

export type SectionTab = { href: string; label: string; active?: boolean; module?: WorkModule };

/**
 * Bereichsreiter unter dem Seitentitel (Belege · Fahrten, Umsatzsteuer · EÜR · …): unterstrichene Links, die die Seite
 * wechseln. Sie sehen bewusst anders aus als die runden Filter darunter, die nur eine Liste eingrenzen
 * (DESIGN_PRINCIPLES §1a). Auf dem Handy laufen sie bei Bedarf seitlich weiter, der Rand blendet dann aus.
 */
export function SectionTabs({ items, label, className }: { items: SectionTab[]; label: string; className?: string }) {
  const pathname = usePathname();
  const fadeRef = useScrollFade<HTMLElement>();
  // Reiter ausgeblendeter Bereiche fallen weg (Entscheidung E5); ein einzelner Reiter wäre keine Navigation
  const visible = useVisible();
  const shown = items.filter(visible);
  if (shown.length < 2) return null;
  return (
    <nav ref={fadeRef} aria-label={label} className={cn("-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0", className)}>
      <ul className="flex min-w-max gap-6 border-b">
        {shown.map((i) => {
          const active = i.active ?? pathname === i.href;
          return (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                scroll={false}
                className={cn(
                  "-mb-px inline-flex h-10 items-center border-b-2 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  active ? "border-foreground text-foreground" : "border-transparent text-foreground/70 hover:border-foreground/30 hover:text-foreground",
                )}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
