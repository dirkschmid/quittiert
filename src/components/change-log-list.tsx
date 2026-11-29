"use client";

import { History } from "lucide-react";
import { Disclosure } from "@/components/disclosure";
import { HelpHint } from "@/components/help/help-hint";
import { formatDateTimeShort } from "@/lib/format";
import { accountLabel } from "@/lib/skr03";
import type { ChangeLogView } from "@/lib/server/change-log-query";

const ACTION: Record<string, string> = { book: "Verbucht", update: "Geändert", create: "Zahlung erfasst", delete: "Zahlung entfernt" };
const STATUS: Record<string, string> = { INBOX: "zu prüfen", CLARIFY: "Klärungsbedarf", BOOKED: "verbucht" };
const amountFields = new Set(["grossAmount", "netAmount", "taxAmount", "amount"]);

function value(field: string, v: string | null) {
  if (v == null) return "leer";
  if (field === "skr03Account") return accountLabel(v) ?? v;
  if (field === "status") return STATUS[v] ?? v;
  if (field === "taxRate") return `${v} %`;
  if (amountFields.has(field)) return `${Number(v).toLocaleString("de-DE", { minimumFractionDigits: 2 })} €`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v.split("-").reverse().join(".");
  return v;
}

/** Eingeklapptes Änderungsprotokoll: ruhig, aber jederzeit nachvollziehbar (GoBD). */
export function ChangeLogList({ entries, title = "Änderungsprotokoll" }: { entries: ChangeLogView[]; title?: string }) {
  if (!entries.length) return null;
  return (
    <Disclosure title={title} icon={History} summary={`${entries.length} ${entries.length === 1 ? "Eintrag" : "Einträge"}, zuletzt ${formatDateTimeShort(entries[0].createdAt)}`}>
      <ol className="space-y-4 text-sm">
        {entries.map((e) => (
          <li key={e.id} className="space-y-1">
            <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
              <span className="num">{formatDateTimeShort(e.createdAt)}</span> · {ACTION[e.action] ?? e.action} · {e.channel} · {e.actor}
            </p>
            {e.filedPeriod && (
              <p className="flex items-center gap-1 text-xs text-status-overdue">
                Betrifft die gemeldete Voranmeldung {e.filedPeriod} <HelpHint id="voranmeldung-abgegeben" />
              </p>
            )}
            <ul className="space-y-0.5">
              {e.changes.map((c) => (
                <li key={c.field} className="flex flex-wrap gap-x-1.5">
                  <span className="text-muted-foreground">{c.label}:</span>
                  {c.from != null && e.action !== "book" && <span className="num text-muted-foreground line-through">{value(c.field, c.from)}</span>}
                  {c.to != null && <span className="num">{value(c.field, c.to)}</span>}
                  {c.to == null && c.from != null && e.action === "update" && <span className="text-muted-foreground">leer</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Disclosure>
  );
}
