"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { setMonthReceiptsConfirmed } from "./month-close-actions";

/** Bestätigt „Alle Belege da“ für den Monat; der Hinweis danach bietet „Rückgängig“ an. */
export function ConfirmReceiptsButton({ month, monthLabel }: { month: string; monthLabel: string }) {
  const [pending, startTransition] = useTransition();
  const run = (confirmed: boolean) =>
    startTransition(async () => {
      const r = await setMonthReceiptsConfirmed(month, confirmed);
      if (!r.ok) return void toast.error(r.message);
      if (confirmed) toast.success(`Alle Belege aus ${monthLabel} da`, { action: { label: "Rückgängig", onClick: () => run(false) } });
    });
  return (
    <Button variant="outline" size="sm" className="tap-target -my-1 h-7 shrink-0 px-2 text-xs" disabled={pending} onClick={() => run(true)}>
      {pending && <Spinner />} Bestätigen
    </Button>
  );
}
