/**
 * Gibt es eine neuere Version? Einmal am Tag fragt der Server bei GitHub nach dem neuesten Release (nur die
 * Versionsnummer, keine Daten aus der App). Abschaltbar mit UPDATE_CHECK=off, in der Entwicklung immer aus.
 * Reine Hilfsfunktionen hier, der Abruf in update-check-server.ts.
 */

/** „0.65.0“ gegen „0.64.2“: positiv, wenn a neuer ist. Vorabversionen (‑rc …) zählen nicht. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => v.replace(/^v/, "").split("-")[0].split(".").map((n) => Number.parseInt(n, 10) || 0);
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

/** github.com/<besitzer>/<repo> aus der Quellcode-Adresse; andere Hoster: null (dann keine Prüfung) */
export function githubRepo(url: string): { owner: string; repo: string } | null {
  const m = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/.exec(url.trim());
  return m ? { owner: m[1], repo: m[2] } : null;
}
