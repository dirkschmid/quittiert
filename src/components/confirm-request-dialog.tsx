"use client";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { HelpHint } from "@/components/help/help-hint";
import { Spinner } from "@/components/ui/spinner";
import type { ConfirmRequest } from "@/lib/action-result";

/** Rückfrage einer Server-Aktion (z. B. gemeldeter Zeitraum): warnt, blockiert nicht. */
export function ConfirmRequestDialog({ request, onConfirm, onCancel, pending }: { request: ConfirmRequest | null; onConfirm: () => void; onCancel: () => void; pending?: boolean }) {
  return (
    <AlertDialog open={!!request} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-1">
            {request?.title} <HelpHint id="voranmeldung-abgegeben" />
          </AlertDialogTitle>
          <AlertDialogDescription>{request?.text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Abbrechen</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
            disabled={pending}
          >
            {pending && <Spinner />} {request?.action ?? "Trotzdem speichern"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
