"use client";

import { useState, useTransition } from "react";
import { PiggyBank, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconChip } from "@/components/ui/icon-chip";
import { Input } from "@/components/ui/input";
import { Meter } from "@/components/ui/meter";
import { formatCurrency } from "@/lib/format";
import type { TaxReserveSummary } from "@/lib/tax-reserve";
import { addTaxReserveSaved, saveTaxReserveSaved } from "./actions";

/** Dashboard: Was aus bezahlten Rechnungen für Steuern beiseitegelegt werden soll und was davon schon liegt. */
export function TaxReserveCard({ summary, year, monthLabel }: { summary: TaxReserveSummary; year: number; monthLabel: string }) {
  const { year: y, month, expected, percent } = summary;
  // Eingabe nur auf Knopfdruck: „Betrag zurückgelegt“ zählt eine neue Einzahlung hinzu, „Stand korrigieren“ setzt die Summe
  const [mode, setMode] = useState<"add" | "set" | null>(null);
  const [value, setValue] = useState("");
  const [pending, start] = useTransition();

  const open = (next: "add" | "set") => {
    const preset = next === "add" ? Math.max(y.missing, 0) : y.saved;
    setValue(preset > 0 ? amountText(preset) : "");
    setMode(next);
  };

  const submit = () =>
    start(async () => {
      const r = mode === "add" ? await addTaxReserveSaved(year, value) : await saveTaxReserveSaved(year, value || "0");
      if (!r.ok) return void toast.error(r.message);
      toast.success(r.message);
      setMode(null);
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
            <p className="num font-heading text-[1.65rem] font-medium tracking-[-0.04em]">{formatCurrency(y.missing)}</p>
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
        <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div className="min-w-0 space-y-0.5 rounded-md border px-3 py-2">
            <dt className="text-xs text-muted-foreground">Aus bezahlten Rechnungen im {monthLabel}</dt>
            <dd className="num font-medium whitespace-nowrap">{formatCurrency(month.reserve)}</dd>
          </div>
          <div className="min-w-0 space-y-0.5 rounded-md border px-3 py-2">
            <dt className="text-xs text-muted-foreground">Kommt noch aus offenen Rechnungen</dt>
            <dd className="num font-medium whitespace-nowrap">{formatCurrency(expected.reserve)}</dd>
          </div>
        </dl>
        {mode ? (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <div className="space-y-1">
              <label htmlFor="reserve-amount" className="block text-sm text-muted-foreground">
                {mode === "add" ? "Neu zurückgelegt" : "Zurückgelegt insgesamt"}
              </label>
              <Input
                id="reserve-amount"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onFocus={(e) => e.target.select()}
                autoFocus
                inputMode="decimal"
                placeholder="0,00"
                className="num w-36"
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={pending}>
                {mode === "add" ? "Hinzufügen" : "Speichern"}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setMode(null)} disabled={pending}>
                Abbrechen
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button variant="outline" size="sm" onClick={() => open("add")}>
              <Plus /> Betrag zurückgelegt
            </Button>
            <Button variant="link" size="sm" className="px-0 text-muted-foreground" onClick={() => open("set")}>
              Stand korrigieren
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Betrag fürs Eingabefeld, ohne Währungszeichen: 1234.5 → „1.234,50“ */
const amountText = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
