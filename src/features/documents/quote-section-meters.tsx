import { Meter, type MeterTone } from "@/components/ui/meter";
import type { WatchTone } from "@/features/documents/billing-progress";
import { cn } from "@/lib/utils";

const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const BAR: Record<WatchTone, MeterTone> = { ok: "accent", near: "warn", over: "over" };
const TEXT: Record<WatchTone, string> = { ok: "text-muted-foreground", near: "text-status-open", over: "text-status-overdue" };
const NOTE: Record<WatchTone, string | null> = { ok: null, near: "fast ausgeschöpft", over: "überschritten" };

export type SectionMeter = { key: string; title: string; unit: "HUR" | "DAY"; planned: number; billed: number; tone: WatchTone };

/**
 * Kontingente eines Angebots je Abschnitt: abgerechnet von angeboten, Balken bis 80 % Akzent, dann Amber, über 100 %
 * Rose, immer mit Text (DESIGN_PRINCIPLES §5). Im Dashboard („Laufende Projekte“) und auf der Projektseite gleich.
 */
export function QuoteSectionMeters({ sections }: { sections: SectionMeter[] }) {
  return (
    <ul className="space-y-2.5">
      {sections.map((s) => {
        const unit = s.unit === "DAY" ? "Tage" : "h";
        return (
          <li key={s.key} className="space-y-1">
            <div className="flex items-baseline gap-2 text-xs">
              <span className="num text-muted-foreground">{s.key}</span>
              <span className="min-w-0 flex-1 truncate">{s.title}</span>
              <span className={cn("num shrink-0", TEXT[s.tone])}>
                {num(s.billed)} von {num(s.planned)} {unit}
                {NOTE[s.tone] && <span className="ml-1">· {NOTE[s.tone]}</span>}
              </span>
            </div>
            <Meter value={s.billed} max={s.planned} tone={BAR[s.tone]} minVisible={3} label={`${s.key} ${s.title}: ${num(s.billed)} von ${num(s.planned)} ${unit} abgerechnet`} />
          </li>
        );
      })}
    </ul>
  );
}
