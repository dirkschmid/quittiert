"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/format";
import type { RecurringSource } from "./queries";

/**
 * „Neues Abo“: Ein Abo entsteht aus einer Rechnung. Entweder aus einer vorhandenen (öffnet dort „Als Abo speichern“)
 * oder aus einer neuen, wenn es noch keine passende gibt.
 */
export function NewRecurringDialog({ sources, first }: { sources: RecurringSource[]; /** Im leeren Zustand: leiser Knopf, die Hauptaktion steht oben */ first?: boolean }) {
  // Beim Wechsel zur Rechnung schließen: Die verlassene Seite behält sonst den offenen Dialog
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const hits = sources.filter((s) => !q || `${s.number} ${s.customer} ${s.subject}`.toLowerCase().includes(q));
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setQuery("");
      }}
    >
      <DialogTrigger asChild>
        <Button variant={first ? "outline" : "default"}>
          <Plus /> {first ? "Erstes Abo anlegen" : "Neues Abo"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Neues Abo</DialogTitle>
          <DialogDescription>
            {sources.length > 0
              ? "Welche Rechnung soll sich wiederholen? Kunde, Positionen und Texte kommen von dort, den Rhythmus legst du danach fest."
              : "Ein Abo entsteht aus einer Rechnung. Schreib sie einmal und wähle dort unter „Weitere Aktionen“ „Als Abo speichern“."}
          </DialogDescription>
        </DialogHeader>
        {sources.length > 0 && (
          <div className="space-y-3">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Kunde, Nummer oder Betreff" aria-label="Rechnung suchen" />
            {hits.length > 0 ? (
              <ul className="max-h-[45dvh] divide-y overflow-y-auto rounded-lg border">
                {hits.map((s) => (
                  <li key={s.id}>
                    <Link href={`/rechnungen/${s.id}?abo=1`} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-3 px-3 py-2.5 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                      <span className="min-w-0 flex-1">
                        <span className="block md:truncate font-medium">{s.customer}</span>
                        <span className="num block md:truncate text-muted-foreground">{[s.number, s.subject].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="amount shrink-0">{formatCurrency(s.net)}</span>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Keine Rechnung gefunden.</p>
            )}
            <p className="text-xs text-muted-foreground">Beträge netto. Die letzten 30 festgeschriebenen Rechnungen.</p>
          </div>
        )}
        <Button variant="outline" asChild>
          <Link href="/rechnungen/neu" onClick={() => setOpen(false)}>
            <Plus /> {sources.length > 0 ? "Stattdessen neue Rechnung schreiben" : "Rechnung schreiben"}
          </Link>
        </Button>
      </DialogContent>
    </Dialog>
  );
}
