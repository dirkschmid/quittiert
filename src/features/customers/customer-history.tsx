"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { formatCurrency, formatDate } from "@/lib/format";
import type { CustomerHistory } from "./history";

/**
 * Verlauf auf der Kundenseite: Umsatz, Offenes, Zahlungsmoral und die letzten Angebote und Rechnungen. Die
 * vollständigen Listen bleiben unter Angebote und Rechnungen, über die Links nach dem Kunden gesucht.
 */
export function CustomerHistoryView({ data }: { data: CustomerHistory }) {
  if (data.recent.length === 0) return <p className="text-sm text-muted-foreground">Noch keine Angebote oder Rechnungen für diesen Kunden.</p>;

  const q = encodeURIComponent(data.search);
  const year = new Date().getFullYear();
  // „Umsatz“ war mehrdeutig (gestellt oder bezahlt? netto oder brutto?): darum ausgeschrieben
  const facts = [
    { label: `In Rechnung gestellt ${year}`, value: formatCurrency(data.netThisYear), hint: `netto, Rechnungsdatum ${year}` },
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
            <dd className="text-right @xs:text-left">
              <span className="num block text-sm font-semibold @xs:truncate">{f.value}</span>
              {f.hint && <span className={`num block text-xs leading-snug ${f.tone ?? "text-muted-foreground"}`}>{f.hint}</span>}
            </dd>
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
                <span className="num font-medium">
                  {formatCurrency(d.gross)} <span className="text-xs font-normal text-muted-foreground">brutto</span>
                </span>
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
