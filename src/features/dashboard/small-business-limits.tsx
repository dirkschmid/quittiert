import Link from "next/link";
import { Landmark } from "lucide-react";
import { HelpHint } from "@/components/help/help-hint";
import { Card, CardContent } from "@/components/ui/card";
import { IconChip } from "@/components/ui/icon-chip";
import { Meter, type MeterTone } from "@/components/ui/meter";
import { formatCurrency } from "@/lib/format";
import type { DashboardData } from "./types";

const TONE = { ok: "accent", warn: "warn", exceeded: "over" } as const satisfies Record<string, MeterTone>;

function Bar({ label, revenue, limit, state }: { label: string; revenue: number; limit: number; state: keyof typeof TONE }) {
  return (
    <div className="min-w-0 flex-1 space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="num">
          <span className="font-medium">{formatCurrency(revenue)}</span> <span className="text-muted-foreground">von {formatCurrency(limit)}</span>
        </span>
      </div>
      <Meter role="meter" value={revenue} max={limit} tone={TONE[state]} mark={0.8} label={label} />
    </div>
  );
}

/** Kleinunternehmer: wie nah du an den Umsatzgrenzen bist, ruhig und auf einen Blick. */
export function SmallBusinessLimits({ limits }: { limits: NonNullable<DashboardData["smallBusinessLimits"]> }) {
  const tight = limits.prior.state !== "ok" || limits.current.state !== "ok";
  return (
    <Card className="@container gap-0 py-0 shadow-none">
      <CardContent className="flex flex-col gap-4 p-6 @2xl:flex-row @2xl:items-center @2xl:gap-8">
        <div className="flex shrink-0 items-center gap-1 @2xl:w-56">
          <IconChip icon={Landmark} className="mr-1.5" />
          <Link href="/berichte" className="text-sm font-medium underline-offset-4 hover:underline">
            Kleinunternehmer-Grenzen
          </Link>
          <HelpHint id="kleinunternehmer-grenzen" />
        </div>
        <Bar label={`Umsatz ${limits.year - 1}`} revenue={limits.prior.revenue} limit={limits.prior.limit} state={limits.prior.state} />
        <Bar label={`Umsatz ${limits.year}`} revenue={limits.current.revenue} limit={limits.current.limit} state={limits.current.state} />
      </CardContent>
      {tight && <p className="border-t px-6 py-3 text-sm text-status-open">Es wird knapp. Sprich mit deiner Steuerberatung, bevor du die Grenze überschreitest.</p>}
    </Card>
  );
}
