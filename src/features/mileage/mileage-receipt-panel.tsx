import Link from "next/link";
import { Car, Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReceiptHead, type Original } from "@/features/receipts/receipt-original";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/format";
import type { tripForReceipt } from "./queries";

type Trip = NonNullable<Awaited<ReturnType<typeof tripForReceipt>>>;

/** Statt des Erfassungsformulars: Eigenbelege für Fahrten sind festgeschrieben und nur zum Ansehen da. */
export function MileageReceiptPanel({ original, trip, number, sha256 }: { original: Original; trip: Trip; number: string; sha256: string }) {
  const rows: [string, string][] = [
    ["Datum der Fahrt", formatDate(trip.date)],
    ["Strecke", `${trip.startLocation} → ${trip.endLocation}`],
    ["Anlass", trip.purpose],
    ["Kilometer", `${trip.kilometers.toLocaleString("de-DE", { maximumFractionDigits: 1 })} km`],
    ["Satz", `${trip.ratePerKm.toLocaleString("de-DE", { minimumFractionDigits: 2 })} € je km`],
    ["Konto", "SKR03 4673 Reisekosten Fahrtkosten"],
  ];
  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <ReceiptHead original={original} title={number}>
        <Badge variant="success">
          <Check className="size-3" /> Verbucht
        </Badge>
      </ReceiptHead>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-6 max-md:p-4">
        <div className="space-y-1.5">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Car className="size-4" aria-hidden /> Eigenbeleg Fahrtkosten
          </p>
          <p className="num font-heading text-3xl font-medium tracking-[-0.04em]">{formatCurrency(trip.totalAmount)}</p>
        </div>
        <dl className="divide-y rounded-xl border text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-4 px-4 py-2.5">
              <dt className="w-32 shrink-0 text-muted-foreground">{k}</dt>
              <dd className="min-w-0 flex-1 break-words">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="flex gap-2 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Festgeschrieben und verbucht, ohne Vorsteuer. Betrag, Datum und Datei lassen sich nicht mehr ändern.
            <span className="num mt-1 block text-xs break-all">SHA-256 {sha256}</span>
          </span>
        </p>
        <div>
          <Button variant="outline" asChild>
            <Link href="/fahrten">Zu den Fahrten</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
