"use client";

/**
 * Ereignisse für die Nutzungsstatistik der Demo (siehe demo-analytics.ts). Ohne geladenes Umami-Skript, also überall
 * außer in der Demo mit gesetzter Kennung, tut `trackDemo` nichts. Nur feste Namen und grobe Angaben, nie Inhalte,
 * Beträge oder Namen.
 */
export type DemoEvent =
  | "suche-geoeffnet"
  | "kuerzel-liste-geoeffnet"
  | "stoppuhr-gestartet"
  | "beleg-hochgeladen"
  | "bankimport"
  | "rechnung-festgeschrieben"
  | "angebot-festgeschrieben"
  | "angebot-zu-rechnung"
  | "texte-sprache-en"
  | "ausstieg-link";

declare global {
  interface Window {
    umami?: {
      track: (name: string, data?: Record<string, string | number>) => void;
    };
  }
}

export function trackDemo(name: DemoEvent, data?: Record<string, string | number>) {
  try {
    window.umami?.track(name, data);
  } catch {
    // Statistik darf nie etwas kaputt machen
  }
}

/** Ziel eines Klicks auf einen Link in eine andere Domain: nur der Host, sonst null (interne Links, mailto, Anker). */
export function externalHost(href: string | null, origin: string): string | null {
  if (!href) return null;
  try {
    const u = new URL(href, origin);
    if (!/^https?:$/.test(u.protocol) || u.origin === origin) return null;
    return u.host;
  } catch {
    return null;
  }
}
