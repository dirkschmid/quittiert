"use client";

import { useState, useTransition } from "react";
import { ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { acceptQuoteWithOptions, setQuoteOptions } from "./quote-option-actions";

export type QuoteOption = { key: string; title: string };

/**
 * Angebot annehmen, wenn es Optionen hat: Welche hat der Kunde mit beauftragt? Standardmäßig keine. Beauftragte
 * Optionen zählen danach wie feste Abschnitte (Budget, Zeiten, Abrechnen).
 */
export function AcceptQuoteDialog({
  open,
  onOpenChange,
  documentId,
  number,
  options,
  initial = [],
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  number: string;
  options: QuoteOption[];
  initial?: string[];
}) {
  const [chosen, setChosen] = useState<Set<string>>(new Set(initial));
  const [pending, start] = useTransition();
  const toggle = (key: string, on: boolean) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  const save = () =>
    start(async () => {
      const res = await acceptQuoteWithOptions(documentId, [...chosen]);
      if (res.ok) {
        toast.success(res.message);
        onOpenChange(false);
      } else toast.error(res.message);
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) setChosen(new Set(initial));
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Angebot <span className="num">{number}</span> angenommen
          </DialogTitle>
          <DialogDescription>Welche Optionen hat der Kunde mit beauftragt? Sie zählen dann wie feste Abschnitte, im Budget und beim Erfassen von Zeiten. Ändern geht später auf der Angebotsseite.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y rounded-lg border">
          {options.map((o) => (
            <li key={o.key}>
              <label className="flex cursor-pointer items-start gap-3 px-4 py-3">
                <Checkbox className="mt-0.5" checked={chosen.has(o.key)} onCheckedChange={(v) => toggle(o.key, v === true)} />
                <span className="min-w-0 text-sm">
                  <span className="num mr-1.5 text-muted-foreground">{o.key}</span>
                  {o.title}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            Abbrechen
          </Button>
          <Button onClick={save} disabled={pending}>
            {pending ? <Spinner /> : <ThumbsUp />} Als angenommen markieren
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Karte auf der Angebotsseite: beauftragte Optionen ändern, etwa wenn der Kunde mitten im Projekt eine dazunimmt. */
export function QuoteOptionsCard({ documentId, options, accepted }: { documentId: string; options: QuoteOption[]; accepted: string[] }) {
  const [pending, start] = useTransition();
  const current = new Set(accepted);
  const toggle = (key: string, on: boolean) =>
    start(async () => {
      const next = new Set(current);
      if (on) next.add(key);
      else next.delete(key);
      const res = await setQuoteOptions(documentId, [...next]);
      if (res.ok) toast.success(on ? `Option ${key} beauftragt` : `Option ${key} nicht mehr beauftragt`);
      else toast.error(res.message);
    });

  return (
    <Card className="gap-4 shadow-none">
      <CardHeader>
        <CardTitle>Optionen</CardTitle>
        <CardDescription>Beauftragte Optionen zählen wie feste Abschnitte: im Budget, beim Erfassen von Zeiten und beim Abrechnen.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y rounded-lg border">
          {options.map((o) => (
            <li key={o.key} className="flex items-center justify-between gap-3 px-4 py-3">
              <label htmlFor={`option-${o.key}`} className="min-w-0 text-sm">
                <span className="num mr-1.5 text-muted-foreground">{o.key}</span>
                {o.title}
                <span className="block text-xs text-muted-foreground">{current.has(o.key) ? "beauftragt" : "nicht beauftragt"}</span>
              </label>
              <Switch id={`option-${o.key}`} checked={current.has(o.key)} disabled={pending} onCheckedChange={(v) => toggle(o.key, v)} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
