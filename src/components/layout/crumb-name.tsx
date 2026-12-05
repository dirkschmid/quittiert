"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Sprechender Name für die letzte Brotkrume einer Detailseite („Nordlicht Medien“ statt „Kunde“). Die Seite setzt ihn mit
 * <CrumbName>, die Brotkrumen lesen ihn nur, solange der Pfad passt; beim Verlassen fällt er wieder weg.
 */
let current: { path: string; label: string } | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function CrumbName({ label }: { label: string }) {
  const path = usePathname();
  useEffect(() => {
    current = { path, label };
    emit();
    return () => {
      if (current?.path === path) {
        current = null;
        emit();
      }
    };
  }, [path, label]);
  return null;
}

export function useCrumbName(pathname: string): string | null {
  const value = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
  return value && value.path === pathname ? value.label : null;
}
