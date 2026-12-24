"use client";

import { useState } from "react";
import { BadgeCheck, Code2, FileText, TriangleAlert } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { EInvoice, EInvoiceConsistency, EInvoiceParty } from "@/lib/einvoice";
import { formatCurrency, formatDate } from "@/lib/format";
import { formatIban } from "@/lib/validation";
import { unitLabel } from "@/lib/units";
import { cn } from "@/lib/utils";
import { DocumentViewer } from "./document-viewer";

type Mode = "pdf" | "visual" | "xml";

/**
 * Linke Seite der Belegerfassung für E-Rechnungen. Reine XML wird als lesbare Rechnung
 * dargestellt (umschaltbar auf den Quelltext); bei ZUGFeRD gibt es zusätzlich das PDF.
 */
export function EInvoicePane({
  src,
  mime,
  available,
  format,
  einvoice,
}: {
  src: string;
  mime: string;
  available: boolean;
  format: string;
  einvoice: { xml: string; data: EInvoice; consistency: EInvoiceConsistency };
}) {
  const hasPdf = mime === "application/pdf";
  const [mode, setMode] = useState<Mode>(hasPdf ? "pdf" : "visual");

  return (
    <div className="flex h-full min-h-0 flex-col bg-muted/50 dark:bg-background">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
        <VerifiedBadge ok={einvoice.consistency.ok} format={format} problems={einvoice.consistency.problems} />
        <ToggleGroup type="single" variant="outline" size="sm" value={mode} onValueChange={(v) => v && setMode(v as Mode)} aria-label="Ansicht" className="ml-auto">
          {hasPdf && (
            <ToggleGroupItem value="pdf" className="gap-1.5 px-2.5 text-xs">
              <FileText className="size-3.5" /> PDF
            </ToggleGroupItem>
          )}
          <ToggleGroupItem value="visual" className="gap-1.5 px-2.5 text-xs">
            <FileText className="size-3.5" /> Lesbar
          </ToggleGroupItem>
          <ToggleGroupItem value="xml" className="gap-1.5 px-2.5 text-xs">
            <Code2 className="size-3.5" /> XML
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="min-h-0 flex-1">
        {mode === "pdf" ? (
          <DocumentViewer src={src} mime={mime} available={available} />
        ) : mode === "visual" ? (
          <div tabIndex={0} role="region" aria-label="E-Rechnung, lesbar" className="h-full overflow-auto p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:p-6">
            <InvoiceSheet e={einvoice.data} />
          </div>
        ) : (
          <pre tabIndex={0} role="region" aria-label="E-Rechnung, XML" className="h-full overflow-auto p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset font-mono text-xs leading-relaxed whitespace-pre text-foreground/90">{einvoice.xml}</pre>
        )}
      </div>
    </div>
  );
}

export function VerifiedBadge({ ok, format, problems }: { ok: boolean; format: string; problems: string[] }) {
  return ok ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-status-paid-bg px-2.5 py-1 text-xs font-medium text-status-paid">
      <BadgeCheck className="size-3.5" aria-hidden /> E-Rechnung (100 % verifiziert ausgelesen) · {format}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-status-open-bg px-2.5 py-1 text-xs font-medium text-status-open" title={problems.join("\n")}>
      <TriangleAlert className="size-3.5" aria-hidden /> E-Rechnung ausgelesen, Summen bitte prüfen · {format}
    </span>
  );
}

