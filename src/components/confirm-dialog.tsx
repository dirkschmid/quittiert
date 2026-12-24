"use client";

import { useRef } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export type Confirm = { title: string; text: string; action: string; destructive?: boolean; run: () => void };

/** Rückfrage vor Unwiderruflichem (DESIGN_PRINCIPLES §1a). Titel und Knopf nennen die Handlung, nie „OK“. */
export function ConfirmDialog({ confirm, onClose }: { confirm: Confirm | null; onClose: () => void }) {
  // Ohne eigenen Auslöser wüsste der Dialog nicht, wohin der Fokus zurück soll: den Knopf merken, bei Menüs deren Knopf
  const origin = useRef<HTMLElement | null>(null);
  return (
    <AlertDialog open={!!confirm} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent
        onOpenAutoFocus={() => {
          const el = document.activeElement as HTMLElement | null;
          const trigger = el?.closest('[role="menu"]')?.getAttribute("aria-labelledby");
          origin.current = trigger ? document.getElementById(trigger) : el;
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (origin.current?.isConnected) origin.current.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
          <AlertDialogDescription>{confirm?.text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction variant={confirm?.destructive ? "destructive" : "default"} onClick={() => confirm?.run()}>
            {confirm?.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
