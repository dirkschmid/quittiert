"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleCheck, FileWarning } from "lucide-react";
import { toast } from "sonner";
import { HelpHint } from "@/components/help/help-hint";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { formatCurrency, formatDate, formatDateTimeShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import { markVatReturnFiled } from "./actions";
import { Step } from "./step";
import { VAT_AMOUNT_KEYS } from "@/lib/reports";
import type { ReportsData } from "./queries";

const versionName = (v: number) => (v === 1 ? "Erstmeldung" : `Berichtigung ${v - 1}`);

/** Weichen die heutigen Zahlen von der Abgabe ab? Dann steht eine Berichtigung aus */
export const filingDiffers = (f: ReportsData["filing"]) => !!f && (f.comparison.payableDiff !== 0 || f.comparison.lines.some((l) => l.diff !== 0));

/** Abgabe festhalten und spätere Abweichungen zeigen. Ruhig, solange alles stimmt. */
export function FilingStep({ data, year, code, n }: { data: ReportsData; year: number; code: string; n: number }) {
  const [pending, start] = useTransition();
  const [diffOpen, setDiffOpen] = useState(false);
  const f = data.filing;
  const mark = () =>
    start(async () => {
      const r = await markVatReturnFiled(year, code);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  const needs = filingDiffers(f);

  return (
    <Step
      n={n}
      done={!!f && !needs}
      title={
        <>
          {f ? "Abgabe festgehalten" : "Schon an ELSTER übertragen?"} <HelpHint id="voranmeldung-abgegeben" />
        </>
      }
    >
      <div className={cn("space-y-3", needs && "rounded-lg bg-status-overdue-bg p-3")}>
        {!f ? (
          <>
            <p className="text-muted-foreground">Halte die gemeldeten Werte fest. Ändert sich später etwas, fällt es auf.</p>
            <Button variant="outline" size="sm" onClick={mark} disabled={pending}>
              {pending ? <Spinner /> : <CircleCheck />} Als abgegeben markieren
            </Button>
          </>
        ) : (
          <>
            {needs && (
              <p className="flex items-center gap-1.5 font-medium text-status-overdue">
                <FileWarning className="size-4 shrink-0" aria-hidden /> Weicht von der Abgabe ab
              </p>
            )}
            <p className="text-muted-foreground">
              {versionName(f.latest.version)} am <span className="num">{formatDateTimeShort(f.latest.filedAt)}</span>, Kz 83 <span className="num">{formatCurrency(f.latest.payable)}</span>
            </p>
            {f.message && <p className={needs ? "text-foreground" : "text-muted-foreground"}>{f.message}</p>}
            {f.comparison.changed && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" className="bg-background" onClick={() => setDiffOpen(true)}>
                  Unterschiede ansehen
                </Button>
                {needs && (
                  <Button variant="outline" size="sm" className="bg-background" onClick={mark} disabled={pending}>
                    {pending ? <Spinner /> : <CircleCheck />} Berichtigung als abgegeben markieren
                  </Button>
                )}
              </div>
            )}
            {f.versions.length > 1 && (
              <p className="text-xs text-muted-foreground">
                Frühere Abgaben: {f.versions.slice(0, -1).map((v) => `${versionName(v.version)} ${formatDate(v.filedAt)}`).join(" · ")}
              </p>
            )}
          </>
        )}
      </div>
      {f && <DiffSheet open={diffOpen} onClose={() => setDiffOpen(false)} data={data} />}
    </Step>
  );
}

const KIND_LABEL = { neu: "neu", entfernt: "entfernt", geändert: "geändert" } as const;

function DiffSheet({ open, onClose, data }: { open: boolean; onClose: () => void; data: ReportsData }) {
  const c = data.filing!.comparison;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b p-6">
          <SheetTitle>Unterschiede zur Abgabe · {data.period.label}</SheetTitle>
          <SheetDescription>
            Gemeldet Kz 83 <span className="num">{formatCurrency(c.payableFiled)}</span>, heute <span className="num font-medium text-foreground">{formatCurrency(c.payableNow)}</span>
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6 text-sm">
          {c.lines.length > 0 && (
            <table className="w-full">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="pb-2 text-left font-normal">Kennziffer</th>
                  <th className="pb-2 text-right font-normal">gemeldet</th>
                  <th className="pb-2 text-right font-normal">heute</th>
                  <th className="pb-2 text-right font-normal">Differenz</th>
                </tr>
              </thead>
              <tbody className="num">
                {c.lines.map((l) => (
                  <tr key={l.key} className="border-t">
                    <td className="py-2">{l.ref}</td>
                    <td className="py-2 text-right">{l.filed.toLocaleString("de-DE", { minimumFractionDigits: VAT_AMOUNT_KEYS.has(l.key) ? 2 : 0 })}</td>
                    <td className="py-2 text-right">{l.now.toLocaleString("de-DE", { minimumFractionDigits: VAT_AMOUNT_KEYS.has(l.key) ? 2 : 0 })}</td>
                    <td className={cn("py-2 text-right font-medium", l.diff !== 0 && "text-status-overdue")}>{(l.diff > 0 ? "+" : l.diff < 0 ? "−" : "") + Math.abs(l.diff).toLocaleString("de-DE", { minimumFractionDigits: 2 })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <section className="space-y-2">
            <h3 className="font-medium">Was sich geändert hat</h3>
            {c.entries.length === 0 ? (
              <p className="text-muted-foreground">Keine einzelnen Posten.</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {c.entries.map((e, i) => (
                  <li key={`${e.href}-${i}`} className="flex items-center gap-3 px-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <Link href={e.href} className="block md:truncate font-medium underline-offset-2 hover:underline">
                        {e.title}
                      </Link>
                      <span className="text-xs text-muted-foreground">
                        {e.ref} · {formatDate(e.date)} · {KIND_LABEL[e.kind]}
                      </span>
                    </span>
                    <span className="num shrink-0 text-right text-xs">
                      {e.before != null && <span className="block text-muted-foreground line-through">{formatCurrency(e.before)}</span>}
                      {e.after != null && <span className="block font-medium">{formatCurrency(e.after)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
