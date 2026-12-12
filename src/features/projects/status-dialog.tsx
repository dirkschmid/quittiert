"use client";

import { useState } from "react";
import { Copy, FileDown, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { todayInput } from "@/lib/dates";
import type { ProjectQuote } from "./project-quotes";
import { buildStatusReport, statusText } from "./status-report";

/**
 * „Stand für den Kunden“: Vorschau als Text zum Kopieren in eine Mail, dazu das PDF (Hauptaktion). Keine Rechnung,
 * kein Dokument mit Nummer.
 */
export function StatusDialog({ projectId, project, customer, quotes }: { projectId: string; project: string; customer: string; quotes: ProjectQuote[] }) {
  const [open, setOpen] = useState(false);
  const text = statusText(buildStatusReport({ project, customer, date: todayInput(), quotes }));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Text kopiert", { description: "Zum Einfügen in deine Mail an den Kunden." });
    } catch {
      toast.error("Kopieren ging nicht", { description: "Markiere den Text und kopiere ihn von Hand." });
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Send /> Stand für den Kunden
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90svh] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Stand für den Kunden</DialogTitle>
          <DialogDescription>Angeboten, erfasst und was noch offen ist, je Abschnitt. Als Text für deine Mail oder als PDF zum Anhängen.</DialogDescription>
        </DialogHeader>
        <pre className="min-h-0 flex-1 overflow-auto rounded-lg border bg-muted/40 p-3 font-sans text-sm whitespace-pre-wrap" aria-label="Vorschau des Projektstands" tabIndex={0}>
          {text}
        </pre>
        <DialogFooter>
          <Button variant="outline" onClick={copy}>
            <Copy /> Text kopieren
          </Button>
          <Button asChild>
            <a href={`/api/projekte/${projectId}/stand`}>
              <FileDown /> PDF herunterladen
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
