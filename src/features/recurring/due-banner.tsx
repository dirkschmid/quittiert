"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Repeat, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { runDueRecurring } from "./actions";

/** „2 fällige Abo-Rechnungen bereit zum Erstellen“ – ein Klick erzeugt alle. */
export function RecurringDueBanner({ count, showLink = true }: { count: number; showLink?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (count === 0) return null;
  const run = () =>
    startTransition(async () => {
      const res = await runDueRecurring();
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
      router.refresh();
    });
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-6 py-3.5 text-sm">
      <Repeat className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1 basis-48 font-medium">
        <span className="num">{count}</span> {count === 1 ? "fällige Abo-Rechnung" : "fällige Abo-Rechnungen"} bereit zum Erstellen
      </p>
      {showLink && (
        <Button variant="outline" size="sm" asChild>
          <Link href="/rechnungen/abos"><ArrowRight /> Ansehen</Link>
        </Button>
      )}
      <Button size="sm" variant="outline" onClick={run} disabled={pending}>
        {pending && <Spinner />} Jetzt erstellen
      </Button>
    </div>
  );
}
