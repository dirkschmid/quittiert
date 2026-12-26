"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { parseDecimal } from "@/lib/calc";
import { formatCurrency } from "@/lib/format";
import { createDownPaymentInvoice } from "./installment-actions";
import { rateNet, type PlanRate } from "./payment-plan";

/** Welcher Abschlag: eine Rate aus dem Zahlungsplan (vorbelegt) oder ein freier (`rateIndex` null) */
export type DownPaymentTarget = { rateIndex: number | null; rate: Pick<PlanRate, "label" | "kind" | "value"> | null };

/**
 * Abschlag stellen: Anlass und Höhe wählen (Prozent vom Angebot oder Betrag), dann öffnet sich der Entwurf. Aus dem
 * Zahlungsplan ist alles vorbelegt und bleibt änderbar. Zeigt vorher, was für die Schlussrechnung übrig bleibt.
 */
export function DownPaymentDialog({ quoteId, quoteNet, billedNet, target, onClose }: { quoteId: string; quoteNet: number; /** Schon berechnet, netto, samt Entwürfen */ billedNet: number; target: DownPaymentTarget; onClose: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [label, setLabel] = useState(target.rate?.label ?? "");
  // Ohne feste Angebotssumme (nur Richtwerte) gibt es nichts, wovon Prozente gelten könnten
  const [kind, setKind] = useState<PlanRate["kind"]>(quoteNet > 0 ? (target.rate?.kind ?? "percent") : "amount");
  const [text, setText] = useState(target.rate?.value && kind === target.rate.kind ? target.rate.value.toLocaleString("de-DE") : "");
  const [error, setError] = useState("");
  const valueRef = useRef<HTMLInputElement>(null);
  const value = parseDecimal(text);
  const amount = rateNet({ kind, value }, quoteNet);
  const rest = Math.round((quoteNet - billedNet - amount) * 100) / 100;

  const submit = () => {
    const problem = !(value > 0) ? (kind === "percent" ? "Trag einen Anteil über 0 ein." : "Trag einen Betrag über 0 ein.") : kind === "percent" && value > 100 ? "Mehr als 100 % geht nicht." : "";
    setError(problem);
    if (problem) return valueRef.current?.focus();
    start(async () => {
      const res = await createDownPaymentInvoice(quoteId, target.rateIndex, { label, kind, value });
      if (res.ok && res.data) {
        toast.success(res.message);
        router.push(`/rechnungen/${res.data.id}`);
      } else toast.error(res.message);
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{target.rateIndex === null ? "Abschlag stellen" : `${target.rateIndex + 1}. Abschlag stellen`}</DialogTitle>
            <DialogDescription>Du bekommst einen Rechnungsentwurf zum Prüfen. Die Schlussrechnung zieht den Abschlag später ab.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel htmlFor="down-kind">Art</FieldLabel>
              <Select
                value={kind}
                disabled={quoteNet <= 0}
                onValueChange={(v) => {
                  setKind(v as PlanRate["kind"]);
                  setText("");
                  setError("");
                }}
              >
                <SelectTrigger id="down-kind" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">Prozent</SelectItem>
                  <SelectItem value="amount">Betrag</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field data-invalid={!!error || undefined}>
              <FieldLabel htmlFor="down-value">{kind === "percent" ? "Anteil in %" : "Betrag netto"}</FieldLabel>
              <Input
                ref={valueRef}
                id="down-value"
                autoFocus
                inputMode="decimal"
                className="num text-right"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setError("");
                }}
                placeholder={kind === "percent" ? "30" : "2.000"}
                aria-invalid={!!error || undefined}
                aria-describedby={error ? "down-error" : "down-rest"}
              />
            </Field>
            {error && (
              <FieldError id="down-error" className="col-span-2">
                {error}
              </FieldError>
            )}
          </div>
          <Field>
            <FieldLabel htmlFor="down-label">Anlass (optional)</FieldLabel>
            <Input id="down-label" value={label} maxLength={120} onChange={(e) => setLabel(e.target.value)} placeholder="z. B. nach dem Entwurf" />
            <FieldDescription>Steht auf der Rechnung hinter „Abschlag“.</FieldDescription>
          </Field>
          <div id="down-rest" aria-live="polite" className="space-y-1.5 rounded-lg border p-3 text-sm">
            <p className="flex justify-between gap-3 font-medium">
              <span>Abschlag netto</span>
              <span className="num">{formatCurrency(amount)}</span>
            </p>
            {quoteNet > 0 && (
              <p className="flex justify-between gap-3 text-muted-foreground">
                <span>Danach noch offen vom Angebot</span>
                <span className="num">{formatCurrency(Math.max(0, rest))}</span>
              </p>
            )}
            {quoteNet > 0 && amount > 0 && rest <= 0 && <p className="text-status-open">Damit ist die Angebotssumme aufgebraucht. Für die Schlussrechnung bleibt kein Rest.</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
              Abbrechen
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner /> : <FilePlus2 />} Entwurf erstellen
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
