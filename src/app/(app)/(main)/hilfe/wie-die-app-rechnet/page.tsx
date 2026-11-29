import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { decisionSections, type Decision } from "@/features/decisions/data";

export const metadata: Metadata = { title: "Wie die App rechnet" };

function DecisionRow({ d }: { d: Decision }) {
  return (
    <li id={d.id} className="scroll-mt-24 space-y-1.5 px-6 py-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 className="text-sm font-medium">{d.title}</h3>
        {d.status === "offen" && (
          <Badge variant="warning">
            Offen
          </Badge>
        )}
      </div>
      <p className="text-sm">{d.rule}</p>
      <p className="text-sm text-muted-foreground">
        {d.status === "offen" ? "Stand: " : "Warum: "}
        {d.why}
      </p>
      {d.where && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-muted-foreground">
          {d.where && (
            <Link
              href={d.where.href}
              className="inline-flex items-center gap-0.5 rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              {d.where.label}
              <ArrowUpRight className="size-3" aria-hidden />
            </Link>
          )}
        </div>
      )}
    </li>
  );
}

export default function Page() {
  return (
    <>
      <PageHeader title="Wie die App rechnet" description="Welche Regeln gelten und warum, zum Nachvollziehen. Offene Fragen stehen ganz unten." />
      <nav aria-label="Abschnitte" className="mb-6 flex flex-wrap gap-2">
        {decisionSections.map((s) => (
          <Link
            key={s.id}
            href={`#${s.id}`}
            className="inline-flex h-8 items-center rounded-full border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {s.title}
            <span className="num ml-1.5 text-xs">{s.items.length}</span>
          </Link>
        ))}
      </nav>
      <div className="max-w-4xl space-y-6">
        {decisionSections.map((s) => (
          <Card key={s.id} id={s.id} className="scroll-mt-24">
            <CardHeader>
              <CardTitle>{s.title}</CardTitle>
              <CardDescription>{s.intro}</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <ul className="divide-y border-t">
                {s.items.map((d) => (
                  <DecisionRow key={d.id} d={d} />
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
