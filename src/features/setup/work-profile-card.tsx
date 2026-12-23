"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { saveWorkProfile } from "./wizard-actions";
import { WorkProfileFields, type WorkProfile } from "./work-profile-fields";

/**
 * Bestehende Installationen (vor dem Einrichtungsassistenten) bekommen die Frage nach der Arbeitsweise einmal im
 * Dashboard statt eines Zwangs (Entscheidung E5): eine Zeile, „Auswählen“ klappt die Schalter auf, „Alles behalten“
 * übernimmt den jetzigen Stand. Beides beantwortet die Frage, die Karte kommt nicht wieder.
 */
export function WorkProfileCard({ initial }: { initial: WorkProfile }) {
  const [value, setValue] = useState(initial);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  // „Auswählen“ verschwindet beim Aufklappen: Fokus auf den ersten Schalter
  useEffect(() => {
    if (open) formRef.current?.querySelector<HTMLElement>("[role=switch]")?.focus();
  }, [open]);
  const save = (profile: WorkProfile) =>
    start(async () => {
      const fd = new FormData();
      for (const [key, on] of Object.entries(profile)) if (on) fd.set(key, "on");
      const res = await saveWorkProfile(fd);
      if (res.ok) toast.success("Gespeichert", { description: "Ändern kannst du das jederzeit in den Einstellungen." });
      else toast.error(res.message);
    });
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="space-y-4 px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="min-w-0 text-sm">Brauchst du alle Bereiche? Zeiten, Projekte, Fahrten und Abos lassen sich ausblenden.</p>
          {!open && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => setOpen(true)}>
                Auswählen
              </Button>
              <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => save(initial)}>
                {pending && <Spinner />} Alles behalten
              </Button>
            </div>
          )}
        </div>
        {open && (
          <form
            ref={formRef}
            onSubmit={(e) => {
              e.preventDefault();
              save(value);
            }}
            className="space-y-4"
          >
            <WorkProfileFields value={value} onChange={setValue} idPrefix="dash" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Deine Daten bleiben erhalten.</p>
              <Button type="submit" variant="outline" disabled={pending}>
                {pending && <Spinner />} Speichern
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
