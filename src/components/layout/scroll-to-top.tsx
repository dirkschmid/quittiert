"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Jede neu aufgerufene Seite beginnt ganz oben. Next lässt sie stehen, solange der Anfang des gewechselten Teils noch im
 * Bild ist, und rechnet die haftende Kopfzeile nicht ein: Nach wenig Scrollen lag der Titel dahinter, in den
 * Einstellungen (Titel im gemeinsamen Rahmen) auch nach mehr. Zurück/Vor und Sprungmarken behalten ihre Position.
 */
export function ScrollToTop() {
  const pathname = usePathname();
  const last = useRef(pathname);
  const history = useRef(false);

  useLayoutEffect(() => {
    const onPop = () => {
      history.current = true;
    };
    // Eine neue Eingabe beginnt einen neuen Wechsel. Zurück auf derselben Seite (offene Auswahl) darf nicht nachwirken
    const onInput = () => {
      history.current = false;
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("click", onInput, true);
    window.addEventListener("keydown", onInput, true);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("click", onInput, true);
      window.removeEventListener("keydown", onInput, true);
    };
  }, []);

  useLayoutEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    if (!history.current && !window.location.hash) window.scrollTo(0, 0);
    history.current = false;
  }, [pathname]);

  return null;
}
