"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useVisible } from "@/components/layout/work-profile";
import { GUIDE_AREAS, GUIDES } from "./guides";

/** Alle Anleitungen nach Bereichen; ausgeblendete Bereiche (Arbeitsweise) fallen weg. */
export function GuideList({ headingLevel = "h2" }: { headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  const visible = useVisible();
  const guides = GUIDES.filter(visible);
  return (
    <div className="space-y-8">
      {GUIDE_AREAS.map((area, i) => {
        const list = guides.filter((g) => g.area === area);
        if (list.length === 0) return null;
        return (
          <section key={area} aria-labelledby={`bereich-${i}`} className="space-y-3">
            <Heading id={`bereich-${i}`} className="text-sm font-medium text-muted-foreground">
              {area}
            </Heading>
            <ul className="divide-y rounded-xl border bg-card">
              {list.map((g) => (
                <li key={g.slug}>
                  <Link href={`/hilfe/so-gehts/${g.slug}`} className="group flex items-center gap-4 px-4 py-3 outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring sm:px-6">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-medium">{g.title}</p>
                      <p className="text-sm text-muted-foreground">{g.summary}</p>
                    </div>
                    <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{g.steps.length} Schritte</span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
