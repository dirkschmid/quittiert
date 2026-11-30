"use client";

import { useState, useTransition } from "react";
import { PiggyBank } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconChip } from "@/components/ui/icon-chip";
import { Input } from "@/components/ui/input";
import { Meter } from "@/components/ui/meter";
import { formatCurrency } from "@/lib/format";
import type { TaxReserveSummary } from "@/lib/tax-reserve";
import { saveTaxReserveSaved } from "./actions";

/** Dashboard: Was aus bezahlten Rechnungen für Steuern beiseitegelegt werden soll und was davon schon liegt. */
export function TaxReserveCard({ summary, year, monthLabel }: { summary: TaxReserveSummary; year: number; monthLabel: string }) {
  const { year: y, month, expected, percent } = summary;
  const [value, setValue] = useState(y.saved ? String(y.saved).replace(".", ",") : "");
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const r = await saveTaxReserveSaved(year, value || "0");
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IconChip icon={PiggyBank} />
          <span>
            Steuer-Rücklage · <span className="whitespace-nowrap">{percent.toLocaleString("de-DE")} %</span>
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <p className="text-sm text-muted-foreground">Noch zurückzulegen ({year})</p>
            <p className="num font-heading text-[1.65rem] font-bold tracking-[-0.03em]">{formatCurrency(y.missing)}</p>
          </div>
          <p className="max-w-xs text-xs text-muted-foreground">
            {y.ahead > 0
              ? `Du liegst ${formatCurrency(y.ahead)} über dem Soll.`
              : `Soll ${formatCurrency(y.reserve)} aus ${formatCurrency(y.paidNet)} bezahltem Netto, schon zurückgelegt ${formatCurrency(y.saved)}.`}
          </p>
        </div>
        {y.reserve > 0 && (
          <div className="space-y-1">
            <Meter value={y.saved} max={y.reserve} size="md" tone={y.missing <= 0 ? "done" : "accent"} label={`Zurückgelegt ${formatCurrency(y.saved)} von ${formatCurrency(y.reserve)} fällig`} />
            <p className="num flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
              <span className="whitespace-nowrap">Zurückgelegt {formatCurrency(y.saved)}</span>
              <span className="whitespace-nowrap">Fällig {formatCurrency(y.reserve)}</span>
            </p>
          </div>
        )}
        {/* Bezeichnung über dem Betrag: lange Texte brechen um, der Betrag bleibt im Kasten */}
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="min-w-0 space-y-0.5 rounded-md border px-3 py-2">
            <dt className="text-xs text-muted-foreground">Aus bezahlten Rechnungen im {monthLabel}</dt>
            <dd className="num font-medium whitespace-nowrap">{formatCurrency(month.reserve)}</dd>
          </div>
          <div className="min-w-0 space-y-0.5 rounded-md border px-3 py-2">
            <dt className="text-xs text-muted-foreground">Kommt noch aus offenen Rechnungen</dt>
            <dd className="num font-medium whitespace-nowrap">{formatCurrency(expected.reserve)}</dd>
          </div>
        </dl>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <label htmlFor="reserve-saved" className="text-sm text-muted-foreground">
            Bisher zurückgelegt
          </label>
          <Input
            id="reserve-saved"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            inputMode="decimal"
            placeholder="0,00"
            className="num w-32"
          />
          <Button type="submit" variant="outline" size="sm" disabled={pending}>
            Speichern
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
