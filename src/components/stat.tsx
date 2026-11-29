import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const TONES = { paid: "text-status-paid", open: "text-status-open", overdue: "text-status-overdue" } as const;

/**
 * Kennzahl in einer Karte, in der Schrift des Dashboards: Beschriftung in Versalien, Zahl in Space Grotesk.
 * Eine Kennzahl pro Karte, mit höchstens einem Satz Erklärung darunter (DESIGN_PRINCIPLES §5).
 */
export function Stat({ label, value, sub, tone, href }: { label: string; value: string; sub?: string; tone?: keyof typeof TONES; href?: string }) {
  const body = (
    <Card className={cn("py-0 shadow-none", href && "transition-colors hover:bg-accent/40")}>
      <CardContent className="p-3 sm:p-6">
        <p className="truncate text-[0.6875rem] font-semibold tracking-[0.09em] text-muted-foreground uppercase">{label}</p>
        <p className={cn("num font-heading mt-1.5 text-lg font-bold tracking-[-0.03em] sm:mt-2 sm:text-[1.65rem]", tone && TONES[tone])}>{value}</p>
        {sub && <p className="num mt-1 truncate text-[11px] text-muted-foreground sm:text-xs">{sub}</p>}
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
