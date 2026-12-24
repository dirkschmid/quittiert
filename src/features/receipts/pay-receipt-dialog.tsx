"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toDateInput, todayInput } from "@/lib/dates";
import { formatCurrency, formatDate } from "@/lib/format";
import { setReceiptPaid } from "./actions";

/** „Zahlung erfassen“ am Beleg: fragt wie bei Rechnungen erst nach dem Tag. Belege werden immer ganz bezahlt. */
export function PayReceiptDialog({ id, supplier, gross, receiptDate, trigger }: { id: string; supplier: string | null; gross: number; receiptDate: string | null; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayInput());
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await setReceiptPaid(id, true, date);
      if (!r.ok) return void toast.error(r.message);
      toast.success(r.message);
      setOpen(false);
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setDate(todayInput());
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Zahlung erfassen</DialogTitle>
            <DialogDescription>
              {supplier ?? "Beleg"} · <span className="num font-medium text-foreground">{formatCurrency(gross)}</span>
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor={`paid-${id}`}>Bezahlt am</FieldLabel>
            <Input id={`paid-${id}`} type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="num" />
            <p className="text-xs text-muted-foreground">Der Tag der Zahlung bestimmt, in welchem Jahr die Ausgabe zählt.</p>
          </Field>
          {receiptDate && toDateInput(receiptDate) !== date && (
            <Button type="button" variant="outline" size="sm" onClick={() => setDate(toDateInput(receiptDate))}>
              Belegdatum nehmen ({formatDate(receiptDate)})
            </Button>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Abbrechen
            </Button>
            <Button type="submit" disabled={pending || !date}>
              {pending && <Spinner />} Zahlung buchen
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
