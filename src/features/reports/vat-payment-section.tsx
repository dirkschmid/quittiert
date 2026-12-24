"use client";

import { useMemo, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { HelpHint } from "@/components/help/help-hint";
import { ConfirmDialog, type Confirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { parseDecimal } from "@/lib/calc";
import { formatCurrency, formatDate } from "@/lib/format";
import { vatPaymentYear } from "@/lib/reports";
import type { ReportsData } from "./queries";
import { Step } from "./step";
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

/** Eine erfasste Zahlung löschen ändert die EÜR und ist nicht umkehrbar: vorher fragen */
export const deleteVatPaymentConfirm = (v: { amount: number; paidAt: string }, run: () => void): Confirm => ({
  title: "Zahlung löschen?",
  text: `${formatCurrency(v.amount)} vom ${formatDate(v.paidAt)} zählt danach nicht mehr in der EÜR. Kam die Zahlung aus dem Bankabgleich, ist der Umsatz dort wieder offen.`,
  action: "Zahlung löschen",
  destructive: true,
  run,
});

/** Zahlung ans Finanzamt bzw. Erstattung zu einer abgegebenen Voranmeldung (EÜR Zeile 58 und 18). */
export function VatPaymentStep({ data, n }: { data: ReportsData; n: number }) {
  const payable = data.filing?.latest.payable ?? data.vat.payable;
  const list = data.vatPayments;
  // Nach einer Berichtigung kann ein Rest offen sein: Der Schritt ist erst erledigt, wenn alles erfasst ist
  const rest = Math.round((payable - list.reduce((s, v) => s + (v.kind === "PAYMENT" ? v.amount : -v.amount), 0)) * 100) / 100;
  const kind = (rest || payable) < 0 ? ("REFUND" as const) : ("PAYMENT" as const);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [amount, setAmount] = useState("");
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
      if (r.ok) {
        toast.success(r.message);
        document.getElementById("vp-add")?.focus();
      } else toast.error(r.message);
    });

  const label = kind === "PAYMENT" ? "Zahlung ans Finanzamt" : "Erstattung vom Finanzamt";

  return (
    <Step
      n={n}
      done={list.length > 0 && rest === 0}
      title={
        <>
          {label} <HelpHint id="ust-zahlung" />
        </>
      }
    >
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
              <Button variant="ghost" size="icon-sm" onClick={() => setConfirm(deleteVatPaymentConfirm(v, () => remove(v.id)))} disabled={pending} aria-label={`Eintrag vom ${formatDate(v.paidAt)} löschen`}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <div className="space-y-3 rounded-lg border bg-background p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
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
              : "Ohne Dauerfristverlängerung. Hast du sie beantragt, schalte sie unter Einstellungen, Steuern ein."}
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={save} disabled={pending}>
              {pending && <Spinner />} {kind === "PAYMENT" ? "Zahlung" : "Erstattung"} erfassen
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Abbrechen
            </Button>
          </div>
        </div>
      ) : (
        <Button id="vp-add" variant="outline" size="sm" className="bg-background" onClick={() => {
            setAmount(rest ? Math.abs(rest).toFixed(2).replace(".", ",") : "");
            setOpen(true);
          }}>
          <Plus /> {label} erfassen
        </Button>
      )}
      <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />
    </Step>
  );
}
