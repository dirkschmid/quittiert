"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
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
import { Button } from "@/components/ui/button";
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
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Trash2 /> Beispieldaten entfernen
      </Button>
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
