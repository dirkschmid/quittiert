import "server-only";

/**
 * Sichern und Zurückspielen schließen sich aus: Eine Sicherung liest ihre Dateien erst beim Herunterladen und enthielte
 * sonst die alte Datenbank mit den neuen Belegen. Am Prozess gemerkt, weil Next.js Seiten und Routen getrennt bündelt.
 */
const g = globalThis as { __quittiertBackups?: number; __quittiertSwap?: boolean };

export const backupsRunning = () => (g.__quittiertBackups ?? 0) > 0;
export const blockBackups = (on: boolean) => void (g.__quittiertSwap = on);

/** Vor dem Sichern aufrufen, das Ergebnis danach (genau einmal wirksam) */
export function startBackup(): () => void {
  if (g.__quittiertSwap) throw new Error("Gerade wird eine Sicherung zurückgespielt. Versuch es gleich noch einmal.");
  g.__quittiertBackups = (g.__quittiertBackups ?? 0) + 1;
  let open = true;
  return () => {
    if (open) g.__quittiertBackups = (g.__quittiertBackups ?? 1) - 1;
    open = false;
  };
}
