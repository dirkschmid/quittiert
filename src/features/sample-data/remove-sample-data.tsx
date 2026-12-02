"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { removeSampleDataAction } from "./actions";

export function RemoveSampleData() {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const remove = () =>
    start(async () => {
      const res = await removeSampleDataAction();
      setOpen(false);
      if (!res.ok) return void toast.error(res.message);
      toast.success(res.message);
      router.push("/?willkommen=1");
    });
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="font-medium whitespace-nowrap underline underline-offset-2">
        Beispieldaten entfernen
      </button>
      <AlertDialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Beispieldaten entfernen?</AlertDialogTitle>
            <AlertDialogDescription>
              Alle Rechnungen, Angebote, Belege, Kunden, Zeiten und die Firmendaten werden gelöscht, auch was du selbst dazu eingetragen hast. Dein Passwort und die Einstellungen
              der Sicherung bleiben. Danach startest du mit einer leeren Buchhaltung.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                remove();
              }}
            >
              {pending && <Spinner />} Entfernen und leer starten
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
