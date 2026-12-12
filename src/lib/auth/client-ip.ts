/**
 * Adresse, von der eine Anfrage wirklich kommt. Nie der erste Eintrag von X-Forwarded-For: den kann jeder selbst
 * mitschicken und damit die Bremse gegen Durchprobieren umgehen. Proxys hängen die echte Adresse hinten an.
 *
 *  1. Fly-Client-IP: setzt der Proxy von Fly.io, Besucher können es nicht überschreiben
 *  2. letzter Eintrag von X-Forwarded-For: vom nächsten Proxy angehängt (Render, Sliplane, Caddy, Traefik …)
 *  3. X-Real-IP (nginx)
 *  4. sonst „lokal“ (direkter Aufruf ohne Proxy, etwa im Heimnetz)
 */
export function clientIp(h: Pick<Headers, "get">): string {
  const fly = h.get("fly-client-ip")?.trim();
  if (fly) return fly.slice(0, 64);
  const forwarded = (h.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (forwarded.length) return forwarded[forwarded.length - 1].slice(0, 64);
  const real = h.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 64);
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
