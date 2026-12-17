"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/format";
import { parseDecimal } from "@/lib/calc";
import { DEFAULT_PLAN, newPlanRate, planProblem, planTotals, type PaymentPlan, type PlanRate } from "../payment-plan";

/**
 * Zahlungsplan im Angebot: Abschläge in Prozent oder als Betrag (netto), je mit Anlass und optional einem Datum zur
 * Erinnerung; der Rest kommt mit der Schlussrechnung. Steht im Angebot unter der Summe.
 */
export function PaymentPlanField({ plan, quoteNet, onChange }: { plan: PaymentPlan | null; quoteNet: number; onChange: (plan: PaymentPlan | null) => void }) {
  if (!plan)
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Abschläge vor Projektende, etwa 30 % bei Auftrag. Die Schlussrechnung zieht sie später ab.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(DEFAULT_PLAN)}>
          <Plus /> Zahlungsplan anlegen
        </Button>
      </div>
    );

  const set = (i: number, patch: Partial<PlanRate>) => onChange({ ...plan, rates: plan.rates.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const { rates, down, rest } = planTotals(plan, quoteNet);
  const problem = planProblem(plan, quoteNet);

  return (
    <div className="space-y-4">
      <ol className="space-y-3">
        {plan.rates.map((r, i) => (
          <li key={i} className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg border p-3 sm:grid-cols-[2rem_minmax(0,1fr)_7rem_8rem_9.5rem_auto] sm:items-end">
            <span className="num col-span-2 text-xs text-muted-foreground sm:col-span-1 sm:pb-2.5">{i + 1}.</span>
            <Field className="col-span-2 sm:col-span-1">
              <FieldLabel htmlFor={`plan-label-${i}`}>Abschlag {i + 1}: Anlass</FieldLabel>
              <Input id={`plan-label-${i}`} value={r.label} maxLength={120} onChange={(e) => set(i, { label: e.target.value })} placeholder="z. B. bei Auftrag" />
            </Field>
            <Field>
              <FieldLabel htmlFor={`plan-kind-${i}`}>Art</FieldLabel>
              <Select value={r.kind} onValueChange={(v) => set(i, { kind: v as PlanRate["kind"], value: 0 })}>
                <SelectTrigger id={`plan-kind-${i}`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">Prozent</SelectItem>
                  <SelectItem value="amount">Betrag</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor={`plan-value-${i}`}>{r.kind === "percent" ? "Anteil in %" : "Betrag netto"}</FieldLabel>
              <Input
                id={`plan-value-${i}`}
                inputMode="decimal"
                className="num text-right"
                defaultValue={r.value ? r.value.toLocaleString("de-DE") : ""}
                key={`${r.kind}-${i}`}
                onChange={(e) => set(i, { value: parseDecimal(e.target.value) })}
                placeholder={r.kind === "percent" ? "30" : "2.000"}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`plan-due-${i}`}>Erinnern am</FieldLabel>
              <Input id={`plan-due-${i}`} type="date" className="num" value={r.due} onChange={(e) => set(i, { due: e.target.value })} />
            </Field>
            <div className="flex items-end justify-between gap-2 sm:justify-end">
              <span className="num pb-2 text-sm text-muted-foreground sm:hidden">{formatCurrency(rates[i])}</span>
              <Button type="button" variant="ghost" size="icon" aria-label={`Abschlag ${i + 1} entfernen`} disabled={plan.rates.length === 1} onClick={() => onChange({ ...plan, rates: plan.rates.filter((_, j) => j !== i) })}>
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={plan.rates.length >= 12} onClick={() => onChange({ ...plan, rates: [...plan.rates, newPlanRate()] })}>
          <Plus /> Abschlag hinzufügen
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
          Zahlungsplan entfernen
        </Button>
      </div>
      <Field>
        <FieldLabel htmlFor="plan-final">Schlussrechnung: Anlass</FieldLabel>
        <Input id="plan-final" value={plan.finalLabel} maxLength={120} onChange={(e) => onChange({ ...plan, finalLabel: e.target.value })} placeholder="z. B. nach Abnahme" />
        <FieldDescription>
          Abschläge zusammen <span className="num">{formatCurrency(down)}</span> netto, mit der Schlussrechnung der Rest von <span className="num">{formatCurrency(rest)}</span> netto. Die Schlussrechnung enthält alle Leistungen und zieht die Abschläge ab.
        </FieldDescription>
        {problem && <p className="text-sm text-status-overdue">{problem}</p>}
      </Field>
    </div>
  );
}
