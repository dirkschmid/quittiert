"use client";

import { useMemo, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { HelpHint } from "@/components/help/help-hint";
import { ConfirmDialog, type Confirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { parseDecimal } from "@/lib/calc";
import { formatCurrency, formatDate } from "@/lib/format";
import { euerVatRows, vatPaymentYear, type ReportVatPayment } from "@/lib/reports";
import type { ReportsData } from "./queries";
import { deleteVatPayment, recordVatPayment } from "./vat-payment-actions";
import { deleteVatPaymentConfirm, RULE_TEXT, todayIso } from "./vat-payment-section";

type Purpose = "ANNUAL" | "SPECIAL" | "OTHER";
const PURPOSES: { value: Purpose; label: string }[] = [
  { value: "ANNUAL", label: "Jahreserklärung" },
  { value: "SPECIAL", label: "Sondervorauszahlung (Dauerfristverlängerung)" },
  { value: "OTHER", label: "Sonstiges" },
];

const select = "h-9 w-full rounded-lg border border-input bg-transparent px-2 text-sm";

const scopeOf = (v: ReportVatPayment) =>
  v.periodKey ? `Voranmeldung ${v.periodKey}` : v.purpose === "ANNUAL" ? "Jahreserklärung" : v.purpose === "SPECIAL" ? "Sondervorauszahlung" : "ohne Zeitraum";

/**
 * Alle Umsatzsteuer-Zahlungen und Erstattungen, die in der EÜR des Zeitraums zählen, mit Löschen.
 * Hier erfasst du auch, was zu keiner Voranmeldung gehört: Nachzahlung oder Erstattung aus der Jahreserklärung und
 * die Sondervorauszahlung bei Dauerfristverlängerung.
 */
export function VatPaymentsCard({ data }: { data: ReportsData }) {
  const list = data.vatPaymentsCounted;
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [kind, setKind] = useState<"PAYMENT" | "REFUND">("PAYMENT");
  const [purpose, setPurpose] = useState<Purpose>("ANNUAL");
  const [amount, setAmount] = useState("");
  const [paidAt, setPaidAt] = useState(todayIso());
  const [yearOverride, setYearOverride] = useState("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const preview = useMemo(() => {
    if (!paidAt) return null;
    const assigned = /^\d{4}$/.test(yearOverride) ? Number(yearOverride) : null;
    const r = vatPaymentYear({ kind, paidAt, periodKey: null, dueDate: null, assignedYear: assigned });
    return RULE_TEXT[r.rule](r.year);
  }, [kind, paidAt, yearOverride]);

  const save = () =>
    start(async () => {
      const r = await recordVatPayment({
        kind: purpose === "SPECIAL" ? "PAYMENT" : kind,
        amount: parseDecimal(amount),
        paidAt,
        periodKey: null,
        dueDate: null,
        assignedYear: /^\d{4}$/.test(yearOverride) ? Number(yearOverride) : null,
        purpose,
        note: note.trim() || null,
      });
      if (r.ok) {
        toast.success(r.message);
        setOpen(false);
        setAmount("");
        setNote("");
        setYearOverride("");
      } else toast.error(r.fieldErrors ? (Object.values(r.fieldErrors).flat().filter(Boolean)[0] ?? r.message) : r.message);
    });
  const remove = (id: string) =>
    start(async () => {
      const r = await deleteVatPayment(id);
      if (r.ok) {
        toast.success(r.message);
        document.getElementById("vpy-add")?.focus();
      } else toast.error(r.message);
    });

  const rows = euerVatRows(Number(data.period.from.slice(0, 4)));
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          Zahlungen ans Finanzamt <HelpHint id="ust-zahlung" />
        </CardTitle>
        <CardDescription>
          Umsatzsteuer, die in dieser EÜR zählt: gezahlt in Zeile {rows.paid}, erstattet in Zeile {rows.refunded}. Zahlungen zu einer Voranmeldung erfasst du an der Voranmeldung oder im Bankabgleich, hier alles andere.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {list.length === 0 ? (
          <p className="text-muted-foreground">Keine Zahlungen in diesem Zeitraum.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {list.map((v) => {
              const y = vatPaymentYear(v);
              return (
                <li key={v.id} className="flex items-center gap-2 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="num block font-medium">
                      {v.kind === "PAYMENT" ? "gezahlt" : "erstattet"} {formatCurrency(v.amount)} <span className="font-normal text-muted-foreground">· {scopeOf(v)}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(v.paidAt)} · {RULE_TEXT[y.rule](y.year)}
                      {v.note ? ` · ${v.note}` : ""}
                    </span>
                  </span>
                  <Button variant="ghost" size="icon-sm" onClick={() => setConfirm(deleteVatPaymentConfirm(v, () => remove(v.id)))} disabled={pending} aria-label={`Eintrag vom ${formatDate(v.paidAt)} löschen`}>
                    <Trash2 />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        {open ? (
          <div className="space-y-3 rounded-lg border p-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="vpy-purpose">Wofür</Label>
                <select id="vpy-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value as Purpose)} className={select}>
                  {PURPOSES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vpy-kind">Richtung</Label>
                <select id="vpy-kind" value={purpose === "SPECIAL" ? "PAYMENT" : kind} disabled={purpose === "SPECIAL"} onChange={(e) => setKind(e.target.value as "PAYMENT" | "REFUND")} className={select}>
                  <option value="PAYMENT">Ich habe gezahlt</option>
                  <option value="REFUND">Ich habe Geld zurückbekommen</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vpy-amount">Betrag</Label>
                <Input id="vpy-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="num" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vpy-paid">Datum</Label>
                <Input id="vpy-paid" type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vpy-year">Jahr in der EÜR</Label>
                <Input id="vpy-year" inputMode="numeric" placeholder="automatisch" value={yearOverride} onChange={(e) => setYearOverride(e.target.value.replace(/\D/g, "").slice(0, 4))} className="num" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vpy-note">Notiz</Label>
                <Input id="vpy-note" placeholder="z. B. Bescheid 2025" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
              </div>
            </div>
            {preview && <p className="text-xs text-muted-foreground">{preview}</p>}
            {purpose === "SPECIAL" && (
              <p className="text-xs text-muted-foreground">Die Sondervorauszahlung (ein Elftel der Vorjahres-Zahllast) zahlst du bis zum 10. Februar. Mit der Dezember-Voranmeldung wird sie verrechnet.</p>
            )}
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={pending}>
                {pending && <Spinner />} Zahlung erfassen
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
                Abbrechen
              </Button>
            </div>
          </div>
        ) : (
          <Button id="vpy-add" variant="outline" size="sm" onClick={() => setOpen(true)}>
            <Plus /> Zahlung ohne Voranmeldung erfassen
          </Button>
        )}
      </CardContent>
      <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />
    </Card>
  );
}
