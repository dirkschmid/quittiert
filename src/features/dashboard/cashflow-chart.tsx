"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import type { MonthlyFigure } from "./types";

const SERIES = [
  { key: "income", label: "Einnahmen", color: "var(--chart-income)" },
  { key: "expenses", label: "Ausgaben", color: "var(--chart-expense)" },
] as const;

type TipProps = { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }>; label?: string | number };

function Tip({ active, payload, label }: TipProps) {
  const row = payload?.[0]?.payload as MonthlyFigure | undefined;
  if (!active || !row) return null;
  return (
    <div className="min-w-44 rounded-lg border bg-popover px-3 py-2.5 text-xs shadow-md">
      <p className="mb-1.5 font-medium">
        {label} {row.month.slice(0, 4)}
      </p>
      {SERIES.map((s) => (
        <div key={s.key} className="flex items-center gap-2 py-0.5">
          <span className="size-2 rounded-full" style={{ background: s.color }} aria-hidden />
          <span className="text-muted-foreground">{s.label}</span>
          <span className="num ml-auto font-medium">{formatCurrency(row[s.key])}</span>
        </div>
      ))}
    </div>
  );
}

/** Einnahmen und Ausgaben der letzten sechs Monate: zwei Farben, keine Achsenzahlen, Werte im Tooltip und in der Tabelle für Screenreader. */
export function CashflowChart({ data, grossExpenses = false }: { data: MonthlyFigure[]; grossExpenses?: boolean }) {
  const still = useReducedMotion();
  return (
    <Card className="gap-4 shadow-none">
      <CardHeader>
        <CardTitle>Einnahmen und Ausgaben</CardTitle>
        <CardDescription>Letzte 6 Monate, {grossExpenses ? "Einnahmen netto, Ausgaben brutto" : "netto"}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex gap-5 text-sm text-muted-foreground">
          {SERIES.map((s) => (
            <span key={s.key} className="flex items-center gap-2">
              <span className="size-2 rounded-full" style={{ background: s.color }} aria-hidden />
              {s.label}
            </span>
          ))}
        </div>
        {/* Feste Höhe: Mit einer Mindesthöhe allein rechnet ResponsiveContainer mit 0 px und zeichnet nichts */}
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} barGap={3} barCategoryGap="28%" margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeOpacity={0.6} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
              <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={(p) => <Tip active={p.active} payload={p.payload} label={p.label} />} />
              {SERIES.map((s) => (
                <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={!still} animationDuration={500} animationEasing="ease-out" />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table className="sr-only">
          <caption>Einnahmen und Ausgaben je Monat</caption>
          <thead>
            <tr>
              <th>Monat</th>
              <th>Einnahmen</th>
              <th>Ausgaben</th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.month}>
                <td>{r.label} {r.month.slice(0, 4)}</td>
                <td>{formatCurrency(r.income)}</td>
                <td>{formatCurrency(r.expenses)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
