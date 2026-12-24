import { Card, CardContent } from "@/components/ui/card";
import type { CalcResult } from "@/lib/calc";
import { formatCurrency } from "@/lib/format";

const pct = (v: number) => `${v.toLocaleString("de-DE")} %`;

function Row({ label, value, muted, strong }: { label: string; value: string; muted?: boolean; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${muted ? "text-muted-foreground" : ""} ${strong ? "font-medium" : ""}`}>
      <span className="min-w-0 text-sm break-words">{label}</span>
      <span className="num shrink-0 text-sm">{value}</span>
    </div>
  );
}

/** Live-Kalkulation – Werte stammen 1:1 aus lib/calc (identisch zu PDF und XRechnung). */
export function TotalsCard(props: TotalsProps) {
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="space-y-2 p-6">
        <TotalsRows {...props} />
      </CardContent>
    </Card>
  );
}

type TotalsProps = { calc: CalcResult; smallBusiness: boolean; estimate?: { label: string; value: string } | null; /** Angebot: Richtwerte, Optionen, Laufendes neben der Summe */ extras?: { label: string; value: string }[] };

/** Dieselben Zeilen ohne Karte, für die Summe mitten im Dokument */
export function TotalsRows({ calc, smallBusiness, estimate, extras = [] }: TotalsProps) {
  return (
    <>
        <Row label="Zwischensumme" value={formatCurrency(calc.subtotal)} />
        {calc.discountTotal > 0 && <Row label="Rabatt" value={`−${formatCurrency(calc.discountTotal)}`} muted />}
        <Row label="Summe netto" value={formatCurrency(calc.net)} strong />
        {smallBusiness ? (
          <Row label="USt. (§ 19 UStG)" value={formatCurrency(0)} muted />
        ) : (
          calc.taxes
            .filter((t) => t.rate > 0 || calc.taxes.length > 1)
            .map((t) => (
              <Row
                key={`${t.category}-${t.rate}`}
                label={t.rate > 0 ? `USt. ${pct(t.rate)} auf ${formatCurrency(t.base)}` : `0 % (${t.category}) auf ${formatCurrency(t.base)}`}
                value={formatCurrency(t.tax)}
                muted
              />
            ))
        )}
        <div className="mt-1 flex items-baseline justify-between border-t pt-3">
          <span className="text-sm font-semibold">Gesamt brutto</span>
          <span className="num text-2xl font-semibold tracking-tight">{formatCurrency(calc.gross)}</span>
        </div>
        {estimate && <Row label={estimate.label.replace(/^zzgl\. /, "")} value={estimate.value} muted />}
        {extras.length > 0 && (
          <div className="space-y-1.5 border-t pt-3">
            <p className="text-sm">Nicht in der Summe</p>
            {extras.map((x) => (
              <Row key={x.label} label={x.label} value={x.value} muted />
            ))}
          </div>
        )}
    </>
  );
}
