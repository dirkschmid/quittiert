"use client";

import { useCallback, useRef } from "react";

/**
 * Für seitlich scrollende Reihen (Filter, Bereichsreiter auf dem Handy): blendet den Rand aus, hinter dem noch etwas
 * liegt, damit man sieht, dass es weitergeht. Der aktive Eintrag wird beim Laden in den sichtbaren Bereich geholt.
 * Gibt eine Ref-Funktion zurück; die Optik steckt in der Klasse `scroll-fade` (globals.css).
 */
export function useScrollFade<T extends HTMLElement>() {
  const cleanup = useRef<(() => void) | null>(null);
  return useCallback((el: T | null) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!el) return;
    el.classList.add("scroll-fade");
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      el.toggleAttribute("data-fade-start", el.scrollLeft > 2);
      el.toggleAttribute("data-fade-end", max - el.scrollLeft > 2);
    };
    const active = el.querySelector<HTMLElement>("[data-state=active],[data-state=on],[aria-current=page]");
    if (active && el.scrollWidth > el.clientWidth) {
      const left = active.offsetLeft - el.clientWidth / 2 + active.offsetWidth / 2;
      el.scrollLeft = Math.max(0, left);
    }
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    cleanup.current = () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);
}
