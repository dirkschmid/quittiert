/** Ein Ziel für die Sicherung nach Zeitplan: Ordner, SFTP, WebDAV oder S3-Speicher */
export type CheckResult = { ok: true; note?: string; hostKey?: string; sameDisk?: boolean } | { ok: false; error: string };

export interface BackupTarget {
  /** kurz für Meldungen, ohne Zugangsdaten, z. B. „sftp://u123.your-storagebox.de/quittiert“ */
  readonly label: string;
  /** erreichbar, anmelden möglich, schreiben erlaubt? Legt den Zielordner bei Bedarf an. */
  check(): Promise<CheckResult>;
  /** lädt eine fertige Datei hoch; erst vollständig, dann unter `name` sichtbar */
  put(localFile: string, name: string, size: number): Promise<void>;
  /** Dateinamen im Ziel (nur die oberste Ebene) */
  list(): Promise<string[]>;
  remove(name: string): Promise<void>;
}

/** Fehlermeldung ohne Stacktrace und ohne Zugangsdaten */
export function failure(e: unknown, fallback = "Unbekannter Fehler"): string {
  const msg = e instanceof Error ? e.message : String(e ?? "");
  return (msg || fallback).replace(/\/\/[^/@\s]+@/g, "//").slice(0, 300);
}
