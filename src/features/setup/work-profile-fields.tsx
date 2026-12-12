"use client";

import { Switch } from "@/components/ui/switch";

export type WorkProfile = { usesTime: boolean; usesProjects: boolean; usesTrips: boolean; usesRecurring: boolean };

/** Die vier Fragen zur Arbeitsweise: was sie einblenden, steht in einem Satz darunter. */
export const WORK_QUESTIONS: { key: keyof WorkProfile; label: string; shows: string }[] = [
  { key: "usesTime", label: "Ich rechne nach Stunden ab", shows: "Zeiterfassung und Stoppuhr" },
  { key: "usesProjects", label: "Ich arbeite in Projekten mit Budget", shows: "Projekte, Budget und Stand für den Kunden" },
  { key: "usesTrips", label: "Ich fahre mit dem eigenen Auto zu Kunden", shows: "Fahrten mit Kilometerpauschale" },
  { key: "usesRecurring", label: "Ich stelle regelmäßig gleiche Rechnungen", shows: "Abos, etwa für Wartung oder Betreuung" },
];

/**
 * Arbeitsweise als vier Schalter (Einrichtung, Einstellungen, Dashboard). Schreibt für Formulare je eingeschaltetem
 * Schalter ein verstecktes Feld (`usesTime=on` …), wie die übrigen Schalter der Einstellungen.
 */
export function WorkProfileFields({ value, onChange, idPrefix = "wp" }: { value: WorkProfile; onChange: (next: WorkProfile) => void; idPrefix?: string }) {
  return (
    <ul className="divide-y rounded-lg border">
      {WORK_QUESTIONS.map((q) => (
        <li key={q.key} className="flex items-start justify-between gap-4 px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <label htmlFor={`${idPrefix}-${q.key}`} className="block text-sm font-medium">
              {q.label}
            </label>
            <p className="text-sm text-muted-foreground">{q.shows}</p>
          </div>
          {value[q.key] && <input type="hidden" name={q.key} value="on" />}
          <Switch id={`${idPrefix}-${q.key}`} checked={value[q.key]} onCheckedChange={(v) => onChange({ ...value, [q.key]: v })} />
        </li>
      ))}
    </ul>
  );
}
