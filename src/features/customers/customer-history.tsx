"use client";

import { CheckCircle2, CircleAlert, Clock, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { ListGroup } from "@/components/list/list-group";
import { ListRow } from "@/components/list/list-row";
import { describeDue } from "@/components/list/due";
import { StatusBadge } from "@/components/status-badge";
import { formatCurrency, formatDate } from "@/lib/format";
import type { CustomerHistory } from "./history";
import type { HistoryGroup, HistoryRow } from "./history-groups";

const TYPE: Record<HistoryRow["type"], string> = { QUOTE: "Angebot", INVOICE: "Rechnung", CANCELLATION: "Storno" };
const href = (d: HistoryRow) => `${d.type === "QUOTE" ? "/angebote" : "/rechnungen"}/${d.id}`;

/** Kennzahlen des Kunden; „Umsatz“ war mehrdeutig (gestellt oder bezahlt? netto oder brutto?), darum ausgeschrieben */
export function CustomerFacts({ data }: { data: CustomerHistory }) {
  const year = new Date().getFullYear();
  const facts = [
    { label: `In Rechnung gestellt ${year}`, value: formatCurrency(data.netThisYear), hint: `netto, Rechnungsdatum ${year}` },
    { label: "Offen", value: formatCurrency(data.open), hint: data.overdueCount ? `${formatCurrency(data.overdue)} überfällig` : null, tone: data.overdueCount ? "text-status-overdue" : undefined },
    { label: "Zahlt nach", value: data.avgPayDays != null ? `${data.avgPayDays} Tagen` : "–", hint: data.avgPayDays != null ? "im Schnitt" : "noch keine Zahlung" },
  ];
  return (
    // Handy: je Kennzahl eine Zeile (Beschriftung links, Wert rechts), ab sm drei Kästen nebeneinander
    <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {facts.map((f) => (
        <div key={f.label} className="flex min-w-0 items-baseline justify-between gap-3 rounded-lg border px-2.5 py-2 sm:block">
          <dt className="text-xs text-muted-foreground">{f.label}</dt>
          <dd className="text-right sm:text-left">
            <span className="num block text-sm font-semibold">{f.value}</span>
            {f.hint && <span className={`num block text-xs leading-snug ${f.tone ?? "text-muted-foreground"}`}>{f.hint}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Row({ d }: { d: HistoryRow }) {
  // Wann es weitergeht: Fälligkeit bei offenen Rechnungen, Gültigkeit bei Angeboten ohne Antwort, sonst das Datum
  const due =
    d.status === "DRAFT" ? null : d.type === "INVOICE" && ["OPEN", "OVERDUE", "PARTIALLY_PAID"].includes(d.status) ? describeDue(d.dueDate) : d.type === "QUOTE" && d.status === "OPEN" ? describeDue(d.validUntil, { quote: true }) : null;
  // Wichtiges zuerst: Die Zeile wird bei wenig Platz hinten abgeschnitten, die Nummer steht auch auf der Seite dahinter
  const subtitle = [TYPE[d.type], d.olderVersions > 0 ? `${d.olderVersions} ältere ${d.olderVersions === 1 ? "Fassung" : "Fassungen"}` : null, d.project, d.subject ? d.number : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <ListRow
      href={href(d)}
      // Der Betreff sagt, worum es geht; die Nummer steht darunter (DESIGN_PRINCIPLES §1a)
      title={d.subject || d.number || "Entwurf"}
      subtitle={subtitle}
      meta={due?.text ?? formatDate(d.issueDate)}
      metaTone={due?.tone ?? "neutral"}
      amount={formatCurrency(d.gross)}
      amountNote="brutto"
      status={<StatusBadge status={d.status} kind={d.type} />}
    />
  );
}

const GROUPS: Record<HistoryGroup["key"], { title: string; icon: React.ElementType }> = {
  todo: { title: "Offen", icon: Clock },
  running: { title: "Angenommen", icon: ThumbsUp },
  done: { title: "Erledigt", icon: CheckCircle2 },
};

/**
 * Angebote und Rechnungen des Kunden nach Stand (history-groups.ts) mit den Listenbausteinen der App: Offenes oben,
 * Erledigtes eingeklappt. Muss in einer Karte mit `p-0` liegen. Die vollständigen Listen bleiben unter Angebote und
 * Rechnungen, über die Links nach dem Kunden gesucht.
 */
export function CustomerHistoryView({ data }: { data: CustomerHistory }) {
  const q = encodeURIComponent(data.search);
  return (
    <>
      {data.groups.length === 0 ? (
        <p className="border-t px-4 py-6 text-sm text-muted-foreground sm:px-6">Noch keine Angebote oder Rechnungen für diesen Kunden.</p>
      ) : (
        <div className="border-t">
          {data.groups.map((g) => {
            const overdue = g.rows.some((r) => r.status === "OVERDUE");
            return (
              <ListGroup
                key={g.key}
                title={GROUPS[g.key].title}
                count={g.rows.length + g.hidden}
                tone={g.key === "todo" ? (overdue ? "overdue" : "open") : g.key === "running" ? "draft" : "paid"}
                icon={g.key === "todo" && overdue ? CircleAlert : GROUPS[g.key].icon}
                defaultOpen={g.key !== "done"}
              >
                {g.rows.map((d) => (
                  <Row key={d.id} d={d} />
                ))}
                {g.hidden > 0 && (
                  <li className="border-t px-4 py-3 text-sm text-muted-foreground sm:px-6">
                    {g.hidden} ältere stehen unter „Alle Rechnungen“ und „Alle Angebote“.
                  </li>
                )}
              </ListGroup>
            );
          })}
        </div>
      )}
      <p className="flex flex-wrap gap-x-4 gap-y-1 border-t px-4 py-3 text-sm sm:px-6">
        <Link href={`/rechnungen?suche=${q}`} className="font-medium underline-offset-4 hover:underline">
          Alle Rechnungen <span className="num font-normal text-muted-foreground">({data.invoiceCount})</span>
        </Link>
        <Link href={`/angebote?suche=${q}`} className="font-medium underline-offset-4 hover:underline">
          Alle Angebote <span className="num font-normal text-muted-foreground">({data.quoteCount})</span>
        </Link>
      </p>
    </>
  );
}
