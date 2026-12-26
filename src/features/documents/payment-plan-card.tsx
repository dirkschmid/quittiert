"use client";

import Link from "next/link";
import { useState } from "react";
import { FilePlus2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatCurrency, formatDate } from "@/lib/format";
import { todayInput } from "@/lib/dates";
import { DownPaymentDialog, type DownPaymentTarget } from "./down-payment-dialog";
import { planStatus, rateNet, type PaymentPlan } from "./payment-plan";
import type { DocumentStatusValue } from "./types";

export type InstallmentRef = {
  id: string;
  number: string | null;
  installmentKind: string | null;
  installmentNo: number | null;
  finalized: boolean;
  issueDate: string;
  dueDate: string | null;
  net: number;
  gross: number;
  paid: number;
  effectiveStatus: DocumentStatusValue;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Abschläge im festgeschriebenen Angebot, mit oder ohne Zahlungsplan: je Abschlag der Stand (geplant, Entwurf, offen,
 * bezahlt), weitere Abschläge frei dazu, darunter die Schlussrechnung. `finalAction` ist der Knopf für die
 * Schlussrechnung (gegliederte Angebote öffnen den Abrechnen-Dialog, einfache erstellen sie direkt).
 */
export function PaymentPlanCard({
  quoteId,
  plan,
  quoteNet,
  billedNet,
  installments,
  canIssue,
  finalAction,
}: {
  quoteId: string;
  plan: PaymentPlan | null;
  quoteNet: number;
  /** Schon berechnet ohne die Schlussrechnung, netto: Abschläge und Teilrechnungen samt Entwürfen */
  billedNet: number;
  /** Abschlags- und Schlussrechnungen aus diesem Angebot, ohne stornierte */
  installments: InstallmentRef[];
  canIssue: boolean;
  /** Knopf für die Schlussrechnung */
  finalAction: React.ReactNode;
}) {
  const [target, setTarget] = useState<DownPaymentTarget | null>(null);
  const today = todayInput();
  const finalInvoice = installments.find((x) => x.installmentKind === "FINAL");
  const downs = installments.filter((x) => x.installmentKind === "DOWN").sort((a, b) => (a.installmentNo ?? 0) - (b.installmentNo ?? 0));
  const planned = plan?.rates ?? [];
  const rows = [
    ...planned.map((rate, i) => ({ no: i + 1, rate, inv: downs.find((x) => x.installmentNo === i + 1) })),
    ...downs.filter((x) => !x.installmentNo || x.installmentNo > planned.length).map((inv) => ({ no: inv.installmentNo, rate: null, inv })),
  ];
  const drafts = installments.some((x) => !x.finalized);
  const issued = installments.filter((x) => x.finalized);
  const issuedGross = r2(issued.reduce((s, x) => s + x.gross, 0));
  const paidGross = r2(issued.reduce((s, x) => s + Math.min(x.paid, x.gross), 0));
  // Was die Schlussrechnung laut Angebot übrig lässt: nach dem, was schon berechnet ist und noch im Plan steht
  const rest = r2(quoteNet - billedNet - rows.reduce((s, x) => s + (x.rate && !x.inv ? rateNet(x.rate, quoteNet) : 0), 0));
  const open = canIssue && !finalInvoice;

  const invoiceLink = (x: InstallmentRef) => (
    <Button variant="outline" size="sm" asChild>
      <Link href={`/rechnungen/${x.id}`}>{x.finalized ? <span className="num">{x.number}</span> : "Entwurf öffnen"}</Link>
    </Button>
  );
  /** Stand einer Rechnung unter ihrem Betrag; offen steht brutto da, so wie es auf dem Konto ankommt */
  const invoiceState = (x: InstallmentRef) =>
    x.finalized ? (
      <>
        , gestellt am {formatDate(x.issueDate)}
        {x.gross - x.paid > 0.004 && (
          <span className="block">
            Noch <span className="num">{formatCurrency(r2(x.gross - x.paid))}</span> brutto offen{x.dueDate && <>, fällig am {formatDate(x.dueDate)}</>}
          </span>
        )}
      </>
    ) : null;

  return (
    <Card id={plan ? "zahlungsplan" : "abschlaege"} className="scroll-mt-20 gap-4 shadow-none" data-section="payment-plan">
      <CardHeader>
        <CardTitle>{plan ? "Zahlungsplan" : "Abschläge"}</CardTitle>
        <CardDescription>
          {rows.length || finalInvoice
            ? `${planStatus(plan, installments, today).text}. Die Schlussrechnung enthält alle Leistungen und zieht die gestellten Abschläge ab.`
            : "Berechne vorab einen Teil, etwa bei Auftrag oder nach einem Zwischenstand. Die Schlussrechnung zieht ihn später ab."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {issued.length > 0 && (
          <dl className="grid grid-cols-3 gap-2 text-sm">
            {[
              ["Gestellt", issuedGross],
              ["Bezahlt", paidGross],
              ["Offen", r2(issuedGross - paidGross)],
            ].map(([name, amount]) => (
              <div key={name} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{name} brutto</dt>
                <dd className="num font-medium">{formatCurrency(amount as number)}</dd>
              </div>
            ))}
          </dl>
        )}
        {(rows.length > 0 || finalInvoice) && (
          <ol className="divide-y rounded-lg border">
            {rows.map(({ no, rate, inv }, i) => {
              const due = !inv && !finalInvoice && rate?.due && rate.due <= today;
              return (
                <li key={inv?.id ?? `plan-${i}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
                  <div className="min-w-0 text-sm">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>
                        <span className="font-medium">{no ? `${no}. Abschlag` : "Abschlag"}</span> {rate?.label}
                      </span>
                      {inv && <StatusBadge status={inv.effectiveStatus} kind="INVOICE" />}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      <span className="num">{formatCurrency(inv ? inv.net : rate ? rateNet(rate, quoteNet) : 0)}</span> netto
                      {inv && invoiceState(inv)}
                      {!inv && rate?.due && <span className={due ? "text-status-overdue" : undefined}>, {due ? "fällig seit" : "Erinnerung ab"} {formatDate(rate.due)}</span>}
                    </span>
                  </div>
                  {inv
                    ? invoiceLink(inv)
                    : open && (
                        <Button size="sm" variant="outline" onClick={() => setTarget({ rateIndex: i, rate })}>
                          <FilePlus2 /> Abschlag stellen
                        </Button>
                      )}
                </li>
              );
            })}
            <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
              <div className="min-w-0 text-sm">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    <span className="font-medium">Schlussrechnung</span> {plan?.finalLabel}
                  </span>
                  {finalInvoice && <StatusBadge status={finalInvoice.effectiveStatus} kind="INVOICE" />}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {finalInvoice ? (
                    <>
                      <span className="num">{formatCurrency(finalInvoice.net)}</span> netto{invoiceState(finalInvoice)}
                    </>
                  ) : quoteNet <= 0 ? (
                    "nach tatsächlichem Aufwand"
                  ) : rest > 0 ? (
                    <>
                      laut Angebot Rest <span className="num">{formatCurrency(rest)}</span> netto
                    </>
                  ) : (
                    "Laut Angebot bleibt kein Rest"
                  )}
                </span>
              </div>
              {finalInvoice ? invoiceLink(finalInvoice) : open && !drafts ? finalAction : null}
            </li>
          </ol>
        )}
        {!finalInvoice && drafts && <p className="text-xs text-muted-foreground">Die Schlussrechnung ist möglich, sobald kein Entwurf mehr offen ist.</p>}
        {open && (
          <Button size="sm" variant="outline" className="max-md:h-11" onClick={() => setTarget({ rateIndex: null, rate: null })}>
            <Plus /> {rows.length ? "Weiterer Abschlag" : "Abschlag stellen"}
          </Button>
        )}
      </CardContent>
      {target && <DownPaymentDialog quoteId={quoteId} quoteNet={quoteNet} billedNet={billedNet} target={target} onClose={() => setTarget(null)} />}
    </Card>
  );
}
