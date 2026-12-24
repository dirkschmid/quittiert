"use client";

import { useFieldErrors } from "@/hooks/use-field-errors";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import type { DocumentDraft } from "@/features/documents/types";
import { createRecurringFromDraft, type RecurringMeta } from "./actions";
import { RecurringMetaFields } from "./recurring-meta-fields";

const firstOfNextMonth = () => {
  const d = new Date();
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-01`;
};

/** Aktuellen Rechnungsentwurf als Abo-Vorlage speichern. Der Entwurf selbst bleibt unverändert. */
export function SaveAsRecurringDialog({ open, onOpenChange, draft, customerName }: { open: boolean; onOpenChange: (o: boolean) => void; draft: DocumentDraft; customerName: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [meta, setMeta] = useState<RecurringMeta>(() => ({
    name: draft.subject || (customerName ? `Abo ${customerName}` : ""),
    interval: "MONTHLY",
    nextRunDate: firstOfNextMonth(),
    endDate: "",
    autoFinalize: false,
    active: true,
  }));
  const [errors, setErrors] = useFieldErrors(meta, { nextRunDate: ["endDate"] });

  const save = () =>
    startTransition(async () => {
      const res = await createRecurringFromDraft(draft, meta);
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
          <DialogTitle>Als Abo speichern</DialogTitle>
          <DialogDescription>Kunde, Positionen und Texte dieser Rechnung werden zur Vorlage. Zu jedem Stichtag entsteht eine neue Rechnung mit eigener Nummer.</DialogDescription>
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
