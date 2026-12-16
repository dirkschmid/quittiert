import { Meter, type MeterTone } from "@/components/ui/meter";
import type { WatchTone } from "@/features/documents/billing-progress";
import { CircleCheck, Hourglass, Receipt, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
/**
 * Stufen eines Kontingents, je mit Farbe, Text und Symbol (DESIGN_PRINCIPLES: Farbe trägt Bedeutung, nie nur Farbe):
 * im Rahmen (neutral), fast ausgeschöpft (Amber), ausgeschöpft und noch abzurechnen (dunkel: voll, jetzt abrechnen),
 * erledigt (Emerald: geleistet und berechnet), überschritten (Rose).
 */
type Stage = "ok" | "near" | "full" | "done" | "over";
const STAGE: Record<Stage, { bar: MeterTone; text: string; icon: LucideIcon | null }> = {
  ok: { bar: "accent", text: "text-muted-foreground", icon: null },
  near: { bar: "warn", text: "text-status-open", icon: Hourglass },
  full: { bar: "accent", text: "font-medium text-foreground", icon: Receipt },
  done: { bar: "done", text: "text-status-paid", icon: CircleCheck },
  over: { bar: "over", text: "text-status-overdue", icon: TriangleAlert },
};

/** Gleich, wie angezeigt: Steht „3 von 3“ da (eine Nachkommastelle), ist das Kontingent voll */
const same = (a: number, b: number) => num(a) === num(b);

export function stageOf(tone: WatchTone, value: number, planned: number, billed: number, tracked: boolean): Stage {
  // Mehr abgerechnet als angeboten bleibt „überschritten“, auch wenn die erfasste Zeit genau passt
  const overBilled = billed > planned && !same(billed, planned);
  if (tone === "over" && (!same(value, planned) || overBilled)) return "over";
  if (planned > 0 && same(value, planned)) return !tracked || same(billed, planned) ? "done" : "full";
  return tone === "near" ? "near" : "ok";
}

const noteOf = (stage: Stage, tracked: boolean) =>
  ({ ok: null, near: "fast ausgeschöpft", full: "ausgeschöpft, noch abrechnen", done: tracked ? "erledigt" : "abgerechnet", over: "überschritten" })[stage];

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
        const stage = stageOf(tone, value, s.planned, s.billed, tracked);
        const { bar, text, icon: Icon } = STAGE[stage];
        const note = noteOf(stage, tracked);
        return (
          <li key={s.key} className="space-y-1">
            {/* Reicht der Platz nicht, rutschen die Zahlen in eine eigene Zeile statt über den Titel */}
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
              <span className="num text-muted-foreground">{s.key}</span>
              {/* Umbrechen statt abschneiden (DESIGN_PRINCIPLES §7a) */}
              <span className="min-w-0 flex-1 basis-32">{s.title}</span>
              <span className={cn("num ml-auto inline-flex shrink-0 items-center gap-1", text)}>
                {Icon && <Icon className="size-3" aria-hidden />}
                {num(value)} von {num(s.planned)} {unit}
                {tracked && " erfasst"}
                {note && <span>· {note}</span>}
              </span>
            </div>
            <Meter value={value} max={s.planned} tone={bar} minVisible={3} label={`${s.key} ${s.title}: ${num(value)} von ${num(s.planned)} ${unit} ${tracked ? "erfasst" : "abgerechnet"}`} />
            {tracked && s.billed > 0 && <p className="num text-xs text-muted-foreground">davon {num(s.billed)} {unit} abgerechnet</p>}
          </li>
        );
      })}
    </ul>
  );
}
