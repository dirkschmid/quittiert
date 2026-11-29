"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Kleine Ansichts-Vorlieben pro Browser (z. B. eingeblendete Spalten, Vorschaugröße). Server und erster Paint
 * nutzen den Standardwert; ohne erlaubten Speicher (privates Fenster) gilt der Wert nur bis zum Neuladen.
 */
const listeners = new Set<() => void>();
const memory = new Map<string, string>();

const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};

export function useStoredPreference<T extends string | boolean>(key: string, fallback: T): [T, (v: T) => void] {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null);
  const value = raw === null ? fallback : ((typeof fallback === "boolean" ? raw === "true" : raw) as T);
  const set = useCallback(
    (v: T) => {
      memory.set(key, String(v));
      try {
        localStorage.setItem(key, String(v));
      } catch {}
      listeners.forEach((l) => l());
    },
    [key],
  );
  return [value, set];
}
