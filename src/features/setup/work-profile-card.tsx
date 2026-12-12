"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { saveWorkProfile } from "./wizard-actions";
import { WorkProfileFields, type WorkProfile } from "./work-profile-fields";

/**
 * Bestehende Installationen (vor dem Einrichtungsassistenten) bekommen die Frage nach der Arbeitsweise einmal im
 * Dashboard statt eines Zwangs (Entscheidung E5). „Speichern“ übernimmt auch unveränderte Schalter.
 */
export function WorkProfileCard({ initial }: { initial: WorkProfile }) {
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const res = await saveWorkProfile(fd);
      if (res.ok) toast.success("Gespeichert", { description: "Ändern kannst du das jederzeit in den Einstellungen." });
      else toast.error(res.message);
    });
  };
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Wie arbeitest du?</CardTitle>
        <CardDescription>quittiert zeigt nur, was du brauchst. Was du ausschaltest, verschwindet aus Menü und Seiten; deine Daten bleiben erhalten.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-4">
          <WorkProfileFields value={value} onChange={setValue} idPrefix="dash" />
          <div className="flex justify-end">
            <Button type="submit" variant="outline" disabled={pending}>
              {pending && <Spinner />} Speichern
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
