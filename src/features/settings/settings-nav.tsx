"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { discardUnsaved, hasUnsaved } from "./unsaved";

const ITEMS = [
  { href: "/einstellungen", label: "Unternehmen" },
  { href: "/einstellungen/steuern", label: "Steuern" },
  { href: "/einstellungen/dokumente", label: "Dokumente & Nummern" },
  { href: "/einstellungen/arbeitsweise", label: "Wie du arbeitest" },
  { href: "/vorlagen", label: "Layouts" },
  { href: "/einstellungen/leistungen", label: "Leistungskatalog" },
  { href: "/einstellungen/textbausteine", label: "Textbausteine" },
  { href: "/einstellungen/kalender", label: "Kalender" },
  { href: "/einstellungen/bankprofile", label: "Bankprofile" },
  { href: "/einstellungen/ki-assistenten", label: "KI-Assistenten" },
  { href: "/einstellungen/system", label: "Datensicherung & System" },
];

/**
 * Bereiche der Einstellungen. Desktop: Seitenmenü links (so viele Bereiche passen nicht als Reiter in eine Zeile).
 * Handy: eine Auswahl „Bereich“, die die Auswahlliste des Telefons öffnet. Beides ist Navigation, kein Filter.
 * Mit offenen Änderungen fragt der Wechsel nach, damit nichts still verloren geht.
 */
export function SettingsNav() {
  const pathname = usePathname();
  const router = useRouter();
  const current = ITEMS.find((i) => i.href === pathname)?.href ?? ITEMS[0].href;
  const [target, setTarget] = useState<string | null>(null);
  const go = (href: string) => (hasUnsaved() && href !== current ? setTarget(href) : router.push(href));
  return (
    <>
      <AlertDialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Änderungen verwerfen?</AlertDialogTitle>
            <AlertDialogDescription>Auf dieser Seite ist etwas noch nicht gespeichert. Beim Wechsel geht es verloren.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hier bleiben</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                discardUnsaved();
                if (target) router.push(target);
              }}
            >
              Verwerfen und wechseln
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <div className="mb-6 grid gap-1.5 lg:hidden">
        <label htmlFor="settings-section" className="text-xs font-medium text-muted-foreground">
          Bereich
        </label>
        <select
          id="settings-section"
          value={current}
          onChange={(e) => go(e.target.value)}
          className="h-11 w-full rounded-lg border border-input bg-card px-3 text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {ITEMS.map((i) => (
            <option key={i.href} value={i.href}>
              {i.label}
            </option>
          ))}
        </select>
      </div>
      <nav aria-label="Bereiche der Einstellungen" className="hidden lg:sticky lg:top-24 lg:block">
        <ul className="space-y-0.5">
          {ITEMS.map((i) => {
            const active = i.href === current;
            return (
              <li key={i.href}>
                <Link
                  href={i.href}
                  onClick={(e) => {
                    // Neuer Tab (Strg/Cmd) verliert nichts
                    if (!hasUnsaved() || active || e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    setTarget(i.href);
                  }}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "block rounded-full px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "bg-secondary font-medium text-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                  )}
                >
                  {i.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

/** Rahmen für alle Bereiche der Einstellungen (auch Vorlagen): Menü links, Inhalt rechts. */
export function SettingsFrame({ nav, children }: { nav: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-10">
      <div>{nav}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
