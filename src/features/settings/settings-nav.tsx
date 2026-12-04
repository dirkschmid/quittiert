"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/einstellungen", label: "Unternehmen" },
  { href: "/einstellungen/leistungen", label: "Leistungskatalog" },
  { href: "/einstellungen/textbausteine", label: "Textbausteine" },
  { href: "/einstellungen/kalender", label: "Kalender" },
  { href: "/einstellungen/bankprofile", label: "Bankprofile" },
  { href: "/einstellungen/ki-assistenten", label: "KI-Assistenten" },
  { href: "/einstellungen/system", label: "Datensicherung & System" },
];

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto border-b [scrollbar-width:none]">
      {ITEMS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={cn(
            "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
            pathname === i.href ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
