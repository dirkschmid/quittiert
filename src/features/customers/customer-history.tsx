"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatDate } from "@/lib/format";
import { getCustomerHistory, type CustomerHistory } from "./history";

/**
 * Verlauf im Kundenfenster: Umsatz, Offenes, Zahlungsmoral und die letzten Angebote und Rechnungen. Wird erst beim
 * Öffnen geladen; die vollständigen Listen bleiben unter Angebote und Rechnungen, hier nach dem Kunden vorbelegt.
 */
export function CustomerHistorySection({ customerId }: { customerId: string }) {
  const [data, setData] = useState<CustomerHistory | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    getCustomerHistory(customerId).then((d) => alive && setData(d), () => alive && setData(null));
    return () => {
      alive = false;
    };
  }, [customerId]);

  if (data === undefined) return <Skeleton className="h-40 rounded-lg" aria-label="Verlauf wird geladen" />;
  if (data === null) return null;
  if (data.recent.length === 0) return <p className="text-sm text-muted-foreground">Noch keine Angebote oder Rechnungen für diesen Kunden.</p>;

  const q = encodeURIComponent(data.search);
  const facts = [
    { label: `Umsatz ${new Date().getFullYear()}`, value: formatCurrency(data.netThisYear), hint: "netto" },
    { label: "Offen", value: formatCurrency(data.open), hint: data.overdueCount ? `${formatCurrency(data.overdue)} überfällig` : null, tone: data.overdueCount ? "text-status-overdue" : undefined },
    { label: "Zahlt nach", value: data.avgPayDays != null ? `${data.avgPayDays} Tagen` : "–", hint: data.avgPayDays != null ? "im Schnitt" : "noch keine Zahlung" },
  ];
  return (
    // Container statt Bildschirmbreite: Das Kundenfenster ist auf dem Handy schmaler als der Bildschirm
    <div className="@container space-y-3">
      <dl className="grid grid-cols-1 gap-2 @xs:grid-cols-3">
        {facts.map((f) => (
          <div key={f.label} className="flex min-w-0 items-baseline justify-between gap-3 rounded-lg border px-2.5 py-2 @xs:block">
            <dt className="text-xs text-muted-foreground @xs:truncate">{f.label}</dt>
            <div className="text-right @xs:text-left">
              <dd className="num text-sm font-semibold @xs:truncate">{f.value}</dd>
              {f.hint && <dd className={`num text-xs leading-snug ${f.tone ?? "text-muted-foreground"}`}>{f.hint}</dd>}
            </div>
          </div>
        ))}
      </dl>
      <ul className="divide-y rounded-lg border">
        {data.recent.map((d) => (
          <li key={d.id}>
            <Link href={d.href} className="flex flex-col gap-1.5 px-3 py-2 text-sm outline-none hover:bg-accent/40 focus-visible:bg-accent/60 @xs:flex-row @xs:items-center @xs:gap-3">
              <span className="min-w-0 flex-1">
                <span className="num block font-medium">{d.number ?? "Entwurf"}</span>
                <span className="num block text-xs text-muted-foreground">
                  {d.type === "QUOTE" ? "Angebot" : d.type === "CANCELLATION" ? "Storno" : "Rechnung"} · {formatDate(d.issueDate)}
                </span>
              </span>
              <span className="flex shrink-0 items-center justify-between gap-2 @xs:flex-col @xs:items-end @xs:gap-1">
                <span className="num font-medium">{formatCurrency(d.gross)}</span>
                <StatusBadge status={d.status} kind={d.type} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link href={`/rechnungen?suche=${q}`} className="font-medium underline-offset-4 hover:underline">
          Alle Rechnungen <span className="num font-normal text-muted-foreground">({data.invoiceCount})</span>
        </Link>
        <Link href={`/angebote?suche=${q}`} className="font-medium underline-offset-4 hover:underline">
          Alle Angebote <span className="num font-normal text-muted-foreground">({data.quoteCount})</span>
        </Link>
      </p>
    </div>
  );
}
