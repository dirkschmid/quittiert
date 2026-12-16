import { Meter, type MeterTone } from "@/components/ui/meter";
import type { WatchTone } from "@/features/documents/billing-progress";
import { cn } from "@/lib/utils";

const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const BAR: Record<WatchTone, MeterTone> = { ok: "accent", near: "warn", over: "over" };
const TEXT: Record<WatchTone, string> = { ok: "text-muted-foreground", near: "text-status-open", over: "text-status-overdue" };
const NOTE: Record<WatchTone, string | null> = { ok: null, near: "fast ausgeschöpft", over: "überschritten" };
/** Genau erreicht ist nicht „fast“: 3 von 3 h heißt ausgeschöpft (auf die angezeigten zwei Stellen genau) */
const note = (tone: WatchTone, value: number, planned: number) => (tone === "near" && planned > 0 && Math.abs(value - planned) < 0.005 ? "ausgeschöpft" : NOTE[tone]);

export type SectionMeter = { key: string; title: string; unit: "HUR" | "DAY"; planned: number; billed: number; tone: WatchTone; tracked?: number; trackedTone?: WatchTone };

/**
 * Kontingente eines Angebots je Abschnitt: abgerechnet von angeboten, Balken bis 80 % Akzent, dann Amber, über 100 %
 * Rose, immer mit Text (DESIGN_PRINCIPLES §5). Im Dashboard („Laufende Projekte“) und auf der Projektseite gleich.
 * Mit `tracked` (Projektseite) misst der Balken die erfasste Zeit, „abgerechnet“ steht als Zahl dabei.
 */
export function QuoteSectionMeters({ sections, tracked = false }: { sections: SectionMeter[]; tracked?: boolean }) {
  return (
    <ul className="space-y-2.5">
      {sections.map((s) => {
        const unit = s.unit === "DAY" ? "Tage" : "h";
        const value = tracked ? (s.tracked ?? 0) : s.billed;
        const tone = tracked ? (s.trackedTone ?? s.tone) : s.tone;
        return (
          <li key={s.key} className="space-y-1">
            {/* Reicht der Platz nicht, rutschen die Zahlen in eine eigene Zeile statt über den Titel */}
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
              <span className="num text-muted-foreground">{s.key}</span>
              {/* Umbrechen statt abschneiden (DESIGN_PRINCIPLES §7a) */}
              <span className="min-w-0 flex-1 basis-32">{s.title}</span>
              <span className={cn("num ml-auto shrink-0", TEXT[tone])}>
                {num(value)} von {num(s.planned)} {unit}
                {tracked && " erfasst"}
                {note(tone, value, s.planned) && <span className="ml-1">· {note(tone, value, s.planned)}</span>}
              </span>
            </div>
            <Meter value={value} max={s.planned} tone={BAR[tone]} minVisible={3} label={`${s.key} ${s.title}: ${num(value)} von ${num(s.planned)} ${unit} ${tracked ? "erfasst" : "abgerechnet"}`} />
            {tracked && s.billed > 0 && <p className="num text-xs text-muted-foreground">davon {num(s.billed)} {unit} abgerechnet</p>}
          </li>
        );
      })}
    </ul>
  );
}
