"use client";

import { useTransition } from "react";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { undoBankImport } from "./profile-actions";

/** Import zurücknehmen, z. B. wenn ein Format falsch gelesen wurde. Geht nur, solange nichts daraus zugeordnet ist. */
export function UndoImportButton({ importId, fileName, count }: { importId: string; fileName: string; count: number }) {
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      const r = await undoBankImport(importId);
      if (r.ok) toast.success(r.message);
      else toast.error("Nicht zurückgenommen", { description: r.message });
    });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" disabled={pending}>
          {pending ? <Spinner /> : <Undo2 />} Zurücknehmen
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Import zurücknehmen?</AlertDialogTitle>
          <AlertDialogDescription>
            Die {count} {count === 1 ? "Umsatz" : "Umsätze"} aus „{fileName}“ verschwinden aus dem Bankabgleich. Das geht nur, solange keiner davon zugeordnet oder ignoriert ist. Danach kannst du die Datei neu importieren.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction onClick={run}>Zurücknehmen</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
