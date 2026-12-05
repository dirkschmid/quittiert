"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type TitleNavItem = { href: string; label: string };

/** Titel als Umschalter: die aktuelle Seite ist die Überschrift, die verwandten stehen gleich groß und grau daneben. */
export function TitleNav({ items, label, className }: { items: TitleNavItem[]; label: string; className: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 sm:gap-x-6">
      {items.map((i) =>
        pathname === i.href ? (
          <h1 key={i.href} className={className} aria-current="page">
            {i.label}
          </h1>
        ) : (
          <Link key={i.href} href={i.href} className={cn(className, "text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:underline")}>
            {i.label}
          </Link>
        ),
      )}
    </nav>
  );
}
