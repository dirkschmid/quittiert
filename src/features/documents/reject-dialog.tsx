"use client";

import { useState, useTransition } from "react";
import { ThumbsDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { rejectQuote } from "./actions";
import { REJECTION_REASONS, type RejectionReason } from "./follow-up";

/** Absage mit Grund: fließt in die Annahmequote und hilft, Muster zu erkennen (zu teuer, falscher Zeitpunkt …). */
export function RejectDialog({
  open,
  onOpenChange,
  documentId,
  number,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  number: string;
  onDone?: () => void;
}) {
  const [reason, setReason] = useState<RejectionReason | "">("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const res = await rejectQuote(documentId, reason, note);
      if (res.ok) {
        toast.success(res.message);
        onOpenChange(false);
        onDone?.();
      } else toast.error(res.message);
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) {
          setReason("");
          setNote("");
        }
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Angebot <span className="num">{number}</span> abgelehnt
          </DialogTitle>
          <DialogDescription>Warum? Der Grund fließt in deine Annahmequote unter „Angebote“.</DialogDescription>
        </DialogHeader>
        <RadioGroup value={reason} onValueChange={(v) => setReason(v as RejectionReason)} aria-label="Grund der Absage" className="gap-0">
          {REJECTION_REASONS.map((r) => (
            <Label key={r.key} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 font-normal hover:bg-accent/50">
              <RadioGroupItem value={r.key} />
              {r.label}
            </Label>
          ))}
        </RadioGroup>
        <div className="space-y-1.5">
          <Label htmlFor="reject-note" className="text-muted-foreground">
            Notiz (optional)
          </Label>
          <Textarea id="reject-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="z. B. Budget erst wieder im Frühjahr" />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Abbrechen
          </Button>
          <Button onClick={save} disabled={!reason || pending}>
            {pending ? <Spinner /> : <ThumbsDown />} Als abgelehnt markieren
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
