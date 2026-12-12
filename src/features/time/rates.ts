/**
 * Stundensatz-Ermittlung: manuell > Abschnitt im Angebot > Projekt > Leistung (nur bei Stundenleistung) > Firmen-Standard.
 * Das Angebot geht vor, weil es mit dem Kunden vereinbart ist.
 */
export function resolveRate(opts: {
  manual?: number | null;
  section?: { rate: number | null } | null;
  project?: { hourlyRate: number | null } | null;
  service?: { defaultRate: number; unit: string } | null;
  fallback: number;
}): number {
  if (opts.manual != null && Number.isFinite(opts.manual)) return opts.manual;
  if (opts.section?.rate != null) return opts.section.rate;
  if (opts.project?.hourlyRate != null) return opts.project.hourlyRate;
  if (opts.service && opts.service.unit === "HUR") return opts.service.defaultRate;
  return opts.fallback;
}
