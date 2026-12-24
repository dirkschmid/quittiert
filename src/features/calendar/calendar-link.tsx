"use client";

import { useState, useTransition } from "react";
import { CalendarPlus, Check, Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { renewCalendarLink } from "./actions";

/** Abo-Link mit Kopieren, „Im Kalender öffnen“ (webcal) und „Neuen Link erzeugen“. */
export function CalendarLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const webcal = url.replace(/^https?:\/\//, "webcal://");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success("Link kopiert", { description: "Jetzt in deinem Kalender als Abonnement einfügen." });
    } catch {
      toast.error("Kopieren nicht möglich", { description: "Bitte den Link markieren und mit ⌘C kopieren." });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex min-w-0 items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
        <code className="min-w-0 flex-1 truncate text-xs" title={url}>
          {url}
        </code>
        <Button variant="ghost" size="icon-sm" onClick={copy} aria-label="Link kopieren">
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <a href={webcal}>
            <CalendarPlus /> Im Kalender abonnieren
          </a>
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" disabled={pending}>
              <RefreshCw /> Neuen Link erzeugen
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Neuen Link erzeugen?</AlertDialogTitle>
              <AlertDialogDescription>
                Der bisherige Link funktioniert danach nicht mehr. Kalender, die ihn abonniert haben, bekommen keine Termine mehr; dort abonnierst du den neuen Link noch einmal.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction
                onClick={() =>
                  start(async () => {
                    await renewCalendarLink();
                    toast.success("Neuer Link erzeugt", { description: "Der alte funktioniert nicht mehr." });
                  })
                }
              >
                Neuen Link erzeugen
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
