"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { FilePlus2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { formatCurrency, formatDate } from "@/lib/format";
import { todayInput } from "@/lib/dates";
import { createDownPaymentInvoice } from "./installment-actions";
import { planTotals, type PaymentPlan } from "./payment-plan";

export type InstallmentRef = { id: string; number: string | null; installmentKind: string | null; installmentNo: number | null; finalized: boolean; issueDate: string; net: number };

/** „2 von 3 Abschlägen gestellt“: festgeschriebene Abschlagsrechnungen gegenüber dem Plan */
export const installmentSummary = (plan: PaymentPlan, installments: InstallmentRef[]) => {
  const issued = installments.filter((x) => x.installmentKind === "DOWN" && x.finalized).length;
  const final = installments.some((x) => x.installmentKind === "FINAL" && x.finalized);
  return final ? "Schlussrechnung gestellt" : `${issued} von ${plan.rates.length} ${plan.rates.length === 1 ? "Abschlag" : "Abschlägen"} gestellt`;
};

/**
 * Zahlungsplan im festgeschriebenen Angebot: je Abschlag der Stand (offen, Entwurf, gestellt) und der Knopf zum
 * Stellen, darunter die Schlussrechnung. `finalAction` ist der Knopf für die Schlussrechnung (gegliederte Angebote
 * öffnen den Abrechnen-Dialog, einfache erstellen sie direkt).
 */
export function PaymentPlanCard({
  quoteId,
  plan,
  quoteNet,
  installments,
  canIssue,
  finalAction,
}: {
  quoteId: string;
  plan: PaymentPlan;
  quoteNet: number;
  /** Abschlags- und Schlussrechnungen aus diesem Angebot, ohne stornierte */
  installments: InstallmentRef[];
  canIssue: boolean;
  /** Knopf für die Schlussrechnung; `primary`: alle Abschläge sind gestellt, sie ist der nächste Schritt */
  finalAction: (primary: boolean) => React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const { rates, rest } = planTotals(plan, quoteNet);
  const today = todayInput();
  const finalInvoice = installments.find((x) => x.installmentKind === "FINAL");
  const downOf = (no: number) => installments.find((x) => x.installmentKind === "DOWN" && x.installmentNo === no);
  const drafts = installments.some((x) => !x.finalized);
  // Hervorgehoben ist nur der nächste Schritt: der erste offene Abschlag (DESIGN_PRINCIPLES: eine Hauptaktion)
  const next = plan.rates.findIndex((_, i) => !downOf(i + 1));

  const issue = (i: number) =>
    start(async () => {
      const res = await createDownPaymentInvoice(quoteId, i);
      if (res.ok && res.data) {
        toast.success(res.message);
        router.push(`/rechnungen/${res.data.id}`);
      } else toast.error(res.message);
    });

  const invoiceLink = (x: InstallmentRef) => (
    <Button variant="outline" size="sm" asChild>
      <Link href={`/rechnungen/${x.id}`}>{x.finalized ? <span className="num">{x.number}</span> : "Entwurf öffnen"}</Link>
    </Button>
  );

  return (
    <Card id="zahlungsplan" className="scroll-mt-20 gap-4 shadow-none" data-section="payment-plan">
      <CardHeader>
        <CardTitle>Zahlungsplan</CardTitle>
        <CardDescription>{installmentSummary(plan, installments)}. Die Schlussrechnung enthält alle Leistungen und zieht die gestellten Abschläge ab.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="divide-y rounded-lg border">
          {plan.rates.map((r, i) => {
            const inv = downOf(i + 1);
            const due = !inv && r.due && r.due <= today;
            return (
              <li key={i} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
                <div className="min-w-0 text-sm">
                  <span className="font-medium">{i + 1}. Abschlag</span> {r.label}
                  <span className="block text-xs text-muted-foreground">
                    <span className="num">{formatCurrency(rates[i])}</span> netto
                    {inv?.finalized && <>, gestellt am {formatDate(inv.issueDate)}</>}
                    {inv && !inv.finalized && <>, Entwurf</>}
                    {!inv && r.due && <span className={due ? "text-status-overdue" : undefined}>, {due ? "fällig seit" : "Erinnerung ab"} {formatDate(r.due)}</span>}
                  </span>
                </div>
                {inv ? (
                  invoiceLink(inv)
                ) : (
                  <Button size="sm" variant={i === next ? "default" : "outline"} disabled={!canIssue || pending || !!finalInvoice} onClick={() => issue(i)}>
                    {pending ? <Spinner /> : <FilePlus2 />} Abschlag stellen
                  </Button>
                )}
              </li>
            );
          })}
          <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
            <div className="min-w-0 text-sm">
              <span className="font-medium">Schlussrechnung</span> {plan.finalLabel}
              <span className="block text-xs text-muted-foreground">
                laut Angebot Rest <span className="num">{formatCurrency(rest)}</span> netto
                {finalInvoice && (finalInvoice.finalized ? <>, gestellt am {formatDate(finalInvoice.issueDate)}</> : <>, Entwurf</>)}
              </span>
            </div>
            {finalInvoice ? invoiceLink(finalInvoice) : canIssue && !drafts ? finalAction(next === -1) : null}
          </li>
        </ol>
        {!finalInvoice && drafts && <p className="mt-2 text-xs text-muted-foreground">Die Schlussrechnung ist möglich, sobald kein Entwurf mehr offen ist.</p>}
      </CardContent>
    </Card>
  );
}
