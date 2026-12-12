/**
 * Woher eine Anfrage kommt: Adresse und Programm, für die Bremse und das Anmeldeprotokoll.
 *
 * Adresse: nie der erste Eintrag von X-Forwarded-For, den kann jeder selbst mitschicken. Proxys hängen die echte
 * Adresse hinten an.
 *  1. Fly-Client-IP, aber nur auf Fly.io (dort setzt der Proxy den Header, erkennbar an FLY_APP_NAME). Anderswo
 *     könnte ihn ein Besucher selbst setzen.
 *  2. letzter Eintrag von X-Forwarded-For: vom nächsten Proxy angehängt (Render, Sliplane, blitz.cloud, Caddy …)
 *  3. X-Real-IP (nginx)
 *  4. sonst „lokal“ (direkter Aufruf ohne Proxy, etwa im Heimnetz)
 * Läuft quittiert ohne Proxy offen im Internet, lassen sich 2 und 3 fälschen. Das ist kein vorgesehener Betrieb.
 */
type Env = Readonly<Record<string, string | undefined>>;
const MAX_LENGTH = 64;

export function clientIp(headers: Pick<Headers, "get">, env: Env = process.env): string {
  const fly = env.FLY_APP_NAME ? headers.get("fly-client-ip")?.trim() : undefined;
  if (fly) return fly.slice(0, MAX_LENGTH);
  const forwarded = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (forwarded.length) return forwarded[forwarded.length - 1].slice(0, MAX_LENGTH);
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real.slice(0, MAX_LENGTH);
  return "lokal";
}

/** Kurze Beschreibung des Programms aus dem User-Agent, etwa „Safari auf iPhone“ oder „curl“. */
export function describeClient(userAgent: string | null | undefined): string {
  const ua = (userAgent ?? "").trim();
  if (!ua) return "unbekannt";
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : null;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\/|CriOS\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : null;
  if (browser) return os ? `${browser} auf ${os}` : browser;
  // Werkzeuge und Skripte: erstes Wort ohne Version, etwa curl, python-requests, Go-http-client
  const tool = ua.split(/[\s/]/)[0];
  return (tool || "unbekannt").slice(0, 40);
}