/** Lesbare Rechnung im Stil eines A4-Blatts – nur aus den strukturierten Daten. */
function InvoiceSheet({ e }: { e: EInvoice }) {
  const date = (v: string | null) => (v ? formatDate(v) : "–");
  const money = (v: number) => formatCurrency(v).replace("€", e.currency === "EUR" ? "€" : e.currency);
  const meta: [string, string][] = [
    ["Rechnungsnummer", e.number || "–"],
    ["Rechnungsdatum", date(e.issueDate)],
    ...(e.serviceDateStart ? ([["Leistungsdatum", e.serviceDateEnd ? `${date(e.serviceDateStart)} – ${date(e.serviceDateEnd)}` : date(e.serviceDateStart)]] as [string, string][]) : []),
    ["Fällig am", date(e.dueDate)],
    ...(e.buyerReference ? ([["Käuferreferenz", e.buyerReference]] as [string, string][]) : []),
    ...(e.orderReference ? ([["Bestellnummer", e.orderReference]] as [string, string][]) : []),
  ];
  return (
    <article className="mx-auto max-w-3xl rounded-md bg-white p-8 max-sm:p-4 text-[13px] leading-relaxed text-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_8px_24px_-6px_rgba(15,23,42,0.14)] ring-1 ring-black/5">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <Party label="Rechnungssteller" p={e.seller} strong />
        <div className="sm:text-right">
          <p className="text-xl font-semibold text-slate-900">{e.isCreditNote ? "Gutschrift" : "Rechnung"}</p>
          <p className="text-xs text-slate-500">Typ {e.typeCode}</p>
        </div>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Party label="Rechnungsempfänger" p={e.buyer} />
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 self-start text-xs">
          {meta.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-slate-500">{k}</dt>
              <dd className="num text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <table className="mt-8 w-full table-fixed border-collapse text-xs">
        <thead>
          <tr className="border-b-2 border-slate-800 text-left text-[11px] tracking-wide text-slate-600 uppercase">
            <th className="w-8 py-2 pr-2">Pos.</th>
            <th className="py-2 pr-2">Bezeichnung</th>
            <th className="w-20 max-sm:hidden py-2 pr-2 text-right">Menge</th>
            <th className="w-24 max-sm:hidden py-2 pr-2 text-right">Einzelpreis</th>
            <th className="w-14 max-sm:hidden py-2 pr-2 text-right">USt.</th>
            <th className="w-24 py-2 text-right">Netto</th>
          </tr>
        </thead>
        <tbody>
          {e.lines.map((l, i) => (
            <tr key={`${l.id}-${i}`} className="border-b border-slate-200 align-top">
              <td className="num py-2 pr-2 text-slate-500">{l.id || i + 1}</td>
              <td className="py-2 pr-2">
                <p className="font-medium">{l.name}</p>
                {l.description && <p className="whitespace-pre-line text-slate-500">{l.description}</p>}
                {/* Handy: sechs Spalten passen nicht, Menge, Preis und Steuer stehen unter der Bezeichnung */}
                <p className="num mt-0.5 text-slate-500 sm:hidden">
                  {l.quantity.toLocaleString("de-DE", { maximumFractionDigits: 4 })} {unitLabel(l.unitCode)} × {money(l.unitPrice)} · {l.taxRate.toLocaleString("de-DE")} % USt.
                </p>
              </td>
              <td className="num py-2 pr-2 text-right whitespace-nowrap max-sm:hidden">
                {l.quantity.toLocaleString("de-DE", { maximumFractionDigits: 4 })} {unitLabel(l.unitCode)}
              </td>
              <td className="num py-2 pr-2 text-right whitespace-nowrap max-sm:hidden">{money(l.unitPrice)}</td>
              <td className="num py-2 pr-2 text-right max-sm:hidden">{l.taxRate.toLocaleString("de-DE")} %</td>
              <td className="num py-2 text-right whitespace-nowrap">{money(l.net)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex justify-end">
        <dl className="w-72 text-xs">
          <Row label="Summe netto" value={money(e.totals.net)} />
          {e.taxes.map((t) => (
            <Row
              key={`${t.category}-${t.rate}`}
              label={t.tax ? `USt. ${t.rate.toLocaleString("de-DE")} % auf ${money(t.base)}` : `${t.category === "E" ? "Steuerfrei" : `Kategorie ${t.category}`} (${money(t.base)})`}
              value={money(t.tax)}
              muted
            />
          ))}
          <div className="mt-1 flex justify-between border-t-2 border-slate-800 pt-1.5 text-sm font-semibold">
            <dt>Rechnungsbetrag</dt>
            <dd className="num">{money(e.totals.gross)}</dd>
          </div>
          {e.totals.prepaid > 0 && <Row label="bereits gezahlt" value={`− ${money(e.totals.prepaid)}`} muted />}
          {e.totals.payable !== e.totals.gross && <Row label="Zahlbetrag" value={money(e.totals.payable)} />}
        </dl>
      </div>

      {e.taxes.some((t) => t.exemptionReason) && (
        <p className="mt-4 text-xs text-slate-500">{e.taxes.map((t) => t.exemptionReason).filter(Boolean).join(" · ")}</p>
      )}
      {e.notes.length > 0 && <p className="mt-4 text-xs whitespace-pre-line text-slate-600">{e.notes.join("\n")}</p>}

      <footer className="mt-8 grid grid-cols-1 gap-4 border-t border-slate-300 pt-4 text-xs sm:grid-cols-2">
        <div>
          <p className="mb-1 font-semibold text-slate-900">Zahlung</p>
          {e.payment.iban ? (
            <>
              <p className="num">IBAN {formatIban(e.payment.iban)}</p>
              {e.payment.bic && <p className="num">BIC {e.payment.bic}</p>}
              {e.payment.accountName && <p>Inhaber {e.payment.accountName}</p>}
            </>
          ) : (
            <p className="text-slate-500">Keine Bankverbindung angegeben (Zahlungsart {e.payment.meansCode || "–"})</p>
          )}
          {e.payment.reference && <p className="num">Verwendungszweck {e.payment.reference}</p>}
        </div>
        <div>
          {e.payment.terms && <p className="whitespace-pre-line text-slate-600">{e.payment.terms}</p>}
          <p className={cn("break-all text-slate-500", e.payment.terms && "mt-2")}>
            {e.syntax === "UBL" ? "UBL 2.1" : "UN/CEFACT CII"} · {e.customizationId || "ohne Spezifikationskennung"}
          </p>
        </div>
      </footer>
    </article>
  );
}

function Party({ label, p, strong }: { label: string; p: EInvoiceParty; strong?: boolean }) {
  return (
    <div className="min-w-0 text-xs">
      <p className="mb-1 text-[11px] tracking-wide text-slate-500 uppercase">{label}</p>
      <p className={cn("font-semibold text-slate-900", strong && "text-base")}>{p.name || "–"}</p>
      {p.street && <p>{p.street}</p>}
      {p.additionalStreet && <p>{p.additionalStreet}</p>}
      {(p.zip || p.city) && (
        <p>
          {[p.zip, p.city].filter(Boolean).join(" ")}
          {p.countryCode && p.countryCode !== "DE" ? `, ${p.countryCode}` : ""}
        </p>
      )}
      {p.vatId && <p className="num mt-1 text-slate-500">USt-IdNr. {p.vatId}</p>}
      {p.taxNumber && <p className="num text-slate-500">St.-Nr. {p.taxNumber}</p>}
      {(p.email || p.phone) && <p className="mt-1 text-slate-500">{[p.contactName, p.phone, p.email].filter(Boolean).join(" · ")}</p>}
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3 py-0.5", muted && "text-slate-500")}>
      <dt>{label}</dt>
      <dd className="num whitespace-nowrap">{value}</dd>
    </div>
  );
}
