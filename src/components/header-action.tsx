"use client";

import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Hauptaktion einer Liste im Seitenkopf, obwohl der Knopf erst mit den Daten der Liste fertig ist: `<PageHeader slot="kunden">`
 * hält den Platz frei, `<HeaderAction slot="kunden">` setzt den Knopf dort ein. So sitzt „Kunde anlegen“ an derselben
 * Stelle wie „Rechnung schreiben“ (DESIGN_PRINCIPLES §1a). Am Handy steht die Aktion zuoberst in der Liste.
 */
export function HeaderAction({ slot, children }: { slot: string; children: React.ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    // Verlassene Seiten bleiben versteckt im Dokument (cacheComponents): nur der Platz im sichtbaren Kopf zählt
    const slots = [...document.querySelectorAll<HTMLElement>(`[data-header-slot="${slot}"]`)];
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTarget(slots.find((s) => s.parentElement?.checkVisibility()) ?? null);
    return () => setTarget(null);
  }, [slot]);
  return target ? createPortal(children, target) : null;
}
