"use client";

import { useState, useTransition } from "react";
import { Check, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/format";
import { markFollowedUp } from "./actions";
import { CopyRow } from "./send-dialog";

/**
 * Nachfassen: fertiger Text (Sie-Form, Sprache des Angebots) zum Kopieren, danach „Nachgefasst“ vermerken.
 * Die Erinnerung im Dashboard ruht dann eine Woche.
 */
export function FollowUpDialog({
  open,
  onOpenChange,
  documentId,
  recipient,
  email,
  last,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  recipient: string;
  email: { subject: string; body: string };
  /** zuletzt nachgefasst (ISO) und wie oft */
  last: { at: string | null; count: number };
}) {
  const [body, setBody] = useState(email.body);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const copy = async (key: string, label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
      toast.success(`${label} kopiert`);
    } catch {
      toast.error("Kopieren nicht möglich", { description: "Bitte den Text markieren und mit ⌘C kopieren." });
    }
  };

  const done = () =>
    start(async () => {
      const res = await markFollowedUp(documentId);
      if (res.ok) {
        toast.success(res.message);
        onOpenChange(false);
      } else toast.error(res.message);
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) setBody(email.body);
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nachfassen</DialogTitle>
          <DialogDescription>
            Text kopieren, in dein Mailprogramm einfügen, abschicken. Danach hier vermerken.
            {last.at && (
              <span className="num mt-1 block">
                Zuletzt nachgefasst am {formatDate(last.at)}
                {last.count > 1 && ` (${last.count}×)`}.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {recipient && <CopyRow label="An" value={recipient} copied={copied === "to"} onCopy={() => copy("to", "Empfänger", recipient)} />}
          <CopyRow label="Betreff" value={email.subject} copied={copied === "subject"} onCopy={() => copy("subject", "Betreff", email.subject)} />
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={11} className="text-sm leading-relaxed" aria-label="Text zum Nachfassen" />
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" onClick={() => copy("body", "Text", body)}>
            {copied === "body" ? <Check /> : <Mail />} Text kopieren
          </Button>
          <Button onClick={done} disabled={pending}>
            {pending ? <Spinner /> : <Check />} Als nachgefasst vermerken
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
