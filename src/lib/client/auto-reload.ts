const KEY = "quittiert-neu-geladen";
/** So lange gilt ein automatischer Versuch: Danach darf dieselbe Seite wieder einmal von selbst neu laden */
const WINDOW_MS = 60_000;

/**
 * Darf die Fehlerseite von selbst neu laden? Einmal je Seite und Minute, sonst entstünde bei einem dauerhaften Fehler
 * eine Endlosschleife. Ohne sessionStorage (gesperrt) nie, weil sich der Versuch nicht merken lässt.
 */
export function claimAutoReload(path: string, now = Date.now(), storage: () => Pick<Storage, "getItem" | "setItem"> = () => window.sessionStorage): boolean {
  try {
    const s = storage();
    const last = JSON.parse(s.getItem(KEY) ?? "null") as { path?: string; at?: number } | null;
    if (last?.path === path && typeof last.at === "number" && now - last.at < WINDOW_MS) return false;
    s.setItem(KEY, JSON.stringify({ path, at: now }));
    return true;
  } catch {
    return false;
  }
}

/** Kennung eines Serverfehlers (steht so auch im Server-Protokoll) */
export function errorDigest(error: unknown): string | null {
  const digest = error && typeof error === "object" && "digest" in error ? error.digest : null;
  return typeof digest === "string" && digest ? digest : null;
}
