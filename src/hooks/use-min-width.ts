import { useSyncExternalStore } from "react";

/** Ab dieser Fensterbreite wahr. Auf dem Server und beim ersten Zeichnen falsch: Was daran hängt, lädt am Handy gar nicht erst. */
export function useMinWidth(px: number) {
  const query = `(min-width: ${px}px)`;
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
