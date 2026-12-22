"use client";

import { useState, useTransition } from "react";
import { Banknote, CircleCheck, Landmark, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Meter } from "@/components/ui/meter";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { parseDecimal } from "@/lib/calc";
import { todayInput } from "@/lib/dates";
import { formatCurrency, formatDate } from "@/lib/format";
import { PAYMENT_METHODS, type PaymentMethodValue } from "@/lib/payments";
import { cn } from "@/lib/utils";
import { deletePayment, recordPayment } from "./actions";
import { ConfirmRequestDialog } from "@/components/confirm-request-dialog";
import type { ConfirmRequest } from "@/lib/action-result";

export type PaymentView = {
  id: string;
  amount: number;
  paymentDate: string;
  method: string;
  methodLabel: string;
  note: string | null;
  fromBank: boolean;
};

type Props = {
  documentId: string;
  gross: number;
  paid: number;
  open: number;
  overpaid: number;
  overdue: boolean;
  payments: PaymentView[];
  issueDate: string;
  /** Stornierte Rechnung: Zahlungen nur anzeigen */
  readOnly?: boolean;
};

const fmt = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Zahlungsübersicht: Brutto, bezahlt, offener Rest, Verlauf aller (Teil-)Zahlungen. */
export function PaymentsCard({ documentId, gross, paid, open, overpaid, overdue, payments, issueDate, readOnly }: Props) {
  const [, startTransition] = useTransition();
  const [toDelete, setToDelete] = useState<PaymentView | null>(null);
  const progress = gross > 0 ? Math.min(1, paid / gross) : 0;

  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; request: ConfirmRequest } | null>(null);
  const remove = (id = toDelete?.id, confirmed = false) =>
    startTransition(async () => {
      if (!id) return;
      const r = await deletePayment(id, { confirmed });
      setToDelete(null);
      if (!r.ok && r.confirm) return void setDeleteConfirm({ id, request: r.confirm });
      setDeleteConfirm(null);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  return (
    <Card className="gap-4 shadow-none">
      <CardHeader>
        <CardTitle>Zahlungen</CardTitle>
        <CardAction>
          {open > 0 && !readOnly && (
            <RecordPaymentDialog
              documentId={documentId}
              gross={gross}
              paid={paid}
              open={open}
              issueDate={issueDate}
              trigger={
                <Button variant="ghost" size="icon" className="-mt-1 -mr-2" aria-label="Zahlung erfassen" title="Zahlung erfassen">
                  <Plus />
                </Button>
              }
            />
          )}
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5 text-sm">
          <Row label="Rechnungsbetrag (brutto)" value={formatCurrency(gross)} />
          <Row label="Bisher bezahlt" value={formatCurrency(paid)} muted={paid === 0} />
          <div className="flex items-baseline justify-between border-t pt-2">
            <span className="font-medium">{open > 0 ? "Offener Restbetrag" : "Offen"}</span>
            <span className={cn("num text-xl font-semibold tracking-tight", open > 0 ? (overdue ? "text-status-overdue" : "text-foreground") : "text-status-paid")}>
              {formatCurrency(open)}
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <Meter value={Math.round(progress * 100)} max={100} size="md" tone={progress >= 1 ? "done" : "accent"} label="Bezahlt" />
          <p className="num text-xs text-muted-foreground">
            {Math.round(progress * 100)} % bezahlt
            {overdue && open > 0 && <span className="text-status-overdue"> · Fälligkeit überschritten</span>}
          </p>
        </div>

        {overpaid > 0 && (
          <p className="rounded-md bg-status-open-bg px-2.5 py-2 text-xs text-status-open">
            Überzahlung von <span className="num font-medium">{formatCurrency(overpaid)}</span> – Rückerstattung oder Verrechnung prüfen.
          </p>
        )}

        {payments.length > 0 ? (
          <ul className="divide-y rounded-lg border">
            {payments.map((p) => (
              <li key={p.id} className="group flex items-center gap-3 py-2 pr-1.5 pl-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-status-paid-bg text-status-paid">
                  {p.fromBank ? <Landmark className="size-3.5" /> : <Banknote className="size-3.5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="num text-sm">{formatDate(p.paymentDate)}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {p.methodLabel}
                    {p.fromBank && " · Bankabgleich"}
                    {p.note && ` · ${p.note}`}
                  </p>
                </div>
                <span className="num text-sm font-medium">{formatCurrency(p.amount)}</span>
                {!readOnly && <Button
                  variant="ghost"
                  size="icon"
                  className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                  onClick={() => setToDelete(p)}
                  aria-label="Zahlung entfernen"
                >
                  <Trash2 className="size-3.5" />
                </Button>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">Noch kein Geld eingegangen. Sobald etwas kommt, trägst du es hier ein, auch in Teilbeträgen.</p>
        )}

        {open <= 0 && (
          <p className="flex items-center gap-1.5 text-xs text-status-paid">
            <CircleCheck className="size-3.5" /> Komplett bezahlt. Schön!
          </p>
        )}
      </CardContent>

      <ConfirmRequestDialog request={deleteConfirm?.request ?? null} onCancel={() => setDeleteConfirm(null)} onConfirm={() => deleteConfirm && remove(deleteConfirm.id, true)} />
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Zahlung entfernen?</AlertDialogTitle>
            <AlertDialogDescription>
              Die Zahlung über <span className="num font-medium text-foreground">{toDelete && formatCurrency(toDelete.amount)}</span> vom{" "}
              <span className="num">{toDelete && formatDate(toDelete.paymentDate)}</span> wird gelöscht und der Status der Rechnung neu berechnet. Gedacht für Fehlbuchungen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => remove()}>
              Entfernen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("num", muted && "text-muted-foreground")}>{value}</span>
    </div>
  );
}

/** Dialog „Zahlung erfassen“ – Voll- oder Teilzahlung mit Live-Vorschau des neuen Status. */
export function RecordPaymentDialog({
  documentId,
  gross,
  paid,
  open,
  issueDate,
  trigger,
}: {
  documentId: string;
  gross: number;
  paid: number;
  open: number;
  issueDate: string;
  trigger?: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [amount, setAmount] = useState(fmt(open));
  const [date, setDate] = useState(todayInput());
  const [method, setMethod] = useState<PaymentMethodValue>("BANK_TRANSFER");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, startTransition] = useTransition();

  const value = parseDecimal(amount);
  const after = r2(open - value);
  const preview =
    !(value > 0) ? null : after > 0.004 ? { label: "Teilbezahlt", detail: `offen bleiben ${formatCurrency(after)}`, tone: "text-status-open" } : after < -0.004 ? { label: "Bezahlt", detail: `Überzahlung ${formatCurrency(-after)}`, tone: "text-status-open" } : { label: "Bezahlt", detail: "Rechnung vollständig beglichen", tone: "text-status-paid" };

  const reset = () => {
    setAmount(fmt(open));
    setDate(todayInput());
    setMethod("BANK_TRANSFER");
    setNote("");
    setErrors({});
  };

  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const save = (confirmed = false) =>
    startTransition(async () => {
      const r = await recordPayment(documentId, { amount, paymentDate: date, method, note }, { confirmed });
      if (!r.ok && r.confirm) return void setConfirmReq(r.confirm);
      setConfirmReq(null);
      if (r.ok) {
        toast.success(r.message);
        setIsOpen(false);
      } else {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.message);
      }
    });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    save();
  };

  return (
    <>
    <Dialog
      open={isOpen}
      onOpenChange={(o) => {
        setIsOpen(o);
        if (o) reset();
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" variant="outline">
            <Plus /> Zahlung erfassen
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Zahlung erfassen</DialogTitle>
            <DialogDescription>
              Rechnungsbetrag <span className="num">{formatCurrency(gross)}</span>
              {paid > 0 && (
                <>
                  {" "}· bereits bezahlt <span className="num">{formatCurrency(paid)}</span>
                </>
              )}{" "}
              · offen <span className="num font-medium text-foreground">{formatCurrency(open)}</span>
            </DialogDescription>
          </DialogHeader>

          <Field data-invalid={!!errors.amount || undefined}>
            {/* Schnellwahl bewusst AUSSERHALB des <label> – interaktive Elemente in Labels sind ungültig */}
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="payment-amount">Betrag</FieldLabel>
              <span className="flex gap-1">
                <button type="button" className="rounded border px-1.5 text-xs text-muted-foreground hover:bg-accent" onClick={() => setAmount(fmt(open))}>
                  Restbetrag
                </button>
                <button type="button" className="num rounded border px-1.5 text-xs text-muted-foreground hover:bg-accent" onClick={() => setAmount(fmt(r2(open / 2)))}>
                  50 %
                </button>
              </span>
            </div>
            <div className="relative">
              <Input
                id="payment-amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                onBlur={() => value > 0 && setAmount(fmt(value))}
                inputMode="decimal"
                className="num h-10 pr-8 text-right text-base font-semibold"
                autoFocus
                aria-label="Zahlungsbetrag"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">€</span>
            </div>
            {errors.amount && <FieldError>{errors.amount[0]}</FieldError>}
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field data-invalid={!!errors.paymentDate || undefined}>
              <FieldLabel htmlFor="payment-date">Zahlungsdatum</FieldLabel>
              <Input id="payment-date" type="date" value={date} min={issueDate} onChange={(e) => setDate(e.target.value)} className="num" />
            </Field>
            <Field>
              <FieldLabel htmlFor="payment-method">Zahlungsart</FieldLabel>
              <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethodValue)}>
                <SelectTrigger id="payment-method" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field>
            <FieldLabel htmlFor="payment-note">Notiz (optional)</FieldLabel>
            <Input id="payment-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="z. B. Abschlag 1 von 2" />
          </Field>

          {preview && (
            <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
              Danach: <span className={cn("font-medium", preview.tone)}>{preview.label}</span> <span className="num text-muted-foreground">– {preview.detail}</span>
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
              Abbrechen
            </Button>
            <Button type="submit" disabled={pending || !(value > 0)}>
              {pending && <Spinner />} Zahlung buchen
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <ConfirmRequestDialog request={confirmReq} pending={pending} onCancel={() => setConfirmReq(null)} onConfirm={() => save(true)} />
    </>
  );
}
