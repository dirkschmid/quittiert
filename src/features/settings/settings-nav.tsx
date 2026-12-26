"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { leavePage } from "@/components/unsaved-changes";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/einstellungen", label: "Unternehmen", description: "Wer du bist und wohin deine Kunden überweisen. Steht so auf jeder Rechnung." },
  { href: "/einstellungen/steuern", label: "Steuern", description: "Mit oder ohne Umsatzsteuer, und wie viel du für die Steuer zurücklegst." },
  { href: "/einstellungen/dokumente", label: "Dokumente & Nummern", description: "Womit neue Angebote und Rechnungen starten und wie sie nummeriert sind." },
  { href: "/einstellungen/arbeitsweise", label: "Wie du arbeitest", description: "Welche Bereiche du brauchst und wie du deine Zeit abrechnest." },
  { href: "/vorlagen", label: "Layouts", description: "So sehen deine Angebote und Rechnungen aus." },
  { href: "/einstellungen/leistungen", label: "Leistungskatalog", description: "Was du immer wieder anbietest, mit Preis und Einheit." },
  { href: "/einstellungen/textbausteine", label: "Textbausteine", description: "Sätze, die du in Angeboten und Rechnungen immer wieder brauchst." },
  { href: "/einstellungen/kalender", label: "Kalender", description: "Fristen und Fälligkeiten in deinem eigenen Kalender." },
  { href: "/einstellungen/bankprofile", label: "Bankprofile", description: "Kontoauszüge, deren Spalten du quittiert einmal erklärt hast." },
  { href: "/einstellungen/ki-assistenten", label: "KI-Assistenten", description: "Angebote und Rechnungen von einem Assistenten vorbereiten lassen." },
  { href: "/einstellungen/system", label: "Datensicherung & System", description: "Deine Daten sichern und sehen, ob alles läuft." },
];

/** Seitenkopf der Einstellungen: heißt wie der gewählte Bereich, damit man auch nach dem Scrollen im Menü weiß, wo man ist. */
export function SettingsHeader() {
  const pathname = usePathname();
  const current = ITEMS.find((i) => i.href === pathname) ?? ITEMS[0];
  return <PageHeader title={current.label} description={current.description} slot="einstellungen" />;
}

/**
 * Bereiche der Einstellungen. Desktop: Seitenmenü links (so viele Bereiche passen nicht als Reiter in eine Zeile).
 * Handy: eine Auswahl „Bereich“, die die Auswahlliste des Telefons öffnet. Beides ist Navigation, kein Filter.
 * Mit offenen Änderungen fragt der Wechsel nach, damit nichts still verloren geht.
 */
export function SettingsNav() {
  const pathname = usePathname();
  const router = useRouter();
  const current = ITEMS.find((i) => i.href === pathname)?.href ?? ITEMS[0].href;
  return (
    <>
      <div className="mb-6 grid gap-1.5 lg:hidden">
        <label htmlFor="settings-section" className="text-xs font-medium text-muted-foreground">
          Bereich der Einstellungen
        </label>
        <div className="relative">
        <select
          id="settings-section"
          value={current}
          onChange={(e) => {
            const href = e.target.value;
            leavePage(() => router.push(href));
          }}
          className="h-11 w-full appearance-none rounded-lg border border-input bg-card pr-10 pl-3 text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {ITEMS.map((i) => (
            <option key={i.href} value={i.href}>
              {i.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        </div>
      </div>
      <nav aria-label="Bereiche der Einstellungen" className="hidden lg:sticky lg:top-24 lg:block">
        <ul className="space-y-0.5">
          {ITEMS.map((i) => {
            const active = i.href === current;
            return (
              <li key={i.href}>
                <Link
                  href={i.href}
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
