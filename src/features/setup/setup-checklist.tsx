import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { IconChip } from "@/components/ui/icon-chip";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";
import { HideChecklistButton } from "./hide-button";
import type { SetupStep } from "./checklist";
import { SampleDataOffer } from "@/features/sample-data/sample-data-button";

/** Erste Schritte einer neuen Installation, im Stil des Monatsabschlusses: offene Punkte führen direkt hin. */
export function SetupChecklist({ steps, welcome, sampleOffer }: { steps: SetupStep[]; welcome: boolean; sampleOffer?: boolean }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="flex flex-col gap-4 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:gap-8">
          <div className="flex shrink-0 items-start gap-3 md:w-60">
            {welcome ? <IconChip icon={Sparkles} /> : <ProgressRing value={done} max={steps.length} label={`Erste Schritte: ${done} von ${steps.length} erledigt`} />}
            <div className="min-w-0">
              <p className="font-heading text-base font-semibold">{welcome ? "Willkommen bei quittiert" : "Erste Schritte"}</p>
              <p className="num text-sm text-muted-foreground">
                {done} von {steps.length} erledigt
              </p>
              <HideChecklistButton />
            </div>
          </div>
          <ul className="grid grid-cols-1 flex-1 gap-x-8 gap-y-1 sm:grid-cols-2">
            {steps.map((s) => (
              <li key={s.id}>
                <Link href={s.href} className="-mx-2 flex items-start gap-2.5 rounded-md px-2 py-1.5 outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring">
                  {s.done ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-paid" aria-label="erledigt" />
                  ) : (
                    <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" aria-label="offen" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm", s.done ? "text-muted-foreground" : "font-medium")}>{s.title}</span>
                    {!s.done && <span className="block text-xs text-muted-foreground">{s.detail}</span>}
                  </span>
                  {!s.done && <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" aria-hidden />}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {sampleOffer && <SampleDataOffer />}
      </CardContent>
    </Card>
  );
}
