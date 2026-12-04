"use client";

import { useMemo, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { HelpHint } from "@/components/help/help-hint";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { parseDecimal } from "@/lib/calc";
import { formatCurrency, formatDate } from "@/lib/format";
import { vatPaymentYear } from "@/lib/reports";
import type { ReportsData } from "./queries";
import { deleteVatPayment, recordVatPayment } from "./vat-payment-actions";

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const RULE_TEXT = {
  paid: (y: number) => `Zählt in der EÜR für ${y}.`,
  "ten-day": (y: number) => `Zählt für ${y} (10-Tage-Regel: bis zum 10. Januar gezahlt und fällig).`,
  manual: (y: number) => `Zählt für ${y} (von Hand festgelegt).`,
} as const;

/** Zahlung ans Finanzamt bzw. Erstattung zu einer abgegebenen Voranmeldung (EÜR Zeile 58 und 18). */
export function VatPaymentSection({ data }: { data: ReportsData }) {
  const payable = data.filing?.latest.payable ?? 0;
  const kind = payable < 0 ? ("REFUND" as const) : ("PAYMENT" as const);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(payable ? Math.abs(payable).toFixed(2).replace(".", ",") : "");
  const [paidAt, setPaidAt] = useState(todayIso());
  const [dueDate, setDueDate] = useState(data.vatDue);
  const [yearOverride, setYearOverride] = useState("");
  const [pending, start] = useTransition();

  const preview = useMemo(() => {
    if (!paidAt) return null;
    const assigned = /^\d{4}$/.test(yearOverride) ? Number(yearOverride) : null;
    const r = vatPaymentYear({ kind, paidAt, periodKey: data.period.key, dueDate: dueDate || null, assignedYear: assigned });
    return RULE_TEXT[r.rule](r.year);
  }, [kind, paidAt, dueDate, yearOverride, data.period.key]);

  const save = () =>
    start(async () => {
      const r = await recordVatPayment({
        kind,
        amount: parseDecimal(amount),
        paidAt,
        periodKey: data.period.key,
        dueDate: dueDate || null,
        assignedYear: /^\d{4}$/.test(yearOverride) ? Number(yearOverride) : null,
        note: null,
      });
      if (r.ok) {
        toast.success(r.message);
        setOpen(false);
      } else toast.error(r.fieldErrors ? Object.values(r.fieldErrors).flat().filter(Boolean)[0] ?? r.message : r.message);
    });
  const remove = (id: string) =>
    start(async () => {
      const r = await deleteVatPayment(id);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  const list = data.vatPayments;
  const label = kind === "PAYMENT" ? "Zahlung ans Finanzamt" : "Erstattung vom Finanzamt";

  return (
    <div className="space-y-2 border-t pt-3">
      <p className="flex items-center gap-1 font-medium">
        {label} <HelpHint id="ust-zahlung" />
      </p>
      {list.length === 0 && !open && <p className="text-muted-foreground">Noch nicht erfasst. In der EÜR fehlt sie bis dahin (Zeile {kind === "PAYMENT" ? "58" : "18"}).</p>}
      {list.length > 0 && (
        <ul className="divide-y rounded-lg border bg-background">
          {list.map((v) => (
            <li key={v.id} className="flex items-center gap-2 px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="num block font-medium">
                  {v.kind === "PAYMENT" ? "gezahlt" : "erstattet"} {formatCurrency(v.amount)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatDate(v.paidAt)} · {RULE_TEXT[vatPaymentYear(v).rule](vatPaymentYear(v).year)}
                </span>
              </span>
              <Button variant="ghost" size="icon-sm" onClick={() => remove(v.id)} disabled={pending} aria-label="Eintrag löschen">
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <div className="space-y-3 rounded-lg border bg-background p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="vp-amount">Betrag</Label>
              <Input id="vp-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="num" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vp-paid">{kind === "PAYMENT" ? "Gezahlt am" : "Erstattet am"}</Label>
              <Input id="vp-paid" type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vp-due">Fällig am</Label>
              <Input id="vp-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vp-year">Jahr in der EÜR</Label>
              <Input id="vp-year" inputMode="numeric" placeholder="automatisch" value={yearOverride} onChange={(e) => setYearOverride(e.target.value.replace(/\D/g, "").slice(0, 4))} className="num" />
            </div>
          </div>
          {preview && <p className="text-xs text-muted-foreground">{preview}</p>}
          <p className="text-xs text-muted-foreground">
            {data.vatDeadlineExtension
              ? "Fälligkeit mit Dauerfristverlängerung, einen Monat später als üblich."
              : "Ohne Dauerfristverlängerung. Hast du sie beantragt, schalte sie unter Einstellungen bei Besteuerung ein."}
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={save} disabled={pending}>
              {pending && <Spinner />} Speichern
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Abbrechen
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" size="sm" className="bg-background" onClick={() => setOpen(true)}>
          {label} erfassen
        </Button>
      )}
    </div>
  );
}
