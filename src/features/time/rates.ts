/** Stundensatz-Ermittlung: manuell > Projekt > Leistung (nur bei Stundenleistung) > Firmen-Standard. */
export function resolveRate(opts: {
  manual?: number | null;
  project?: { hourlyRate: number | null } | null;
  service?: { defaultRate: number; unit: string } | null;
  fallback: number;
}): number {
  if (opts.manual != null && Number.isFinite(opts.manual)) return opts.manual;
  if (opts.project?.hourlyRate != null) return opts.project.hourlyRate;
  if (opts.service && opts.service.unit === "HUR") return opts.service.defaultRate;
  return opts.fallback;
}
