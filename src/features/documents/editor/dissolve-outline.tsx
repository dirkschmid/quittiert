"use client";

import { List } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { DocumentStructure } from "../structure";
import type { DraftItem } from "../types";

/** Zurück zur einfachen Positionsliste: Teile und Abschnitte weg, Positionen bleiben (Konditionen usw. auch) */
export const dissolved = (structure: DocumentStructure, items: DraftItem[]): [DocumentStructure, DraftItem[]] => [{ ...structure, parts: [] }, items.map((it) => ({ ...it, section: "" }))];

/** „Gliederung auflösen“ mit Rückfrage, in beiden Editoren gleich */
export function DissolveOutline({ hasExtras, onDissolve }: { /** Gibt es Optionen oder laufende Kosten? */ hasExtras: boolean; onDissolve: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <List /> Gliederung auflösen
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Gliederung auflösen?</AlertDialogTitle>
          <AlertDialogDescription>
            Das Angebot wird wieder eine einfache Liste von Positionen. Alle Positionen bleiben erhalten; Titel, Beschreibungen und Ergebnisse der Teile und Abschnitte entfallen.
            {hasExtras && " Positionen aus Optionen und laufenden Kosten bleiben als Richtwerte stehen und zählen nicht zur Angebotssumme."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction onClick={onDissolve}>Gliederung auflösen</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
