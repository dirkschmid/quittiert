"use client";

import { useState, useTransition } from "react";
import { Replace } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { StatusBadge, type DocumentStatusKey } from "@/components/status-badge";
import { formatCurrency, formatDate } from "@/lib/format";
import { linkQuoteRevision } from "./revision-actions";
import type { QuoteRevisionInfo } from "./revision-queries";

/**
 * Nachträglich verknüpfen: Ein älteres Angebot gilt als ersetzt durch ein späteres an denselben Kunden. Zur Auswahl
 * stehen nur Angebote, die als neue Fassung in Frage kommen (gleicher Kunde, gleich alt oder neuer, festgeschrieben).
 */
export function ReplaceDialog({
  open,
  onOpenChange,
  documentId,
  number,
  candidates,
  onCreateRevision,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  number: string;
  candidates: QuoteRevisionInfo["candidates"];
  onCreateRevision: () => void;
}) {
  const [picked, setChoice] = useState("");
  // Nur eine passende Fassung: gleich ausgewählt
  const choice = picked || (candidates.length === 1 ? candidates[0].id : "");
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const res = await linkQuoteRevision(documentId, choice);
      if (res.ok) {
        toast.success(res.message, { description: "Die Annahmequote zählt jetzt nur noch die neue Fassung." });
        setChoice("");
        onOpenChange(false);
      } else toast.error(res.message);
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setChoice("");
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Wodurch ist <span className="num">{number}</span> ersetzt?
          </DialogTitle>
          <DialogDescription>
            Wähl die neuere Fassung. <span className="num">{number}</span> bleibt unverändert erhalten, zählt aber nicht mehr in deine Annahmequote.
          </DialogDescription>
        </DialogHeader>
        {candidates.length === 0 ? (
          <p className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">
            Es gibt kein späteres Angebot an diesen Kunden. Leg mit „Neue Fassung anlegen“ eins an, dann verknüpft quittiert beide beim Abschließen.
          </p>
        ) : (
          <RadioGroup value={choice} onValueChange={setChoice} aria-label="Neue Fassung" className="max-h-80 gap-0 overflow-y-auto">
            {candidates.map((c) => (
              <Label key={c.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 font-normal hover:bg-accent/50">
                <RadioGroupItem value={c.id} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="num font-medium">{c.number}</span>
                    <StatusBadge status={c.status as DocumentStatusKey} kind="QUOTE" />
                  </span>
                  <span className="block md:truncate text-xs text-muted-foreground">
                    vom <span className="num">{formatDate(c.issueDate)}</span>
                    {c.subject && <> · {c.subject}</>}
                  </span>
                </span>
                <span className="num shrink-0 text-sm">{formatCurrency(c.gross)}</span>
              </Label>
            ))}
          </RadioGroup>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Abbrechen
          </Button>
          {candidates.length === 0 ? (
            <Button
              onClick={() => {
                onOpenChange(false);
                onCreateRevision();
              }}
            >
              Neue Fassung anlegen
            </Button>
          ) : (
            <Button onClick={save} disabled={!choice || pending}>
              {pending ? <Spinner /> : <Replace />} Als ersetzt markieren
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
