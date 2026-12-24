"use client";

import { useFieldErrors } from "@/hooks/use-field-errors";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import type { RecurringMeta } from "@/features/recurring/actions";
import { RecurringMetaFields } from "@/features/recurring/recurring-meta-fields";
import { createRecurringFromQuote } from "./recurring-from-quote";
import type { QuoteSection } from "./structure";

const firstOfNextMonth = () => {
  const d = new Date();
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-01`;
};
const FROM_SECTION = { "": null, MONTH: "MONTHLY", QUARTER: "QUARTERLY", YEAR: "YEARLY" } as const;

/** Wiederkehrenden Abschnitt eines Angebots (z. B. Betreuung 200 € pro Monat) als Abo für wiederkehrende Rechnungen anlegen. */
export function QuoteRecurringDialog({
  open,
  onOpenChange,
  quoteId,
  section,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  quoteId: string;
  section: QuoteSection;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [meta, setMeta] = useState<RecurringMeta>(() => ({
    name: section.title || "Laufende Kosten",
    interval: FROM_SECTION[section.invoiceInterval] ?? (section.cycle === "YEAR" ? "YEARLY" : "MONTHLY"),
    nextRunDate: firstOfNextMonth(),
    endDate: "",
    autoFinalize: false,
    active: true,
  }));
  const [errors, setErrors] = useFieldErrors(meta, { nextRunDate: ["endDate"] });

  const save = () =>
    startTransition(async () => {
      const res = await createRecurringFromQuote(quoteId, section.key, meta);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.message);
        return;
      }
      toast.success(res.message, { action: { label: "Ansehen", onClick: () => router.push("/rechnungen/abos") } });
      onOpenChange(false);
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Als Abo anlegen</DialogTitle>
          <DialogDescription>
            {section.title}: Zu jedem Stichtag entsteht eine Rechnung für den Zeitraum ab dem Stichtag.
            {section.inAdvance ? " Das Angebot sieht Abrechnung im Voraus vor, der Stichtag ist der Beginn des Zeitraums." : ""}
          </DialogDescription>
        </DialogHeader>
        <RecurringMetaFields value={meta} onChange={setMeta} errors={errors} />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Abbrechen
          </Button>
          <Button onClick={save} disabled={pending}>
            {pending && <Spinner />} Abo anlegen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
