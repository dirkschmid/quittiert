"use client";

import { useState } from "react";
import type { FieldErrors } from "@/lib/action-result";

/** Welche Fehler ein Feld außer dem eigenen noch betrifft, etwa Vorsteuer → Fehler am Bruttobetrag */
type Linked = Record<string, string[]>;
const affected = (keys: string[], linked: Linked) => [...keys, ...keys.flatMap((k) => linked[k] ?? [])];

const without = (errors: FieldErrors, keys: string[]): FieldErrors => {
  const next = { ...errors };
  for (const k of keys) delete next[k];
  return next;
};

/**
 * Fehler je Feld für Formulare mit eigenem Zustand. Ändert sich ein Feld, verschwindet sein Hinweis sofort: Ein rotes
 * „erforderlich“ an einem ausgefüllten Feld ist falsch. Geprüft wird wieder beim Speichern.
 */
export function useFieldErrors(draft: object, linked: Linked = {}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [seen, setSeen] = useState(draft);
  const now = draft as Record<string, unknown>;
  const before = seen as Record<string, unknown>;
  const changed = Object.keys({ ...before, ...now }).filter((k) => !Object.is(now[k], before[k]));
  if (changed.length) {
    setSeen(draft);
    const settled = affected(changed, linked);
    if (settled.some((k) => errors[k])) setErrors(without(errors, settled));
  }
  return [errors, setErrors] as const;
}

/** Dasselbe für Formulare ohne eigenen Zustand (FormData): als `onChange` am `<form>` */
export const clearFieldError = (setErrors: React.Dispatch<React.SetStateAction<FieldErrors>>, linked: Linked = {}) => (e: React.FormEvent) => {
  const name = (e.target as HTMLInputElement).name;
  if (!name) return;
  const settled = affected([name], linked);
  setErrors((errors) => (settled.some((k) => errors[k]) ? without(errors, settled) : errors));
};
