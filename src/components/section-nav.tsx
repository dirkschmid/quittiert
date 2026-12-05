"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type SectionNavItem = { href: string; label: string };

/**
 * Unterreiter mit Unterstrich unter dem Seitenkopf: verbindet eng verwandte Seiten, die keinen eigenen Menüpunkt haben
 * (Einstellungen und ihre Bereiche, Belege und Fahrten). Echte Links, damit Zurück und neuer Tab funktionieren.
 */
export function SectionNav({ items, label }: { items: SectionNavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="mb-6 flex gap-1 overflow-x-auto border-b [scrollbar-width:none]">
      {items.map((i) => {
        const active = pathname === i.href;
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Belege und Fahrten gehören zusammen: Fahrten erzeugen Eigenbelege. */
export const RECEIPT_SECTIONS: SectionNavItem[] = [
  { href: "/belege", label: "Belege" },
  { href: "/fahrten", label: "Fahrten" },
];
