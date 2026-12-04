/**
 * Dateien im Vollbild-Modus (App vom Homescreen, `display: standalone`). Dort fehlen Adressleiste und Zurück-Geste:
 * Öffnet ein Link eine PDF im App-Fenster, kommt man auf dem iPhone nicht mehr zurück, auch mit target="_blank".
 * Deshalb zeigt quittiert Dateien dort in einer eigenen Ansicht mit „Schließen“ und „Teilen“. Rein und testbar.
 */

/** Läuft die App vom Homescreen? */
export function isStandalone(win: Pick<Window, "matchMedia" | "navigator">): boolean {
  return win.matchMedia?.("(display-mode: standalone)").matches || (win.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** PDFs, die sich mit `?inline` anzeigen statt herunterladen lassen */
const INLINE_PDF = [/^\/api\/dokumente\/[^/]+\/pdf$/, /^\/api\/dokumente\/[^/]+\/mahnungen\/[^/]+$/];

/**
 * Adresse der Datei hinter einem Link, oder null, wenn der Link normal bleiben soll (andere Seite der App, fremde
 * Adresse). Dateien der App liegen unter /api/; PDFs mit `?inline`, damit der Server sie nicht als Anhang schickt.
 */
export function standaloneFileUrl(href: string, origin: string): string | null {
  let url: URL;
  try {
    url = new URL(href, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin || !url.pathname.startsWith("/api/")) return null;
  if (INLINE_PDF.some((re) => re.test(url.pathname)) && !url.searchParams.has("inline")) url.searchParams.set("inline", "");
  return url.href.replace(/inline=(&|$)/, "inline$1");
}

/** Dateiname aus Content-Disposition (filename*=UTF-8''… vor filename="…"). */
export function fileNameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const star = header.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      /* weiter mit filename= */
    }
  }
  const plain = header.match(/filename\s*=\s*"?([^";]+)"?/i);
  return plain?.[1]?.trim() || fallback;
}
